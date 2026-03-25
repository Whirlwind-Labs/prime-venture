const express = require('express');
const router = express.Router();
const facebookService = require('../services/facebookService');

// Get page overview
router.get('/overview', async (req, res) => {
    try {
        const data = await facebookService.getPageOverview();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get page insights with date range
router.get('/insights', async (req, res) => {
    try {
        const { startDate, endDate, period } = req.query;
        const data = await facebookService.getPageInsights({ startDate, endDate, period });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get audience demographics
router.get('/demographics', async (req, res) => {
    try {
        const data = await facebookService.getAudienceDemographics();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get posts with insights
router.get('/posts', async (req, res) => {
    try {
        const { limit } = req.query;
        const data = await facebookService.getPostsWithInsights(limit || 25);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single post insights
router.get('/posts/:postId/insights', async (req, res) => {
    try {
        const { postId } = req.params;
        const data = await facebookService.getPostInsights(postId);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get video insights
router.get('/videos', async (req, res) => {
    try {
        const { limit } = req.query;
        const data = await facebookService.getVideoInsights(limit || 25);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get reactions breakdown
router.get('/reactions', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await facebookService.getReactionsBreakdown({ startDate, endDate });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
