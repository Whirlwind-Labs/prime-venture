const axios = require('axios');
const { google } = require('googleapis');
const config = require('../config/env');

// YouTube API clients
const youtube = google.youtube({
    version: 'v3',
    auth: config.YOUTUBE_API_KEY
});

// OAuth2 client for Analytics API (requires user auth)
const oauth2Client = new google.auth.OAuth2(
    config.GOOGLE_CLIENT_ID,
    config.GOOGLE_CLIENT_SECRET
);

if (config.GOOGLE_REFRESH_TOKEN) {
    oauth2Client.setCredentials({
        refresh_token: config.GOOGLE_REFRESH_TOKEN
    });
}

const youtubeAnalytics = google.youtubeAnalytics({
    version: 'v2',
    auth: oauth2Client
});

class YouTubeService {
    // Get channel overview
    async getChannelOverview() {
        if (!config.YOUTUBE_API_KEY || !config.YOUTUBE_CHANNEL_ID) {
            throw new Error('YouTube configuration missing. Please check .env file.');
        }

        try {
            const response = await youtube.channels.list({
                part: 'snippet,statistics,brandingSettings,contentDetails',
                id: config.YOUTUBE_CHANNEL_ID
            });

            const channel = response.data.items?.[0];
            if (!channel) {
                return {
                    platform: 'youtube',
                    error: 'Channel not found or API Key invalid',
                    statistics: { subscribers: 0, totalViews: 0, totalVideos: 0 }
                };
            }

            return {
                platform: 'youtube',
                channel: {
                    id: channel.id,
                    title: channel.snippet.title,
                    description: channel.snippet.description,
                    customUrl: channel.snippet.customUrl,
                    thumbnail: channel.snippet.thumbnails.high?.url,
                    country: channel.snippet.country,
                    publishedAt: channel.snippet.publishedAt
                },
                statistics: {
                    subscribers: parseInt(channel.statistics.subscriberCount) || 0,
                    totalViews: parseInt(channel.statistics.viewCount) || 0,
                    totalVideos: parseInt(channel.statistics.videoCount) || 0
                },
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.error('YouTube API Error:', error.response?.data || error.message);
            throw new Error(`YouTube API failed: ${error.message}`);
        }
    }

    // Get combined overview (channel + analytics)
    async getFullOverview() {
        try {
            const overview = await this.getChannelOverview();
            if (overview.error) return overview;

            // Attempt to get last 28 days of analytics
            try {
                const now = new Date();
                const start = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000);
                const endDate = now.toISOString().split('T')[0];
                const startDate = start.toISOString().split('T')[0];
                const analyticsRaw = await this.getChannelAnalytics({ startDate, endDate });
                overview.analytics = analyticsRaw.metrics || {};
            } catch (anError) {
                console.warn('Could not fetch YouTube Analytics during overview:', anError.message);
            }

            return overview;
        } catch (error) {
            throw error;
        }
    }

