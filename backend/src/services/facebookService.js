const axios = require('axios');
const config = require('../config/env');

// Use the Page Access Token directly (already a page token from .env)
const api = axios.create({
    baseURL: config.META_API_URL,
    params: {
        access_token: config.META_ACCESS_TOKEN
    }
});

class FacebookService {

    // ─────────────────────────────────────────
    // PAGE OVERVIEW
    // ─────────────────────────────────────────

    async getPageOverview() {
        if (!config.META_ACCESS_TOKEN || !config.FACEBOOK_PAGE_ID) {
            throw new Error('Facebook configuration missing. Please check META_ACCESS_TOKEN and FACEBOOK_PAGE_ID in .env file.');
        }

        const pageId = config.FACEBOOK_PAGE_ID;

        const [pageRes, insights] = await Promise.all([
            api.get(`/${pageId}`, {
                params: {
                    fields: 'id,name,about,category,fan_count,followers_count,link,picture,cover,website'
                }
            }),
            this.getPageInsights({ period: 'last_28d' }).catch(() => ({})),
        ]);

        return {
            platform: 'facebook',
            page: pageRes.data,
            insights,
            lastUpdated: new Date().toISOString()
        };
    }

    // ─────────────────────────────────────────
    // PAGE INSIGHTS (with date range support)
    // ─────────────────────────────────────────

    async getPageInsights({ startDate, endDate, period: _period } = {}) {
        const pageId = config.FACEBOOK_PAGE_ID;

        let since, until;
        if (startDate && endDate) {
            since = Math.floor(new Date(startDate).getTime() / 1000);
            until = Math.floor(new Date(endDate).getTime() / 1000);
        } else {
            until = Math.floor(Date.now() / 1000);
            since = until - 28 * 86400;
        }

        // Facebook page insights use 'day' period with since/until range
        // NOTE: page_impressions is NOT a valid metric — use page_impressions_unique
        // page_fan_adds also not supported on new/low-volume pages
        const metricGroups = [
            'page_impressions_unique',
            'page_post_engagements,page_views_total',
        ];

        const results = {};

        await Promise.all(metricGroups.map(async metrics => {
            try {
                const res = await api.get(`/${pageId}/insights`, {
                    params: { metric: metrics, period: 'day', since, until }
                });
                (res.data.data || []).forEach(m => {
                    // Sum daily values across the date range
                    const total = (m.values || []).reduce((sum, v) => sum + (v.value || 0), 0);
                    results[m.name] = total;
                });
            } catch (err) {
                console.warn(`Facebook insights (${metrics}) unavailable:`, err.response?.data?.error?.message || err.message);
            }
        }));

        return results;
    }

    // ─────────────────────────────────────────
    // POSTS WITH INSIGHTS
    // ─────────────────────────────────────────

    async getPostsWithInsights(limit = 25) {
        const pageId = config.FACEBOOK_PAGE_ID;

        const response = await api.get(`/${pageId}/posts`, {
            params: {
                fields: 'id,message,created_time,permalink_url,full_picture,shares,reactions.summary(true),comments.summary(true)',
                limit
            }
        });

        const posts = response.data.data || [];

        // Fetch per-post insights in parallel
        const withInsights = await Promise.all(
            posts.map(post =>
                this.getPostInsights(post.id)
                    .then(ins => ({ ...post, insights: ins }))
                    .catch(() => post)
            )
        );

        return {
            posts: withInsights,
            paging: response.data.paging,
            count: withInsights.length
        };
    }

    // ─────────────────────────────────────────
    // SINGLE POST INSIGHTS
    // ─────────────────────────────────────────

    async getPostInsights(postId) {
        try {
            // NOTE: post_impressions and post_engaged_users are not valid — only these work:
            const response = await api.get(`/${postId}/insights`, {
                params: {
                    metric: 'post_impressions_unique,post_clicks,post_reactions_by_type_total'
                }
            });
            const ins = {};
            (response.data.data || []).forEach(m => {
                ins[m.name] = m.values?.[0]?.value ?? 0;
            });
            return ins;
        } catch {
            return {};
        }
    }

    // ─────────────────────────────────────────
    // VIDEO INSIGHTS
    // ─────────────────────────────────────────

