const axios = require('axios');
const config = require('../config/env');

const api = axios.create({
    baseURL: config.META_API_URL,
    params: {
        access_token: config.META_ACCESS_TOKEN
    }
});

class InstagramService {

    // ─────────────────────────────────────────
    // ACCOUNT OVERVIEW
    // ─────────────────────────────────────────

    async getAccountOverview() {
        if (!config.META_ACCESS_TOKEN || !config.INSTAGRAM_BUSINESS_ACCOUNT_ID) {
            throw new Error('Instagram configuration missing. Please check META_ACCESS_TOKEN and INSTAGRAM_BUSINESS_ACCOUNT_ID in .env file.');
        }

        const accountId = config.INSTAGRAM_BUSINESS_ACCOUNT_ID;

        // Fetch account info and last-28d insights in parallel
        const [accountRes, insights] = await Promise.all([
            api.get(`/${accountId}`, {
                params: {
                    fields: 'id,username,name,profile_picture_url,followers_count,follows_count,media_count,biography,website'
                }
            }),
            this.getAccountInsights({ period: 'last_28d' }).catch(() => ({})),
        ]);

        return {
            platform: 'instagram',
            account: accountRes.data,
            insights,
            lastUpdated: new Date().toISOString()
        };
    }

    // ─────────────────────────────────────────
    // ACCOUNT INSIGHTS (with date range support)
    // ─────────────────────────────────────────

    async getAccountInsights({ startDate, endDate, period = 'last_28d' } = {}) {
        const accountId = config.INSTAGRAM_BUSINESS_ACCOUNT_ID;

        // Build since/until unix timestamps
        let since, until;
        if (startDate && endDate) {
            since = Math.floor(new Date(startDate).getTime() / 1000);
            until = Math.floor(new Date(endDate).getTime() / 1000);
        } else {
            // Default: last 28 days
            until = Math.floor(Date.now() / 1000);
            since = until - 28 * 86400;
        }

        try {
            // Fetch reach + impressions + profile_views in one call (metric_type=total_value sums across range)
            // NOTE: 'impressions' is NOT supported — use 'views' instead for Instagram
            // Supported metrics (as of v22+): reach, views, profile_views, website_clicks,
            //   total_interactions, likes, comments, shares, saves, accounts_engaged, follower_count
            const [mainRes, followersRes] = await Promise.all([
                api.get(`/${accountId}/insights`, {
                    params: {
                        metric: 'reach,views,profile_views,website_clicks,total_interactions,accounts_engaged',
                        period: 'day',
                        since,
                        until,
                        metric_type: 'total_value'
                    }
                }).catch(() => null),
                // follower_count uses period=day without metric_type
                api.get(`/${accountId}/insights`, {
                    params: {
                        metric: 'follower_count',
                        period: 'day',
                        since,
                        until
                    }
                }).catch(() => null),
            ]);

            const insights = {};

            // Parse total_value metrics
            if (mainRes?.data?.data) {
                mainRes.data.data.forEach(m => {
                    insights[m.name] = m.total_value?.value ?? 0;
                });
            }

            // Parse follower_count (sum daily deltas to get net change)
            if (followersRes?.data?.data?.[0]?.values) {
                const vals = followersRes.data.data[0].values;
                insights.follower_count = vals.reduce((sum, v) => sum + (v.value || 0), 0);
            }

            return insights;
        } catch (error) {
            console.warn('Instagram insights fetch failed:', error.response?.data?.error?.message || error.message);
            return {};
        }
    }

    // ─────────────────────────────────────────
    // AUDIENCE DEMOGRAPHICS
    // ─────────────────────────────────────────

