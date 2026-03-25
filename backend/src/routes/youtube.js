const express = require('express');
const router = express.Router();
const youtubeService = require('../services/youtubeService');

// Get channel overview
router.get('/overview', async (req, res) => {
    try {
        const data = await youtubeService.getChannelOverview();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get daily time-series analytics
router.get('/timeseries', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await youtubeService.getTimeSeriesAnalytics({ startDate, endDate });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get channel analytics with date range
router.get('/analytics', async (req, res) => {
    try {
        const { startDate, endDate, metrics } = req.query;
        const data = await youtubeService.getChannelAnalytics({ startDate, endDate, metrics });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get videos with statistics
router.get('/videos', async (req, res) => {
    try {
        const { limit } = req.query;
        const data = await youtubeService.getVideosWithStats(limit || 25);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single video analytics
router.get('/videos/:videoId/analytics', async (req, res) => {
    try {
        const { videoId } = req.params;
        const { startDate, endDate } = req.query;
        const data = await youtubeService.getVideoAnalytics(videoId, { startDate, endDate });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get audience retention for a video
router.get('/videos/:videoId/retention', async (req, res) => {
    try {
        const { videoId } = req.params;
        const data = await youtubeService.getAudienceRetention(videoId);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get traffic sources
router.get('/traffic-sources', async (req, res) => {
    try {
        const { startDate, endDate, videoId } = req.query;
        const data = await youtubeService.getTrafficSources({ startDate, endDate, videoId });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get device breakdown
router.get('/devices', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await youtubeService.getDeviceBreakdown({ startDate, endDate });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get demographics
router.get('/demographics', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await youtubeService.getDemographics({ startDate, endDate });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get geography data
router.get('/geography', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await youtubeService.getGeography({ startDate, endDate });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get subscriber source breakdown
router.get('/subscriber-sources', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await youtubeService.getSubscriberSources({ startDate, endDate });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get channel-level card CTR, end-screen CTR, and revenue (if monetized)
router.get('/cards-revenue', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await youtubeService.getChannelCardAndRevenue({ startDate, endDate });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Analytics API health check
router.get('/health', async (req, res) => {
    try {
        const result = await youtubeService.verifyAnalyticsAccess();
        res.json(result);
    } catch (error) {
        res.status(500).json({ ok: false, reason: error.message });
    }
});

module.exports = router;