    async getVideoInsights(limit = 25) {
        const pageId = config.FACEBOOK_PAGE_ID;

        try {
            const videosRes = await api.get(`/${pageId}/videos`, {
                params: {
                    fields: 'id,title,description,permalink_url,picture,created_time,length,views',
                    limit
                }
            });

            const videos = videosRes.data.data || [];

            const withInsights = await Promise.all(
                videos.map(async video => {
                    try {
                        const insRes = await api.get(`/${video.id}/video_insights`, {
                            params: {
                                metric: 'total_video_views,total_video_impressions,total_video_view_time,total_video_avg_time_watched,total_video_complete_views_organic,total_video_10s_views'
                            }
                        });
                        const ins = {};
                        (insRes.data.data || []).forEach(m => { ins[m.name] = m.values?.[0]?.value ?? 0; });
                        return { ...video, insights: ins };
                    } catch {
                        return video;
                    }
                })
            );

            // Aggregate totals
            const totals = withInsights.reduce((acc, v) => {
                acc.total_video_views       += v.insights?.total_video_views       || v.views || 0;
                acc.total_video_impressions += v.insights?.total_video_impressions || 0;
                acc.total_10s_views         += v.insights?.total_video_10s_views   || 0;
                acc.total_complete_views    += v.insights?.total_video_complete_views_organic || 0;
                return acc;
            }, { total_video_views: 0, total_video_impressions: 0, total_10s_views: 0, total_complete_views: 0 });

            return {
                videos: withInsights,
                totals,
                count: videos.length,
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.warn('Facebook video insights unavailable:', error.response?.data?.error?.message || error.message);
            return { videos: [], totals: {}, count: 0, lastUpdated: new Date().toISOString() };
        }
    }

    // ─────────────────────────────────────────
    // REACTIONS BREAKDOWN
    // ─────────────────────────────────────────

    async getReactionsBreakdown({ startDate, endDate } = {}) {
        const pageId = config.FACEBOOK_PAGE_ID;

        let since, until;
        if (startDate && endDate) {
            since = Math.floor(new Date(startDate).getTime() / 1000);
            until = Math.floor(new Date(endDate).getTime() / 1000);
        } else {
            until = Math.floor(Date.now() / 1000);
            since = until - 28 * 86400;
        }

        try {
            // Fetch posts with per-type reaction counts using separate type queries
            const postsRes = await api.get(`/${pageId}/posts`, {
                params: {
                    fields: 'id,reactions.summary(true)',
                    since,
                    until,
                    limit: 50
                }
            });

            const posts = postsRes.data.data || [];

            // Per-type breakdown: fetch each type in parallel for the page's recent posts
            // Using post_reactions_by_type_total insights metric per post
            const totals = { LIKE: 0, LOVE: 0, HAHA: 0, WOW: 0, SAD: 0, ANGRY: 0 };

            await Promise.all(posts.map(async post => {
                try {
                    const insRes = await api.get(`/${post.id}/insights`, {
                        params: { metric: 'post_reactions_by_type_total' }
                    });
                    const breakdown = insRes.data.data?.[0]?.values?.[0]?.value || {};
                    Object.entries(breakdown).forEach(([type, count]) => {
                        const key = type.toUpperCase();
                        if (totals[key] !== undefined) totals[key] += count || 0;
                    });
                } catch { /* skip if post insights unavailable */ }
            }));

            return {
                reactions: totals,
                postCount: posts.length,
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.warn('Facebook reactions breakdown unavailable:', error.response?.data?.error?.message || error.message);
            return { reactions: {}, postCount: 0, lastUpdated: new Date().toISOString() };
        }
    }

    // ─────────────────────────────────────────
    // AUDIENCE DEMOGRAPHICS
    // ─────────────────────────────────────────

    async getAudienceDemographics() {
        // page_fans_city/country/gender_age are no longer valid metrics in current API versions
        // Return empty demographics gracefully
        return {
            demographics: {},
            lastUpdated: new Date().toISOString()
        };
    }

    // Legacy method kept for compatibility
    async getPagePosts(limit = 25) {
        return this.getPostsWithInsights(limit);
    }
}

module.exports = new FacebookService();