    async getAudienceDemographics(timeframe = 'this_month') {
        const accountId = config.INSTAGRAM_BUSINESS_ACCOUNT_ID;

        try {
            const response = await api.get(`/${accountId}/insights`, {
                params: {
                    metric: 'follower_demographics',
                    period: 'lifetime',
                    timeframe,
                    breakdown: 'age,gender,city,country',
                    metric_type: 'total_value'
                }
            });

            const raw = response.data.data || [];
            const result = { ageGroups: [], gender: {}, cities: [], countries: [] };

            raw.forEach(metric => {
                const breakdowns = metric.total_value?.breakdowns || [];
                breakdowns.forEach(bd => {
                    const dimType = bd.dimension_keys?.[0];
                    const results = bd.results || [];

                    if (dimType === 'age') {
                        result.ageGroups = results.map(r => ({
                            age: r.dimension_values?.[0],
                            count: r.value
                        })).sort((a, b) => (a.age || '').localeCompare(b.age || ''));
                    } else if (dimType === 'gender') {
                        results.forEach(r => {
                            result.gender[r.dimension_values?.[0]] = r.value;
                        });
                    } else if (dimType === 'city') {
                        result.cities = results.map(r => ({
                            city: r.dimension_values?.[0],
                            count: r.value
                        })).sort((a, b) => b.count - a.count).slice(0, 20);
                    } else if (dimType === 'country') {
                        result.countries = results.map(r => ({
                            country: r.dimension_values?.[0],
                            count: r.value
                        })).sort((a, b) => b.count - a.count).slice(0, 20);
                    }
                });
            });

            return {
                timeframe,
                followers: result,
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.warn('Instagram demographics unavailable:', error.response?.data?.error?.message || error.message);
            return {
                timeframe,
                followers: { ageGroups: [], gender: {}, cities: [], countries: [] },
                lastUpdated: new Date().toISOString()
            };
        }
    }

    // ─────────────────────────────────────────
    // MEDIA (POSTS) WITH INSIGHTS
    // ─────────────────────────────────────────

    async getMediaWithInsights(limit = 25) {
        const accountId = config.INSTAGRAM_BUSINESS_ACCOUNT_ID;

        const mediaRes = await api.get(`/${accountId}/media`, {
            params: {
                fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count',
                limit
            }
        });

        const media = mediaRes.data.data || [];

        // Fetch insights for each post in parallel (batched to avoid rate limits)
        const withInsights = await Promise.all(
            media.map(post => this.getMediaInsights(post.id).then(ins => ({ ...post, insights: ins })).catch(() => post))
        );

        return {
            media: withInsights,
            paging: mediaRes.data.paging,
            count: withInsights.length
        };
    }

    // ─────────────────────────────────────────
    // SINGLE POST INSIGHTS
    // ─────────────────────────────────────────

    async getMediaInsights(mediaId) {
        try {
            // NOTE: 'impressions' and 'plays' no longer supported in v22+
            // Works for both IMAGE and VIDEO media types
            const response = await api.get(`/${mediaId}/insights`, {
                params: {
                    metric: 'reach,likes,comments,shares,saved,total_interactions'
                }
            });
            const ins = {};
            (response.data.data || []).forEach(m => { ins[m.name] = m.values?.[0]?.value ?? 0; });
            return ins;
        } catch {
            return {};
        }
    }

    // ─────────────────────────────────────────
    // STORIES INSIGHTS
    // ─────────────────────────────────────────

    async getStoriesInsights() {
        const accountId = config.INSTAGRAM_BUSINESS_ACCOUNT_ID;

        try {
            // Fetch recent stories
            const storiesRes = await api.get(`/${accountId}/stories`, {
                params: {
                    fields: 'id,caption,media_type,media_url,timestamp,permalink'
                }
            });

            const stories = storiesRes.data.data || [];

            // Fetch insights for each story in parallel
            const withInsights = await Promise.all(
                stories.map(async story => {
                    try {
                        const insRes = await api.get(`/${story.id}/insights`, {
                            params: { metric: 'reach,taps_forward,taps_back,exits,replies' }
                        });
                        const ins = {};
                        (insRes.data.data || []).forEach(m => { ins[m.name] = m.values?.[0]?.value ?? 0; });
                        return { ...story, insights: ins };
                    } catch {
                        return story;
                    }
                })
            );

            // Aggregate totals
            const totals = withInsights.reduce((acc, s) => {
                acc.impressions    += s.insights?.impressions    || 0;
                acc.reach          += s.insights?.reach          || 0;
                acc.taps_forward   += s.insights?.taps_forward   || 0;
                acc.taps_back      += s.insights?.taps_back      || 0;
                acc.exits          += s.insights?.exits          || 0;
                acc.replies        += s.insights?.replies        || 0;
                return acc;
            }, { impressions: 0, reach: 0, taps_forward: 0, taps_back: 0, exits: 0, replies: 0 });

            return {
                stories: withInsights,
                totals,
                count: stories.length,
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.warn('Instagram stories unavailable:', error.response?.data?.error?.message || error.message);
            return { stories: [], totals: {}, count: 0, lastUpdated: new Date().toISOString() };
        }
    }

    // ─────────────────────────────────────────
    // REELS INSIGHTS
    // ─────────────────────────────────────────

    async getReelsInsights() {
        const accountId = config.INSTAGRAM_BUSINESS_ACCOUNT_ID;

        try {
            // Get recent media and filter for REELs
            const mediaRes = await api.get(`/${accountId}/media`, {
                params: {
                    fields: 'id,caption,media_type,thumbnail_url,permalink,timestamp,like_count,comments_count',
                    limit: 50
                }
            });

            const reels = (mediaRes.data.data || []).filter(m => m.media_type === 'VIDEO' || m.media_type === 'REEL');

            // Fetch reel-specific insights in parallel
            const withInsights = await Promise.all(
                reels.map(async reel => {
                    try {
                        const insRes = await api.get(`/${reel.id}/insights`, {
                            params: { metric: 'reach,likes,comments,shares,saved,total_interactions' }
                        });
                        const ins = {};
                        (insRes.data.data || []).forEach(m => { ins[m.name] = m.values?.[0]?.value ?? 0; });
                        return { ...reel, insights: ins };
                    } catch {
                        return reel;
                    }
                })
            );

            // Aggregate totals
            const totals = withInsights.reduce((acc, r) => {
                acc.plays              += r.insights?.plays              || 0;
                acc.impressions        += r.insights?.impressions        || 0;
                acc.reach              += r.insights?.reach              || 0;
                acc.likes              += r.like_count                   || r.insights?.likes              || 0;
                acc.comments           += r.comments_count               || r.insights?.comments           || 0;
                acc.shares             += r.insights?.shares             || 0;
                acc.saved              += r.insights?.saved              || 0;
                acc.total_interactions += r.insights?.total_interactions || 0;
                return acc;
            }, { plays: 0, impressions: 0, reach: 0, likes: 0, comments: 0, shares: 0, saved: 0, total_interactions: 0 });

            return {
                reels: withInsights,
                totals,
                count: reels.length,
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.warn('Instagram reels unavailable:', error.response?.data?.error?.message || error.message);
            return { reels: [], totals: {}, count: 0, lastUpdated: new Date().toISOString() };
        }
    }
}

module.exports = new InstagramService();
