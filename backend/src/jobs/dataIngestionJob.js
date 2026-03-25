const cron = require('node-cron');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');
const youtubeService = require('../services/youtubeService');
const facebookService = require('../services/facebookService');
const instagramService = require('../services/instagramService');
const captivateService = require('../services/captivateService');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function ingestPlatformMetrics(platformName, fetchDataFn, metricsMapping) {
    try {
        console.log(`[Cron] Starting data ingestion for ${platformName}...`);
        const data = await fetchDataFn();

        // 1. Ensure platform exists in DB
        const platform = await prisma.platform.upsert({
            where: { name: platformName },
            update: {},
            create: { name: platformName, isActive: true }
        });

        // 2. Insert Raw Metrics
        const newMetrics = [];
        for (const [metricName, extractValue] of Object.entries(metricsMapping)) {
            const value = extractValue(data);
            if (value !== undefined && value !== null) {
                newMetrics.push({
                    platformId: platform.id,
                    metricName,
                    value: parseFloat(value) || 0,
                });
            }
        }

        if (newMetrics.length > 0) {
            await prisma.rawMetric.createMany({ data: newMetrics });
        }

        // 3. Insert Insights Payload
        await prisma.insight.create({
            data: {
                platformId: platform.id,
                type: 'account_overview',
                data: data, // Save the raw JSON
                period: 'day'
            }
        });

        console.log(`[Cron] Successfully ingested ${platformName}`);

    } catch (error) {
        console.error(`[Cron] Error ingesting ${platformName}:`, error.message);
    }
}

function startJobs() {
    // Run every hour at the top of the hour: '0 * * * *'
    // Or run every 5 minutes: '*/5 * * * *' (Let's use 5 mins to simulate real-time)
    cron.schedule('*/5 * * * *', async () => {
        console.log('[Cron] Running scheduled data ingestion...');

        // YouTube Ingestion
        await ingestPlatformMetrics(
            'youtube',
            () => youtubeService.getChannelOverview(),
            {
                'subscribers': (res) => res.statistics?.subscribers,
                'totalViews': (res) => res.statistics?.totalViews,
                'totalVideos': (res) => res.statistics?.totalVideos
            }
        );

        // Facebook Ingestion
        await ingestPlatformMetrics(
            'facebook',
            () => facebookService.getPageOverview(),
            {
                'followers': (res) => res.page?.followers_count,
                'fan_count': (res) => res.page?.fan_count,
                'page_impressions_unique': (res) => res.insights?.page_impressions_unique,
                'page_post_engagements': (res) => res.insights?.page_post_engagements,
                'page_views_total': (res) => res.insights?.page_views_total
            }
        );

        // Instagram Ingestion
        await ingestPlatformMetrics(
            'instagram',
            () => instagramService.getAccountOverview(),
            {
                'followers': (res) => res.account?.followers_count,
                'media_count': (res) => res.account?.media_count,
                'reach': (res) => res.insights?.reach,
                'profile_views': (res) => res.insights?.profile_views
            }
        );

        // Captivate Ingestion
        await ingestPlatformMetrics(
            'captivate',
            () => captivateService.getOverview(),
            {
                'subscribers': (res) => res.show?.subscriberCount,
                'downloads': (res) => res.stats?.totalDownloads,
                'unique_listeners': (res) => res.stats?.uniqueListeners,
                'episodes': (res) => res.show?.episodeCount
            }
        );

        console.log('[Cron] Data ingestion completed.');
    });

    console.log('[Cron] Background ingestion jobs scheduled (Every 5 minutes).');

    // Run Captivate ingestion immediately to fetch real data
    console.log('[Init] Triggering immediate Captivate data ingestion to override mock data...');
    ingestPlatformMetrics(
        'captivate',
        () => captivateService.getOverview(),
        {
            'subscribers': (res) => res.show?.subscriberCount,
            'downloads': (res) => res.stats?.totalDownloads,
            'unique_listeners': (res) => res.stats?.uniqueListeners,
            'episodes': (res) => res.show?.episodeCount
        }
    ).catch(console.error);

    // Run YouTube ingestion immediately to fetch real data
    console.log('[Init] Triggering immediate YouTube data ingestion...');
    ingestPlatformMetrics(
        'youtube',
        () => youtubeService.getFullOverview(),
        {
            'subscribers': (res) => res.statistics?.subscribers,
            'totalViews': (res) => res.statistics?.totalViews,
            'totalVideos': (res) => res.statistics?.totalVideos
        }
    ).catch(console.error);

    // Run Instagram ingestion immediately
    console.log('[Init] Triggering immediate Instagram data ingestion...');
    ingestPlatformMetrics(
        'instagram',
        () => instagramService.getAccountOverview(),
        {
            'followers': (res) => res.account?.followers_count,
            'media_count': (res) => res.account?.media_count,
            'reach': (res) => res.insights?.reach,
            'profile_views': (res) => res.insights?.profile_views
        }
    ).catch(console.error);

    // Run Facebook ingestion immediately
    console.log('[Init] Triggering immediate Facebook data ingestion...');
    ingestPlatformMetrics(
        'facebook',
        () => facebookService.getPageOverview(),
        {
            'followers': (res) => res.page?.followers_count,
            'fan_count': (res) => res.page?.fan_count,
            'page_impressions_unique': (res) => res.insights?.page_impressions_unique,
            'page_post_engagements': (res) => res.insights?.page_post_engagements,
            'page_views_total': (res) => res.insights?.page_views_total
        }
    ).catch(console.error);
}

module.exports = { startJobs };
