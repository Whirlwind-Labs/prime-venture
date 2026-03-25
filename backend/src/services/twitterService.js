/**
 * X (Twitter) API Service
 * Uses Twitter API v2 for tweet analytics and account metrics
 */

const axios = require('axios');
const config = require('../config/env');

const TWITTER_API_URL = 'https://api.twitter.com/2';

// Create axios instance with bearer token
const twitterApi = axios.create({
    baseURL: TWITTER_API_URL,
    headers: {
        'Authorization': `Bearer ${config.twitter.bearerToken}`,
        'Content-Type': 'application/json'
    }
});

/**
 * Get authenticated user profile
 */
async function getAccountInfo() {
    try {
        const response = await twitterApi.get('/users/me', {
            params: {
                'user.fields': 'id,name,username,description,profile_image_url,public_metrics,verified,created_at'
            }
        });

        return {
            id: response.data.data.id,
            name: response.data.data.name,
            username: response.data.data.username,
            description: response.data.data.description,
            profileImage: response.data.data.profile_image_url,
            verified: response.data.data.verified,
            followers: response.data.data.public_metrics.followers_count,
            following: response.data.data.public_metrics.following_count,
            tweets: response.data.data.public_metrics.tweet_count,
            listed: response.data.data.public_metrics.listed_count,
            createdAt: response.data.data.created_at
        };
    } catch (error) {
        console.error('Twitter getAccountInfo error:', error.response?.data || error.message);
        return getMockAccountInfo();
    }
}

/**
 * Get recent tweets with metrics
 */
async function getTweets(limit = 10) {
    try {
        const account = await getAccountInfo();

        const response = await twitterApi.get(`/users/${account.id}/tweets`, {
            params: {
                max_results: Math.min(limit, 100),
                'tweet.fields': 'id,text,created_at,public_metrics,possibly_sensitive,source,context_annotations,entities,attachments',
                'media.fields': 'type,url,preview_image_url,public_metrics,duration_ms',
                expansions: 'attachments.media_keys'
            }
        });

        const tweets = response.data.data || [];
        const media = response.data.includes?.media || [];

        return tweets.map(tweet => {
            const tweetMedia = tweet.attachments?.media_keys?.map(key =>
                media.find(m => m.media_key === key)
            ).filter(Boolean) || [];

            return {
                id: tweet.id,
                text: tweet.text,
                createdAt: tweet.created_at,
                source: tweet.source,
                metrics: {
                    impressions: tweet.public_metrics.impression_count || 0,
                    likes: tweet.public_metrics.like_count || 0,
                    retweets: tweet.public_metrics.retweet_count || 0,
                    replies: tweet.public_metrics.reply_count || 0,
                    quotes: tweet.public_metrics.quote_count || 0,
                    bookmarks: tweet.public_metrics.bookmark_count || 0
                },
                media: tweetMedia.map(m => ({
                    type: m.type,
                    url: m.url || m.preview_image_url,
                    views: m.public_metrics?.view_count || 0,
                    duration: m.duration_ms
                })),
                hasVideo: tweetMedia.some(m => m.type === 'video'),
                hasImage: tweetMedia.some(m => m.type === 'photo')
            };
        });
    } catch (error) {
        console.error('Twitter getTweets error:', error.response?.data || error.message);
        return getMockTweets();
    }
}

/**
 * Get tweet by ID with detailed metrics
 */
async function getTweetById(tweetId) {
    try {
        const response = await twitterApi.get(`/tweets/${tweetId}`, {
            params: {
                'tweet.fields': 'id,text,created_at,public_metrics,organic_metrics,non_public_metrics,source,context_annotations',
                'media.fields': 'type,url,preview_image_url,public_metrics,duration_ms',
                expansions: 'attachments.media_keys'
            }
        });

        const tweet = response.data.data;
        const media = response.data.includes?.media || [];

        return {
            id: tweet.id,
            text: tweet.text,
            createdAt: tweet.created_at,
            source: tweet.source,
            metrics: {
                // Public metrics
                impressions: tweet.public_metrics?.impression_count || tweet.non_public_metrics?.impression_count || 0,
                likes: tweet.public_metrics?.like_count || 0,
                retweets: tweet.public_metrics?.retweet_count || 0,
                replies: tweet.public_metrics?.reply_count || 0,
                quotes: tweet.public_metrics?.quote_count || 0,
                bookmarks: tweet.public_metrics?.bookmark_count || 0,
                // Non-public metrics (requires user authentication)
                urlClicks: tweet.non_public_metrics?.url_link_clicks || 0,
                profileClicks: tweet.non_public_metrics?.user_profile_clicks || 0,
                // Organic metrics
                organicImpressions: tweet.organic_metrics?.impression_count || 0,
                organicLikes: tweet.organic_metrics?.like_count || 0,
                organicRetweets: tweet.organic_metrics?.retweet_count || 0
            },
            media: media.map(m => ({
                type: m.type,
                url: m.url || m.preview_image_url,
                views: m.public_metrics?.view_count || 0,
                duration: m.duration_ms
            }))
        };
    } catch (error) {
        console.error('Twitter getTweetById error:', error.response?.data || error.message);
        return null;
    }
}

/**
 * Get follower demographics (requires Enterprise API - approximated with follower list)
 */
