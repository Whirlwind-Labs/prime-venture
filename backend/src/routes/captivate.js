const express = require('express');
const router = express.Router();
const captivateService = require('../services/captivateService');

// Cache showId so /analytics doesn't re-fetch shows on every call
let _cachedShowId = null;
async function getShowId() {
    if (_cachedShowId) return _cachedShowId;
    const shows = await captivateService.getShows();
    _cachedShowId = shows[0]?.id || null;
    return _cachedShowId;
}

// GET /api/captivate/overview — show + stats + recent episodes
router.get('/overview', async (req, res) => {
    try {
        const data = await captivateService.getOverview();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/shows — list all shows
router.get('/shows', async (req, res) => {
    try {
        const shows = await captivateService.getShows();
        res.json({ shows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/shows/:showId — full show detail
router.get('/shows/:showId', async (req, res) => {
    try {
        const { showId } = req.params;
        const show = await captivateService.getShow(showId);
        const feedUrl = await captivateService.getShowFeed(showId).catch(() => null);
        res.json({ show, feedUrl });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/shows/:showId/episodes — all episodes with full fields
router.get('/shows/:showId/episodes', async (req, res) => {
    try {
        const { showId } = req.params;
        const limit = parseInt(req.query.limit) || 200;
        const result = await captivateService.getEpisodes(showId, limit);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/shows/:showId/stats — derived stats (downloads, listeners)
router.get('/shows/:showId/stats', async (req, res) => {
    try {
        const { showId } = req.params;
        const { startDate, endDate } = req.query;
        const stats = await captivateService.getShowStats(showId, startDate, endDate);
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/shows/:showId/subscribers
router.get('/shows/:showId/subscribers', async (req, res) => {
    try {
        const { showId } = req.params;
        const data = await captivateService.getSubscribers(showId);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/shows/:showId/apps — podcast app / client breakdown
router.get('/shows/:showId/apps', async (req, res) => {
    try {
        const { showId } = req.params;
        const apps = await captivateService.getApps(showId);
        res.json({ apps });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/shows/:showId/audience
router.get('/shows/:showId/audience', async (req, res) => {
    try {
        const { showId } = req.params;
        const audience = await captivateService.getAudience(showId);
        res.json(audience);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/episodes/:episodeId/analytics — full episode analytics
router.get('/episodes/:episodeId/analytics', async (req, res) => {
    try {
        const { episodeId } = req.params;
        const data = await captivateService.getEpisodeAnalytics(episodeId);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/episodes/:episodeId — single episode detail
router.get('/episodes/:episodeId', async (req, res) => {
    try {
        const { episodeId } = req.params;
        const episode = await captivateService.getEpisode(episodeId);
        res.json({ episode });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/episodes/:episodeId/stats
router.get('/episodes/:episodeId/stats', async (req, res) => {
    try {
        const { episodeId } = req.params;
        const stats = await captivateService.getEpisodeStats(episodeId);
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/analytics?period=last28&gte=&lte= — live analytics with time range
router.get('/analytics', async (req, res) => {
    try {
        const showId = await getShowId();
        if (!showId) return res.status(404).json({ error: 'No show found' });
        const { period = 'last28', gte, lte } = req.query;
        const analytics = await captivateService.getAnalytics(showId, [], period, gte, lte);
        res.json(analytics);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/shows/:showId/geography — listener geography breakdown
router.get('/shows/:showId/geography', async (req, res) => {
    try {
        const { showId } = req.params;
        const audience = await captivateService.getAudience(showId);
        res.json({ geography: audience.geography });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/captivate/user — user profile
router.get('/user', async (req, res) => {
    try {
        const user = await captivateService.getUser();
        res.json({ user });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
