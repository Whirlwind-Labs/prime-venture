const express = require('express');
const router = express.Router();
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');

const connectionString = `${process.env.DATABASE_URL}`;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Get the unified executive summary
router.get('/executive', async (req, res) => {
    try {
        // Fetch the most recent metrics across all platforms
        const platforms = await prisma.platform.findMany({
            where: { isActive: true },
            include: {
                metrics: {
                    orderBy: { recordedAt: 'desc' },
                    take: 5 // Get recent metrics
                }
            }
        });

        // Calculate unified KPIs
        let totalAudience = 0;
        let platformData = {};

        platforms.forEach(p => {
            const latestMetrics = p.metrics;
            platformData[p.name] = {};

            latestMetrics.forEach(m => {
                // Populate the specific platform dictionary
                if (!platformData[p.name][m.metricName]) {
                    platformData[p.name][m.metricName] = m.value;
                }

                // Aggregate Audience (sum subscribers/followers across network)
                if (['subscribers', 'followers'].includes(m.metricName) && platformData[p.name]['_audience_counted'] !== true) {
                    totalAudience += m.value;
                    platformData[p.name]['_audience_counted'] = true; // prevent double counting within loop
                }
            });
            delete platformData[p.name]['_audience_counted'];
        });

        res.json({
            timestamp: new Date().toISOString(),
            status: 'success',
            executiveSummary: {
                unifiedMetrics: {
                    totalAudience
                },
                platformBreakdown: platformData
            }
        });
    } catch (error) {
        console.error('Dashboard Executive API Error:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard metrics from the database' });
    }
});

// Get a specific platform's history
router.get('/platform/:platformName', async (req, res) => {
    try {
        const platformName = req.params.platformName.toLowerCase();

        const platform = await prisma.platform.findUnique({
            where: { name: platformName },
            include: {
                insights: {
                    orderBy: { recordedAt: 'desc' },
                    take: 1
                }
            }
        });

        if (!platform) {
            return res.status(404).json({ error: `Platform ${platformName} not found or no data ingested yet.` });
        }

        const metricsHistory = await prisma.rawMetric.findMany({
            where: { platformId: platform.id },
            orderBy: { recordedAt: 'desc' },
            take: 100
        });

        res.json({
            platform: platformName,
            latestInsights: platform.insights.length > 0 ? platform.insights[0] : null,
            metricsHistory
        });

    } catch (error) {
        console.error('Dashboard Platform API Error:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

module.exports = router;
