const express = require('express');
const router = express.Router();
const linkedinService = require('../services/linkedinService');
const config = require('../config/env');

// Quick status — used by the report's status panel
router.get('/auth-status', (req, res) => {
    res.json({
        hasAccessToken:   !!config.LINKEDIN_ACCESS_TOKEN,
        hasRefreshConfig: !!(config.LINKEDIN_CLIENT_ID && config.LINKEDIN_CLIENT_SECRET && config.LINKEDIN_REFRESH_TOKEN),
        organizationId:   config.LINKEDIN_ORGANIZATION_ID || null
    });
});

// Get organization overview
router.get('/overview', async (req, res) => {
    try {
        const data = await linkedinService.getOrganizationOverview();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get page statistics
router.get('/page-stats', async (req, res) => {
    try {
        const { startDate, endDate, granularity } = req.query;
        const data = await linkedinService.getPageStatistics({ startDate, endDate, granularity });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get follower statistics
router.get('/followers', async (req, res) => {
    try {
        const data = await linkedinService.getFollowerStatistics();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get follower demographics (7 facets)
router.get('/followers/demographics', async (req, res) => {
    try {
        const data = await linkedinService.getFollowerDemographics();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get share/post statistics
router.get('/shares', async (req, res) => {
    try {
        const { limit } = req.query;
        const data = await linkedinService.getShareStatistics(limit || 25);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single share insights
router.get('/shares/:shareId/insights', async (req, res) => {
    try {
        const { shareId } = req.params;
        const data = await linkedinService.getShareInsights(shareId);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get page views by dimension
router.get('/page-views/:dimension', async (req, res) => {
    try {
        const { dimension } = req.params; // geo, function, industry, seniority, staffCountRange
        const data = await linkedinService.getPageViewsByDimension(dimension);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