    // Get daily time-series analytics (views, watch time, subs, likes per day)
    async getTimeSeriesAnalytics({ startDate, endDate }) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            throw new Error('YouTube Analytics requires Google Refresh Token');
        }

        try {
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const response = await youtubeAnalytics.reports.query({
                ids: 'channel==MINE',
                startDate: start,
                endDate: end,
                dimensions: 'day',
                metrics: 'views,estimatedMinutesWatched,subscribersGained,subscribersLost,likes,shares,comments',
                sort: 'day'
            });

            const rows = response.data.rows || [];
            return {
                dateRange: { startDate: start, endDate: end },
                timeSeries: rows.map(row => ({
                    date: row[0],
                    views: row[1] || 0,
                    watchMinutes: row[2] || 0,
                    subscribersGained: row[3] || 0,
                    subscribersLost: row[4] || 0,
                    likes: row[5] || 0,
                    shares: row[6] || 0,
                    comments: row[7] || 0,
                }))
            };
        } catch (error) {
            console.error('YouTube Time Series Error:', error.response?.data || error.message);
            throw error;
        }
    }

    // Get channel analytics with date range
    async getChannelAnalytics({ startDate, endDate, metrics }) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            throw new Error('YouTube Analytics requires Google Refresh Token');
        }

        try {
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const defaultMetrics = 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,dislikes,comments,shares,subscribersGained,subscribersLost';

            const response = await youtubeAnalytics.reports.query({
                ids: 'channel==MINE',
                startDate: start,
                endDate: end,
                metrics: metrics || defaultMetrics
            });

            return {
                dateRange: { startDate: start, endDate: end },
                metrics: this.formatAnalyticsResponse(response.data),
                raw: response.data
            };
        } catch (error) {
            console.error('YouTube Analytics Error:', error.response?.data || error.message);
            throw error;
        }
    }

    // Get videos with statistics (+ batch watch-time from Analytics API)
    async getVideosWithStats(limit = 200) {
        if (!config.YOUTUBE_API_KEY) {
            throw new Error('YouTube configuration missing.');
        }

        try {
            // Get channel's uploads playlist
            const channelRes = await youtube.channels.list({
                part: 'contentDetails',
                id: config.YOUTUBE_CHANNEL_ID
            });

            const uploadsPlaylistId = channelRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
            if (!uploadsPlaylistId) {
                return { videos: [], count: 0 };
            }

            // Fetch playlist items — stop as soon as we have `limit` items (no over-fetching)
            const allItems = [];
            let pageToken = undefined;
            const maxToFetch = Math.min(parseInt(limit) || 200, 500);

            do {
                const needed = maxToFetch - allItems.length;
                const playlistRes = await youtube.playlistItems.list({
                    part: 'contentDetails',
                    playlistId: uploadsPlaylistId,
                    maxResults: Math.min(needed, 50),
                    pageToken
                });
                const items = playlistRes.data.items || [];
                allItems.push(...items);
                pageToken = allItems.length < maxToFetch ? playlistRes.data.nextPageToken : undefined;
            } while (pageToken);

            if (allItems.length === 0) {
                return { videos: [], count: 0 };
            }

            // Fetch video details in batches of 50 (API limit)
            const ids = allItems.map(item => item.contentDetails.videoId);
            const videoIdChunks = [];
            for (let i = 0; i < ids.length; i += 50) {
                videoIdChunks.push(ids.slice(i, i + 50));
            }

            const videoItems = [];
            for (const chunk of videoIdChunks) {
                const videosRes = await youtube.videos.list({
                    part: 'snippet,statistics,contentDetails,status',
                    id: chunk.join(',')
                });
                videoItems.push(...(videosRes.data.items || []));
            }

            // Batch-fetch watch time from Analytics API using video dimension
            // This is a single call returning estimatedMinutesWatched per video
            const watchTimeMap = {};
            if (config.GOOGLE_REFRESH_TOKEN && videoItems.length > 0) {
                try {
                    const analyticsRes = await youtubeAnalytics.reports.query({
                        ids: 'channel==MINE',
                        startDate: '2020-01-01',
                        endDate: new Date().toISOString().split('T')[0],
                        dimensions: 'video',
                        metrics: 'estimatedMinutesWatched',
                        sort: '-estimatedMinutesWatched',
                        maxResults: 200
                    });
                    (analyticsRes.data.rows || []).forEach(row => {
                        watchTimeMap[row[0]] = row[1] || 0;
                    });
                } catch (wtErr) {
                    console.warn('Could not fetch batch watch time for videos:', wtErr.message);
                }
            }

            return {
                videos: videoItems.map(video => ({
                    id: video.id,
                    title: video.snippet.title,
                    description: video.snippet.description?.substring(0, 500),
                    thumbnail: video.snippet.thumbnails.high?.url || video.snippet.thumbnails.medium?.url,
                    publishedAt: video.snippet.publishedAt,
                    duration: video.contentDetails.duration,
                    tags: video.snippet.tags || [],
                    categoryId: video.snippet.categoryId,
                    definition: video.contentDetails.definition,
                    caption: video.contentDetails.caption,
                    privacyStatus: video.status?.privacyStatus,
                    statistics: {
                        views: parseInt(video.statistics.viewCount) || 0,
                        likes: parseInt(video.statistics.likeCount) || 0,
                        comments: parseInt(video.statistics.commentCount) || 0,
                        estimatedMinutesWatched: watchTimeMap[video.id] || 0
                    }
                })),
                count: videoItems.length
            };
        } catch (error) {
            console.error('YouTube Videos Error:', error.response?.data || error.message);
            throw error;
        }
    }

    // Get single video analytics
    async getVideoAnalytics(videoId, { startDate, endDate }) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            throw new Error('YouTube Analytics requires Google Refresh Token');
        }

        try {
            // Use provided startDate (should be video's publishedAt), fallback to 2020 to capture all-time data
            const end = new Date().toISOString().split('T')[0];
            const start = startDate || '2020-01-01';

            const extendedMetrics = 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,dislikes,comments,shares,subscribersGained,subscribersLost,videosAddedToPlaylists,videosRemovedFromPlaylists,cardClicks,cardImpressions,endscreenClicks,endscreenImpressions';
            const basicMetrics    = 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,dislikes,comments,shares,subscribersGained';

            let response;
            try {
                response = await youtubeAnalytics.reports.query({
                    ids: 'channel==MINE',
                    startDate: start,
                    endDate: end,
                    filters: `video==${videoId}`,
                    metrics: extendedMetrics
                });
            } catch (extErr) {
                // Some metrics unavailable for this video/account — fall back to basics
                console.warn('Extended video metrics unavailable, falling back:', extErr.message);
                response = await youtubeAnalytics.reports.query({
                    ids: 'channel==MINE',
                    startDate: start,
                    endDate: end,
                    filters: `video==${videoId}`,
                    metrics: basicMetrics
                });
            }

            const metrics = this.formatAnalyticsResponse(response.data);

            // If all values are zero (API lag / insufficient data), return empty metrics
            // so frontend falls back to video.statistics for views/likes/comments
            const hasRealData = Object.values(metrics).some(v => v > 0);
            const finalMetrics = hasRealData ? metrics : {};

            return {
                videoId,
                dateRange: { startDate: start, endDate: end },
                metrics: finalMetrics
            };
        } catch (error) {
            console.error('YouTube Video Analytics Error:', error.response?.data || error.message);
            throw error;
        }
    }

    // Get audience retention for a video
    async getAudienceRetention(videoId) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            return { videoId, retention: [] };
        }

        try {
            const response = await youtubeAnalytics.reports.query({
                ids: 'channel==MINE',
                startDate: '2020-01-01',
                endDate: new Date().toISOString().split('T')[0],
                filters: `video==${videoId}`,
                dimensions: 'elapsedVideoTimeRatio',
                metrics: 'audienceWatchRatio,relativeRetentionPerformance'
            });

            return {
                videoId,
                retention: this.formatRetentionData(response.data),
                retentionPoints: {}
            };
        } catch (error) {
            console.error('YouTube Retention Error:', error.response?.data || error.message);
            return { videoId, retention: [] };
        }
    }

    // Get traffic sources
    async getTrafficSources({ startDate, endDate, videoId }) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            return { trafficSources: [] };
        }

        try {
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const params = {
                ids: 'channel==MINE',
                startDate: start,
                endDate: end,
                dimensions: 'insightTrafficSourceType',
                metrics: 'views,estimatedMinutesWatched',
                sort: '-views'
            };

            if (videoId) {
                params.filters = `video==${videoId}`;
            }

            const response = await youtubeAnalytics.reports.query(params);

            return {
                dateRange: { startDate: start, endDate: end },
                videoId,
                trafficSources: this.formatDimensionData(response.data, 'trafficSource')
            };
        } catch (error) {
            console.error('YouTube Traffic Sources Error:', error.response?.data || error.message);
            return { trafficSources: [] };
        }
    }

    // Get device breakdown
    async getDeviceBreakdown({ startDate, endDate }) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            return { devices: [] };
        }

        try {
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const response = await youtubeAnalytics.reports.query({
                ids: 'channel==MINE',
                startDate: start,
                endDate: end,
                dimensions: 'deviceType',
                metrics: 'views,estimatedMinutesWatched',
                sort: '-views'
            });

            return {
                dateRange: { startDate: start, endDate: end },
                devices: this.formatDimensionData(response.data, 'device')
            };
        } catch (error) {
            console.error('YouTube Devices Error:', error.response?.data || error.message);
            return { devices: [] };
        }
    }

    // Get demographics
    async getDemographics({ startDate, endDate } = {}) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            return { demographics: { ageGroups: [], gender: {} } };
        }

        try {
            // Use the provided date range; fall back to a wide range if narrow ranges return no data
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || '2020-01-01';

            // Get age and gender data
            const response = await youtubeAnalytics.reports.query({
                ids: 'channel==MINE',
                startDate: start,
                endDate: end,
                dimensions: 'ageGroup,gender',
                metrics: 'viewerPercentage',
                sort: '-viewerPercentage'
            });

            const result = this.formatDemographicsData(response.data);

            return {
                dateRange: { startDate: start, endDate: end },
                demographics: result
            };
        } catch (error) {
            console.error('YouTube Demographics Error:', error.response?.data || error.message);
            return { demographics: { ageGroups: [], gender: {} } };
        }
    }

    // Get geography data
    async getGeography({ startDate, endDate }) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            return { countries: [] };
        }

        try {
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const response = await youtubeAnalytics.reports.query({
                ids: 'channel==MINE',
                startDate: start,
                endDate: end,
                dimensions: 'country',
                metrics: 'views,estimatedMinutesWatched',
                sort: '-views',
                maxResults: 25
            });

            return {
                dateRange: { startDate: start, endDate: end },
                countries: this.formatDimensionData(response.data, 'country')
            };
        } catch (error) {
            console.error('YouTube Geography Error:', error.response?.data || error.message);
            return { countries: [] };
        }
    }

    // Get subscriber source breakdown (subscribed vs unsubscribed views)
    async getSubscriberSources({ startDate, endDate }) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            return { sources: [] };
        }

        try {
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const response = await youtubeAnalytics.reports.query({
                ids: 'channel==MINE',
                startDate: start,
                endDate: end,
                dimensions: 'subscribedStatus',
                metrics: 'views,estimatedMinutesWatched',
                sort: '-views'
            });

            const rows = response.data.rows || [];
            const total = rows.reduce((sum, r) => sum + (r[1] || 0), 0);

            return {
                dateRange: { startDate: start, endDate: end },
                sources: rows.map(row => ({
                    source: row[0] === 'SUBSCRIBED' ? 'Subscribers' : 'Non-subscribers',
                    views: row[1] || 0,
                    watchTime: row[2] || 0,
                    percentage: total > 0 ? ((row[1] / total) * 100).toFixed(1) : 0
                }))
            };
        } catch (error) {
            console.error('YouTube Subscriber Sources Error:', error.response?.data || error.message);
            return { sources: [] };
        }
    }

    // Get channel-level card & end-screen CTR + optional revenue metrics
    async getChannelCardAndRevenue({ startDate, endDate } = {}) {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            return { cards: {}, endscreen: {}, revenue: null };
        }

        try {
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            // Try extended metrics including revenue; fall back gracefully if channel isn't monetized
            let response;
            try {
                response = await youtubeAnalytics.reports.query({
                    ids: 'channel==MINE',
                    startDate: start,
                    endDate: end,
                    metrics: 'cardClicks,cardImpressions,endscreenClicks,endscreenImpressions,estimatedRevenue,cpm,monetizedPlaybacks'
                });
            } catch (revErr) {
                // Revenue metrics unavailable (non-monetized channel) — fetch just cards
                response = await youtubeAnalytics.reports.query({
                    ids: 'channel==MINE',
                    startDate: start,
                    endDate: end,
                    metrics: 'cardClicks,cardImpressions,endscreenClicks,endscreenImpressions'
                });
            }

            const m = this.formatAnalyticsResponse(response.data);
            const cardCTR = m.cardImpressions > 0
                ? ((m.cardClicks / m.cardImpressions) * 100).toFixed(2)
                : null;
            const esCTR = m.endscreenImpressions > 0
                ? ((m.endscreenClicks / m.endscreenImpressions) * 100).toFixed(2)
                : null;

            return {
                dateRange: { startDate: start, endDate: end },
                cards: {
                    clicks: m.cardClicks || 0,
                    impressions: m.cardImpressions || 0,
                    ctr: cardCTR
                },
                endscreen: {
                    clicks: m.endscreenClicks || 0,
                    impressions: m.endscreenImpressions || 0,
                    ctr: esCTR
                },
                revenue: m.estimatedRevenue != null ? {
                    estimated: m.estimatedRevenue,
                    cpm: m.cpm,
                    monetizedPlaybacks: m.monetizedPlaybacks
                } : null
            };
        } catch (error) {
            console.error('YouTube Cards/Revenue Error:', error.response?.data || error.message);
            return { cards: {}, endscreen: {}, revenue: null };
        }
    }

    // Verify Analytics API connectivity (used for startup health check)
    async verifyAnalyticsAccess() {
        if (!config.GOOGLE_REFRESH_TOKEN) {
            return { ok: false, reason: 'GOOGLE_REFRESH_TOKEN not configured' };
        }
        try {
            const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
            await youtubeAnalytics.reports.query({
                ids: 'channel==MINE',
                startDate: yesterday,
                endDate: yesterday,
                metrics: 'views'
            });
            return { ok: true };
        } catch (error) {
            return { ok: false, reason: error.message };
        }
    }

    // Compare metrics
    async compareMetrics({ postId1, postId2, dateRange1, dateRange2 }) {
        const data1 = postId1 ? await this.getVideoAnalytics(postId1, { startDate: dateRange1?.start, endDate: dateRange1?.end }) : null;
        const data2 = postId2 ? await this.getVideoAnalytics(postId2, { startDate: dateRange2?.start, endDate: dateRange2?.end }) : null;

        return {
            comparison: {
                video1: { id: postId1, metrics: data1?.metrics },
                video2: { id: postId2, metrics: data2?.metrics },
                dateRange1,
                dateRange2
            },
            differences: this.calculateDifferences(data1?.metrics, data2?.metrics)
        };
    }

    // Helper: Format analytics response
    formatAnalyticsResponse(data) {
        if (!data.rows || !data.rows.length) return {};

        const headers = data.columnHeaders.map(h => h.name);
        const values = data.rows[0];

        const formatted = {};
        headers.forEach((header, index) => {
            formatted[header] = values[index];
        });

        return formatted;
    }

    // Helper: Format retention data
    formatRetentionData(data) {
        if (!data.rows) return [];

        return data.rows.map(row => ({
            timeRatio: row[0],
            audienceWatchRatio: row[1],
            relativePerformance: row[2]
        }));
    }

    // Helper: Format dimension data
    formatDimensionData(data, keyName) {
        if (!data.rows) return [];

        const totalViews = data.rows.reduce((sum, row) => sum + row[1], 0);

        return data.rows.map(row => ({
            [keyName]: row[0],
            views: row[1],
            watchTime: row[2],
            percentage: totalViews > 0 ? ((row[1] / totalViews) * 100).toFixed(1) : 0
        }));
    }

    // Helper: Format demographics data
    formatDemographicsData(data) {
        if (!data.rows) return { ageGroups: [], gender: {} };

        const ageGroups = {};
        const gender = { male: 0, female: 0, other: 0 };

        data.rows.forEach(row => {
            const [ageGroup, genderValue, percentage] = row;

            if (!ageGroups[ageGroup]) {
                ageGroups[ageGroup] = 0;
            }
            ageGroups[ageGroup] += percentage;

            if (genderValue === 'male') gender.male += percentage;
            else if (genderValue === 'female') gender.female += percentage;
            else gender.other += percentage;
        });

        return {
            ageGroups: Object.entries(ageGroups).map(([age, percentage]) => ({ age, percentage })),
            gender
        };
    }

    // Helper: Calculate differences
    calculateDifferences(metrics1, metrics2) {
        if (!metrics1 || !metrics2) return null;

        const differences = {};
        const allKeys = new Set([...Object.keys(metrics1), ...Object.keys(metrics2)]);

        allKeys.forEach(key => {
            const val1 = metrics1[key] || 0;
            const val2 = metrics2[key] || 0;
            if (typeof val1 === 'number' && typeof val2 === 'number') {
                differences[key] = {
                    absolute: val2 - val1,
                    percentage: val1 > 0 ? (((val2 - val1) / val1) * 100).toFixed(2) : 'N/A'
                };
            }
        });

        return differences;
    }
}

module.exports = new YouTubeService();
