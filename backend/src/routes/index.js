const express = require('express');
const router = express.Router();

const instagramRoutes = require('./instagram');
const facebookRoutes = require('./facebook');
const linkedinRoutes = require('./linkedin');
const youtubeRoutes = require('./youtube');
const twitterRoutes = require('./twitter');
const captivateRoutes = require('./captivate');
const aiRoutes = require('./ai');
const dashboardRoutes = require('./dashboardRoutes');
const captivateService = require('../services/captivateService');

// High-level database driven routes
router.use('/dashboard', dashboardRoutes);

// Platform-specific routes
router.use('/instagram', instagramRoutes);
router.use('/facebook', facebookRoutes);
router.use('/linkedin', linkedinRoutes);
router.use('/youtube', youtubeRoutes);
router.use('/twitter', twitterRoutes);
router.use('/captivate', captivateRoutes);
router.use('/ai', aiRoutes);

// Singleton Prisma client for the overview route (Prisma v7 requires adapter-pg)
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient: OverviewPrisma } = require('@prisma/client');
const _overviewPool = new Pool({ connectionString: process.env.DATABASE_URL });
const _overviewPrisma = new OverviewPrisma({ adapter: new PrismaPg(_overviewPool) });

// Get all platform summaries at once
router.get('/overview', async (req, res) => {
    try {
        const prisma = _overviewPrisma;

        // Retrieve the two most recent snapshots per platform (current + previous for trend indicators)
        const platforms = await prisma.platform.findMany({
            where: { isActive: true },
            include: {
                insights: {
                    orderBy: { recordedAt: 'desc' },
                    take: 2
                }
            }
        });

        const overview = {
            timestamp: new Date().toISOString()
        };

        // Format into the structure expected by the frontend
        // Attach previousSnapshot when available so the frontend can compute % change
        platforms.forEach(p => {
            if (p.insights && p.insights.length > 0) {
                overview[p.name] = p.insights[0].data;
                if (p.insights.length > 1) {
                    overview[`${p.name}_previous`] = p.insights[1].data;
                }
            } else {
                overview[p.name] = { error: `No data ingested for ${p.name}` };
            }
        });

        // Always fetch Captivate data live from the API so podcast section is up-to-date
        try {
            const captivateData = await captivateService.getOverview();
            overview.captivate = captivateData;
        } catch (capError) {
            console.error('Captivate live fetch error in /overview:', capError.message);
            // Keep whatever was already set from DB cache, or mark as error
            if (!overview.captivate) {
                overview.captivate = { error: capError.message };
            }
        }

        res.json(overview);
    } catch (error) {
        console.error('Overview route error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Compare two posts or same post on different dates
router.post('/compare', async (req, res) => {
    try {
        const { platform, postId1, postId2, dateRange1, dateRange2 } = req.body;

        let service;
        switch (platform) {
            case 'instagram':
                service = require('../services/instagramService');
                break;
            case 'facebook':
                service = require('../services/facebookService');
                break;
            case 'linkedin':
                service = require('../services/linkedinService');
                break;
            case 'youtube':
                service = require('../services/youtubeService');
                break;
            case 'twitter':
                service = require('../services/twitterService');
                break;
            default:
                return res.status(400).json({ error: 'Invalid platform' });
        }

        const comparison = await service.compareMetrics({ postId1, postId2, dateRange1, dateRange2 });
        res.json(comparison);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