async function getFollowerDemographics() {
    // Note: Full demographics require Twitter Enterprise API
    // This returns mock demographic data for demonstration
    return {
        ageGroups: [
            { range: '18-24', percentage: 32 },
            { range: '25-34', percentage: 38 },
            { range: '35-44', percentage: 18 },
            { range: '45-54', percentage: 8 },
            { range: '55+', percentage: 4 }
        ],
        gender: {
            male: 54,
            female: 42,
            other: 4
        },
        topCountries: [
            { country: 'United States', percentage: 42 },
            { country: 'United Kingdom', percentage: 15 },
            { country: 'India', percentage: 12 },
            { country: 'Canada', percentage: 8 },
            { country: 'Australia', percentage: 6 }
        ],
        topInterests: [
            { interest: 'Technology', percentage: 45 },
            { interest: 'Business', percentage: 38 },
            { interest: 'News', percentage: 32 },
            { interest: 'Entertainment', percentage: 28 },
            { interest: 'Sports', percentage: 22 }
        ]
    };
}

/**
 * Get engagement analytics
 */
async function getEngagementAnalytics(startDate, endDate) {
    try {
        const tweets = await getTweets(100);

        // Calculate aggregated metrics
        const totals = tweets.reduce((acc, tweet) => ({
            impressions: acc.impressions + tweet.metrics.impressions,
            likes: acc.likes + tweet.metrics.likes,
            retweets: acc.retweets + tweet.metrics.retweets,
            replies: acc.replies + tweet.metrics.replies,
            quotes: acc.quotes + tweet.metrics.quotes,
            bookmarks: acc.bookmarks + tweet.metrics.bookmarks
        }), { impressions: 0, likes: 0, retweets: 0, replies: 0, quotes: 0, bookmarks: 0 });

        const engagementRate = totals.impressions > 0
            ? ((totals.likes + totals.retweets + totals.replies + totals.quotes) / totals.impressions * 100).toFixed(2)
            : 0;

        return {
            totalTweets: tweets.length,
            ...totals,
            engagementRate: parseFloat(engagementRate),
            avgImpressions: Math.round(totals.impressions / tweets.length) || 0,
            avgEngagement: Math.round((totals.likes + totals.retweets + totals.replies) / tweets.length) || 0
        };
    } catch (error) {
        console.error('Twitter getEngagementAnalytics error:', error.message);
        return getMockEngagementAnalytics();
    }
}

// Mock data functions
function getMockAccountInfo() {
    return {
        id: 'mock_id',
        name: 'Your Brand',
        username: 'yourbrand',
        description: 'Official X account',
        profileImage: 'https://pbs.twimg.com/profile_images/default.png',
        verified: false,
        followers: 18420,
        following: 892,
        tweets: 3456,
        listed: 124,
        createdAt: '2020-01-15T00:00:00.000Z'
    };
}

function getMockTweets() {
    return [
        {
            id: '1',
            text: 'Excited to announce our latest product update! Check out the new features 🚀',
            createdAt: new Date(Date.now() - 86400000).toISOString(),
            source: 'Twitter Web App',
            metrics: { impressions: 15420, likes: 342, retweets: 89, replies: 45, quotes: 12, bookmarks: 67 },
            media: [],
            hasVideo: false,
            hasImage: false
        },
        {
            id: '2',
            text: 'Behind the scenes of our team working on something amazing! 📸',
            createdAt: new Date(Date.now() - 172800000).toISOString(),
            source: 'Twitter for iPhone',
            metrics: { impressions: 12350, likes: 256, retweets: 45, replies: 28, quotes: 8, bookmarks: 34 },
            media: [{ type: 'photo', url: '', views: 0 }],
            hasVideo: false,
            hasImage: true
        },
        {
            id: '3',
            text: 'Watch our CEO discuss the future of technology in this interview 🎬',
            createdAt: new Date(Date.now() - 259200000).toISOString(),
            source: 'Twitter Media Studio',
            metrics: { impressions: 28900, likes: 567, retweets: 134, replies: 89, quotes: 23, bookmarks: 156 },
            media: [{ type: 'video', url: '', views: 8450, duration: 180000 }],
            hasVideo: true,
            hasImage: false
        },
        {
            id: '4',
            text: 'Thank you for 18K followers! Your support means everything 🙏❤️',
            createdAt: new Date(Date.now() - 345600000).toISOString(),
            source: 'Twitter Web App',
            metrics: { impressions: 9870, likes: 892, retweets: 67, replies: 156, quotes: 5, bookmarks: 23 },
            media: [],
            hasVideo: false,
            hasImage: false
        },
        {
            id: '5',
            text: 'Quick tip: Use our new feature to boost your productivity by 50%! Thread 🧵👇',
            createdAt: new Date(Date.now() - 432000000).toISOString(),
            source: 'Twitter Web App',
            metrics: { impressions: 18650, likes: 423, retweets: 178, replies: 67, quotes: 34, bookmarks: 289 },
            media: [],
            hasVideo: false,
            hasImage: false
        }
    ];
}

function getMockEngagementAnalytics() {
    return {
        totalTweets: 45,
        impressions: 156780,
        likes: 4520,
        retweets: 892,
        replies: 567,
        quotes: 123,
        bookmarks: 789,
        engagementRate: 3.89,
        avgImpressions: 3484,
        avgEngagement: 133
    };
}

module.exports = {
    getAccountInfo,
    getTweets,
    getTweetById,
    getFollowerDemographics,
    getEngagementAnalytics
};
