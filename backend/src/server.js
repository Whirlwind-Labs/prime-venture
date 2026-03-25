const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const routes = require('./routes');

const app = express();

// Middleware
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// API Routes
app.use('/api', routes);

// Health check endpoint (moved under /api to work with proxy)
const router = express.Router();
router.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        services: {
            instagram: !!config.META_ACCESS_TOKEN,
            facebook: !!config.FACEBOOK_PAGE_ID,
            linkedin: !!config.LINKEDIN_ACCESS_TOKEN,
            youtube: !!config.YOUTUBE_API_KEY,
            captivate: !!config.CAPTIVATE_API_KEY
        }
    });
});
app.use('/api', router);

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error',
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Import Chron jobs
const { startJobs } = require('./jobs/dataIngestionJob');

// Start Chron Jobs
startJobs();

// YouTube Analytics API startup health check
async function checkYouTubeAnalytics() {
    try {
        const youtubeService = require('./services/youtubeService');
        const result = await youtubeService.verifyAnalyticsAccess();
        if (result.ok) {
            console.log('✅ YouTube Analytics API: connected');
        } else {
            console.warn(`⚠️  YouTube Analytics API: ${result.reason}`);
        }
    } catch (e) {
        console.warn('⚠️  YouTube Analytics API check failed:', e.message);
    }
}
checkYouTubeAnalytics();

// Start server
app.listen(config.PORT, '0.0.0.0', () => {
    console.log(`🚀 Social Media Dashboard API running on port ${config.PORT}`);
    console.log(`📊 Health check: http://localhost:${config.PORT}/health`);
});

module.exports = app;
