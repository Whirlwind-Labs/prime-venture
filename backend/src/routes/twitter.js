/**
 * X (Twitter) API Routes
 */

const express = require('express');
const router = express.Router();
const twitterService = require('../services/twitterService');

/**
 * GET /api/twitter/account
 * Get account information and follower count
 */
router.get('/account', async (req, res) => {
    try {
        const account = await twitterService.getAccountInfo();
        res.json({ success: true, account });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/twitter/tweets
 * Get recent tweets with metrics
 */
router.get('/tweets', async (req, res) => {
    try {
        const { limit = 10 } = req.query;
        const tweets = await twitterService.getTweets(parseInt(limit));
        res.json({ success: true, tweets });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/twitter/tweets/:id
 * Get single tweet with detailed metrics
 */
router.get('/tweets/:id', async (req, res) => {
    try {
        const tweet = await twitterService.getTweetById(req.params.id);
        if (!tweet) {
            return res.status(404).json({ success: false, error: 'Tweet not found' });
        }
        res.json({ success: true, tweet });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/twitter/demographics
 * Get follower demographics
 */
router.get('/demographics', async (req, res) => {
    try {
        const demographics = await twitterService.getFollowerDemographics();
        res.json({ success: true, demographics });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/twitter/analytics
 * Get engagement analytics summary
 */
router.get('/analytics', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const analytics = await twitterService.getEngagementAnalytics(startDate, endDate);
        res.json({ success: true, analytics });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/twitter/insights
 * Get combined insights
 */
router.get('/insights', async (req, res) => {
    try {
        const [account, analytics, demographics] = await Promise.all([
            twitterService.getAccountInfo(),
            twitterService.getEngagementAnalytics(),
            twitterService.getFollowerDemographics()
        ]);

        res.json({
            success: true,
            insights: {
                followers: account.followers,
                following: account.following,
                totalTweets: account.tweets,
                ...analytics,
                demographics
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
