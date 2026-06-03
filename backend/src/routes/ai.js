const express = require('express');
const router = express.Router();
const geminiService = require('../services/geminiService');

/**
 * POST /api/ai/insight
 * Body: { platform, period: { label, startDate, endDate }, currentMetrics, previousMetrics, extraContext }
 * Returns: { text, model }
 */
router.post('/insight', async (req, res) => {
    try {
        const { platform, period, currentMetrics, previousMetrics, extraContext } = req.body || {};
        if (!platform) return res.status(400).json({ error: 'platform is required' });

        const result = await geminiService.generateTakeaway({
            platform, period, currentMetrics, previousMetrics, extraContext
        });
        res.json({ success: true, ...result });
    } catch (error) {
        const status = error.response?.status || 500;
        const detail = error.response?.data?.error?.message || error.message;
        console.error('AI insight error:', detail);
        res.status(status).json({ success: false, error: detail });
    }
});

module.exports = router;
