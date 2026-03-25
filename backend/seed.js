const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const connectionString = `${process.env.DATABASE_URL}`;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function seed() {
    console.log("Seeding Postgres database with mock dashboard data...");

    const mockData = {
        instagram: {
            account: { followers_count: 14250, media_count: 342 },
            insights: { reach: 45000, profile_views: 1200, engagement: 8500, total_interactions: 9200 }
        },
        facebook: {
            page: { followers_count: 28400, fan_count: 28100 },
            insights: { page_impressions: 125000, pageReach: 89000, page_post_engagements: 14200 }
        },
        linkedin: {
            followers: 8400,
            pageViews: { total: 3200 }
        },
        youtube: {
            statistics: { subscribers: 54200, totalViews: 1250000, totalVideos: 124 },
            analytics: { views: 45000 }
        },
        twitter: {
            followers: 18420,
            engagementRate: 4.2
        },
        captivate: {
            show: { episodeCount: 42, subscriberCount: 5200 },
            stats: { totalDownloads: 184000, uniqueListeners: 42000, averagePerEpisode: 4300 }
        }
    };

    try {
        for (const [platformName, dataPayload] of Object.entries(mockData)) {
            // Upsert Platform
            const platform = await prisma.platform.upsert({
                where: { name: platformName },
                update: { isActive: true },
                create: { name: platformName, isActive: true }
            });

            // Insert a mock Insight
            await prisma.insight.create({
                data: {
                    platformId: platform.id,
                    type: 'account_overview',
                    data: dataPayload,
                    period: 'day'
                }
            });
            console.log(`Seeded ${platformName} data.`);
        }
        console.log("Database seeded successfully!");
    } catch (e) {
        console.error("Failed to seed database:", e);
    } finally {
        await prisma.$disconnect();
    }
}

seed();
