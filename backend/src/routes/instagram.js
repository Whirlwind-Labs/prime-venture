const express = require('express');
const router = express.Router();
const instagramService = require('../services/instagramService');

// Get account overview
router.get('/overview', async (req, res) => {
    try {
        const data = await instagramService.getAccountOverview();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get account insights with date range
router.get('/insights', async (req, res) => {
    try {
        const { startDate, endDate, metrics } = req.query;
        const data = await instagramService.getAccountInsights({ startDate, endDate, metrics });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get audience demographics
router.get('/demographics', async (req, res) => {
    try {
        const { timeframe } = req.query; // this_week, this_month
        const data = await instagramService.getAudienceDemographics(timeframe);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get media (posts) with insights
router.get('/media', async (req, res) => {
    try {
        const { limit } = req.query;
        const data = await instagramService.getMediaWithInsights(limit || 25);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single post insights
router.get('/media/:mediaId/insights', async (req, res) => {
    try {
        const { mediaId } = req.params;
        const data = await instagramService.getMediaInsights(mediaId);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get stories insights
router.get('/stories', async (req, res) => {
    try {
        const data = await instagramService.getStoriesInsights();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get reels insights
router.get('/reels', async (req, res) => {
    try {
        const data = await instagramService.getReelsInsights();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
