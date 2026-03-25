const axios = require('axios');
const config = require('../config/env');

const BASE_URL = 'https://api.captivate.fm';

class CaptivateService {
    constructor() {
        this._jwt = null;
        this._jwtExpiry = null;
    }

    // Authenticate and get JWT (cached, refreshed after 12h)
    async getJWT() {
        if (this._jwt && this._jwtExpiry && Date.now() < this._jwtExpiry) {
            return this._jwt;
        }

        const userId = config.CAPTIVATE_USER_ID;
        const apiKey = config.CAPTIVATE_API_KEY;

        if (!userId || !apiKey) {
            throw new Error('Captivate configuration missing. Please check CAPTIVATE_USER_ID and CAPTIVATE_API_KEY in .env file.');
        }

        const response = await axios.post(`${BASE_URL}/authenticate/token`, {
            username: userId,
            token: apiKey
        });

        const jwt = response.data?.token || response.data?.user?.token;
        if (!jwt) {
            throw new Error('Captivate authentication failed: no token returned');
        }

        this._jwt = jwt;
        this._jwtExpiry = Date.now() + 12 * 60 * 60 * 1000;
        return jwt;
    }

    // Authenticated GET helper
    async get(path, params = {}) {
        const jwt = await this.getJWT();
        const response = await axios.get(`${BASE_URL}${path}`, {
            headers: { Authorization: `Bearer ${jwt}` },
            params
        });
        return response.data;
    }

    // ─────────────────────────────────────────
    // SHOWS
    // ─────────────────────────────────────────

    // List all shows for the user
    async getShows() {
        const userId = config.CAPTIVATE_USER_ID;
        const data = await this.get(`/users/${userId}/shows`);
        const raw = data.shows || data || [];
        return raw.map(s => this._normalizeShow(s));
    }

    // Full detail for a single show
    async getShow(showId) {
        const data = await this.get(`/shows/${showId}`);
        return this._normalizeShow(data.show || data);
    }

    // RSS feed URL for a show
    async getShowFeed(showId) {
        const data = await this.get(`/shows/${showId}/feed`);
        return data.feed || null;
    }

    // Subscriber list for a show
    async getSubscribers(showId) {
        try {
            const data = await this.get(`/shows/${showId}/subscribers`);
            return {
                totalCount: data.totalCount || 0,
                subscribers: data.subscribers || []
            };
        } catch {
            return { totalCount: 0, subscribers: [] };
        }
    }

    // ─────────────────────────────────────────
    // EPISODES
    // ─────────────────────────────────────────

    // Get all episodes for a show (up to limit)
    async getEpisodes(showId, limit = 200) {
        try {
            const data = await this.get(`/shows/${showId}/episodes`, { limit });
            const episodes = data.episodes || data || [];
            return {
                count: data.count || episodes.length,
                episodes: episodes.map(ep => this._normalizeEpisode(ep))
            };
        } catch (error) {
            console.error('Captivate Episodes Error:', error.response?.data || error.message);
            return { count: 0, episodes: [] };
        }
    }

    // Get single episode detail
    async getEpisode(episodeId) {
        const data = await this.get(`/episodes/${episodeId}`);
        return this._normalizeEpisode(data.episode || data);
    }

    // ─────────────────────────────────────────
    // USER PROFILE
    // ─────────────────────────────────────────

    async getUser() {
        const userId = config.CAPTIVATE_USER_ID;
        const data = await this.get(`/users/${userId}`);
        const u = data.user || data;
        return {
            id: u.id || userId,
            name: u.name,
            email: u.email,
            biography: u.biography,
            created: u.created,
            defaultShow: u.default_show
        };
    }

    // ─────────────────────────────────────────
    // OVERVIEW (used by /api/overview)
    // ─────────────────────────────────────────

    async getOverview() {
        const shows = await this.getShows();
        if (!shows || shows.length === 0) {
            return { platform: 'captivate', shows: [], error: 'No shows found' };
        }

        const showSummary = shows[0];
        const showId = showSummary.id;

        // Fetch full show detail, all episodes, feed URL and subscribers in parallel
        const [fullShow, episodeData, feedUrl, subscriberData] = await Promise.all([
            this.getShow(showId).catch(() => showSummary),
            this.getEpisodes(showId, 200),
            this.getShowFeed(showId).catch(() => null),
            this.getSubscribers(showId).catch(() => ({ totalCount: 0, subscribers: [] }))
        ]);

        // Merge: fullShow adds detail fields, but don't overwrite showSummary values with undefined
        const show = { ...showSummary, ...Object.fromEntries(Object.entries(fullShow).filter(([, v]) => v !== undefined && v !== null)) };

        const episodes = episodeData.episodes;
        const totalEpisodes = episodeData.count;

        // Derive lastPublished from most recent episode if not available from show
        if (!show.lastPublished) {
            const sortedByDate = episodes.filter(ep => ep.publishedAt).sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
            show.lastPublished = sortedByDate[0]?.publishedAt || null;
        }

        // Derive stats from episode data
        const totalPlays = episodes.reduce((sum, ep) => sum + (ep.plays || 0), 0);
        const totalUniqueListeners = episodes.reduce((sum, ep) => sum + (ep.uniqueListeners || 0), 0);
        const publishedEpisodes = episodes.filter(ep => ep.status === 'Published');
        const avgPerEpisode = publishedEpisodes.length > 0
            ? Math.round(totalPlays / publishedEpisodes.length)
            : 0;

        // Episode type breakdown
        const typeBreakdown = episodes.reduce((acc, ep) => {
            const t = ep.episodeType || 'full';
            acc[t] = (acc[t] || 0) + 1;
            return acc;
        }, {});

        // Season breakdown
        const seasonBreakdown = episodes.reduce((acc, ep) => {
            const s = ep.season && ep.season > 0 ? `Season ${ep.season}` : 'No Season';
            acc[s] = (acc[s] || 0) + 1;
            return acc;
        }, {});

        // Publication timeline (episodes per month, last 12 months)
        const now = new Date();
        const monthlyTimeline = [];
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const label = d.toLocaleString('default', { month: 'short', year: '2-digit' });
            const count = episodes.filter(ep => {
                if (!ep.publishedAt) return false;
                const epDate = new Date(ep.publishedAt);
                return epDate.getFullYear() === d.getFullYear() && epDate.getMonth() === d.getMonth();
            }).length;
            monthlyTimeline.push({ label, count });
        }

        // Latest episodes (top 10 for overview)
        const recentEpisodes = episodes.slice(0, 10);

        // Fetch live analytics and audience geography in parallel
        const [analytics, audienceData] = await Promise.all([
            this.getAnalytics(showId, episodes).catch(() => null),
            this.getAudience(showId).catch(() => ({ geography: [], technology: [] })),
        ]);

        // Use live analytics totals if available; fall back to legacy ep.plays sum
        const liveDownloads    = analytics?.summary?.downloads?.allTime    || totalPlays;
        const liveUniqueListeners = analytics?.summary?.uniqueListeners?.allTime || totalUniqueListeners;
        const liveAvgPerEpisode   = publishedEpisodes.length > 0
            ? Math.round(liveDownloads / publishedEpisodes.length)
            : avgPerEpisode;

        return {
            platform: 'captivate',
            show: {
                id: show.id,
                title: show.title,
                description: show.description,
                artwork: show.artwork,
                author: show.author,
                language: show.language,
                copyright: show.copyright,
                link: show.link,
                feedUrl,
                episodeCount: totalEpisodes,
                publishedEpisodeCount: publishedEpisodes.length,
                type: show.type,
                explicit: show.explicit,
                status: show.status,
                created: show.created,
                lastPublished: show.lastPublished,
                appleSubmissionId: show.appleSubmissionId
            },
            stats: {
                totalDownloads: liveDownloads,
                uniqueListeners: liveUniqueListeners,
                averagePerEpisode: liveAvgPerEpisode,
                subscriberCount: subscriberData.totalCount,
                typeBreakdown,
                seasonBreakdown,
                monthlyTimeline
            },
            analytics,
            geography: audienceData.geography,
            episodes: recentEpisodes,
            allShows: shows,
            lastUpdated: new Date().toISOString()
        };
    }

    // Resolve a period string to { gte, lte } unix timestamps
    _resolvePeriod(period, customGte, customLte) {
        const now = Math.floor(Date.now() / 1000);
        const todayStart = now - (now % 86400);

        switch (period) {
            case 'today':     return { gte: todayStart,          lte: now };
            case 'yesterday': return { gte: todayStart - 86400,  lte: todayStart };
            case 'last7':     return { gte: now - 7  * 86400,    lte: now };
            case 'last28':    return { gte: now - 28 * 86400,    lte: now };
            case 'last60':    return { gte: now - 60 * 86400,    lte: now };
            case 'last90':    return { gte: now - 90 * 86400,    lte: now };
            case 'lastMonth': {
                const d = new Date();
                const start = new Date(d.getFullYear(), d.getMonth() - 1, 1);
                const end   = new Date(d.getFullYear(), d.getMonth(), 1);
                return { gte: Math.floor(start.getTime() / 1000), lte: Math.floor(end.getTime() / 1000) };
            }
            case 'allTime':   return { gte: 946684800, lte: now }; // year 2000 (min allowed by API)
            case 'custom':    return { gte: parseInt(customGte) || (now - 28 * 86400), lte: parseInt(customLte) || now };
            default:          return { gte: now - 28 * 86400, lte: now }; // default last28
        }
    }

    // Pick chart interval based on range width
    _chartInterval(gte, lte) {
        const days = (lte - gte) / 86400;
        if (days <= 2)   return '1h';
        if (days <= 90)  return '1d';
        if (days <= 365) return '7d';
        return '1M';
    }

    async getAnalytics(showId, episodes = [], period = 'last28', customGte = null, customLte = null) {
        const now = Math.floor(Date.now() / 1000);
        const todayStart = now - (now % 86400);

        // Selected range (for trend chart + selected period totals)
        const sel = this._resolvePeriod(period, customGte, customLte);
        const interval = this._chartInterval(sel.gte, sel.lte);

        // Compute the prior equivalent window for accurate delta comparisons
        const selWidth = sel.lte - sel.gte;
        const prev = { gte: sel.gte - selWidth, lte: sel.gte };

        // Always-fixed ranges for the summary cards (today/yesterday/7d/28d/90d/alltime)
        const fixed = {
            today:     { gte: todayStart,         lte: now },
            yesterday: { gte: todayStart - 86400,  lte: todayStart },
            last7:     { gte: now - 7  * 86400,   lte: now },
            last28:    { gte: now - 28 * 86400,   lte: now },
            last90:    { gte: now - 90 * 86400,   lte: now },
        };

        const basic = async (gte, lte, isUnique) =>
            this.post(`/insights/${showId}/basic`, { gteUnix: gte, lteUnix: lte, isUnique }).then(d => d.total).catch(() => 0);

        const [
            dlToday, dlYesterday, dl7, dl28, dl90,
            ulToday, ulYesterday, ul7, ul28, ul90,
            dlSelected, ulSelected, ulAllTime,
            // Actual prior-window totals for real delta comparison
            dlPrev7, dlPrev28, dlPrev90, dlPrevSelected,
            averages, overTimeSel, overTime12m, fromPublish, lastUpdated, appsData
        ] = await Promise.all([
            basic(fixed.today.gte,     fixed.today.lte,     false),
            basic(fixed.yesterday.gte, fixed.yesterday.lte, false),
            basic(fixed.last7.gte,     fixed.last7.lte,     false),
            basic(fixed.last28.gte,    fixed.last28.lte,    false),
            basic(fixed.last90.gte,    fixed.last90.lte,    false),
            basic(fixed.today.gte,     fixed.today.lte,     true),
            basic(fixed.yesterday.gte, fixed.yesterday.lte, true),
            basic(fixed.last7.gte,     fixed.last7.lte,     true),
            basic(fixed.last28.gte,    fixed.last28.lte,    true),
            basic(fixed.last90.gte,    fixed.last90.lte,    true),
            // Selected period totals
            basic(sel.gte, sel.lte, false),
            basic(sel.gte, sel.lte, true),
            // True all-time unique listeners (year 2000 → now)
            basic(946684800, now, true),
            // Prior windows for accurate delta rows
            basic(now - 14 * 86400, now - 7  * 86400, false),
            basic(now - 56 * 86400, now - 28 * 86400, false),
            basic(now - 180* 86400, now - 90 * 86400, false),
            basic(prev.gte, prev.lte, false),
            this.get(`/insights/${showId}/averages`, { intervalDays: 1 }).catch(() => ({})),
            // Trend chart for selected period
            this.post(`/insights/${showId}/over-time`, { gteUnix: sel.gte, lteUnix: sel.lte, interval }).catch(() => ({})),
            // 12-month trend (always)
            this.post(`/insights/${showId}/over-time`, { gteUnix: now - 365 * 86400, lteUnix: now, interval: '1M' }).catch(() => ({})),
            this.get(`/insights/${showId}/from-episode-publish`).catch(() => ({})),
            this.get(`/insights/last-updated`).catch(() => ({})),
            // App / client breakdown
            this.getApps(showId).catch(() => []),
        ]);

        const allTimeTotal = averages.hits || 0;

        // Per-episode download map
        const episodeTotals = fromPublish.episodeTotals || {};
        const episodeDownloads = episodes.map(ep => ({
            id: ep.id,
            title: ep.title,
            downloads: episodeTotals[ep.id] || 0,
            publishedAt: ep.publishedAt,
            artwork: ep.artwork,
        })).sort((a, b) => b.downloads - a.downloads);

        // Format trend data
        const fmtDate = (ts, int) => {
            const d = new Date(ts);
            if (int === '1h') return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
            if (int === '1M') return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
            return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
        };

        return {
            period,
            periodRange: { gte: sel.gte, lte: sel.lte },
            lastUpdated: lastUpdated.last_updated || null,
            summary: {
                downloads: {
                    today:     dlToday,
                    yesterday: dlYesterday,
                    last7:     dl7,
                    last28:    dl28,
                    last90:    dl90,
                    allTime:   allTimeTotal,
                    selected:  dlSelected,
                },
                uniqueListeners: {
                    today:     ulToday,
                    yesterday: ulYesterday,
                    last7:     ul7,
                    last28:    ul28,
                    last90:    ul90,
                    allTime:   ulAllTime,
                    selected:  ulSelected,
                },
                averages: {
                    perDay:    averages.average || 0,
                    perWeek:   Math.round((averages.average || 0) * 7),
                    per28Days: Math.round((averages.average || 0) * 28),
                    per90Days: Math.round((averages.average || 0) * 90),
                },
                // Actual prior-window totals for accurate delta comparisons (not approximations)
                previousPeriod: {
                    last7:    dlPrev7,
                    last28:   dlPrev28,
                    last90:   dlPrev90,
                    selected: dlPrevSelected,
                },
            },
            engagement: {
                selectedTrend: (overTimeSel.overTime || []).map((pt, i) => ({
                    date:      fmtDate(pt.timestamp, interval),
                    downloads: pt.total,
                    unique:    overTimeSel.uniqueOverTime?.[i]?.total || 0,
                })),
                monthlyTrend: (overTime12m.overTime || []).map((pt, i) => ({
                    label:     fmtDate(pt.timestamp, '1M'),
                    downloads: pt.total,
                    unique:    overTime12m.uniqueOverTime?.[i]?.total || 0,
                })),
            },
            topEpisodes: episodeDownloads.slice(0, 20),
            episodeTotals,  // full map: { episodeId: downloadCount } for all episodes
            apps: appsData, // podcast app / client breakdown
        };
    }

    // Authenticated POST helper
    async post(path, body = {}) {
        const jwt = await this.getJWT();
        const response = await axios.post(`${BASE_URL}${path}`, body, {
            headers: { Authorization: `Bearer ${jwt}` }
        });
        return response.data;
    }

    // Legacy methods kept for compatibility
    async getShowStats(showId, startDate, endDate) {
        // Captivate doesn't expose a /stats endpoint — derive from episodes
        try {
            const { episodes } = await this.getEpisodes(showId, 200);
            const totalDownloads = episodes.reduce((s, e) => s + (e.plays || 0), 0);
            const uniqueListeners = episodes.reduce((s, e) => s + (e.uniqueListeners || 0), 0);
            return { totalDownloads, uniqueListeners, averagePerEpisode: 0, last7Days: 0, last30Days: 0, last90Days: 0 };
        } catch {
            return { totalDownloads: 0 };
        }
    }

    async getEpisodeStats(episodeId) {
        try {
            const ep = await this.getEpisode(episodeId);
            return { plays: ep.plays || 0, uniqueListeners: ep.uniqueListeners || 0 };
        } catch {
            return { plays: 0 };
        }
    }

    async getEpisodeAnalytics(episodeId) {
        // Get show id first
        const shows = await this.getShows();
        const showId = shows[0]?.id;
        if (!showId) throw new Error('No show found');

        // Get episode metadata
        const epData = await this.get(`/episodes/${episodeId}/analytics`).catch(() => null);
        const ep = epData?.episode || {};
        const pubDateStr = ep.published_date; // "2025/12/18 06:30:00"
        const pubUnix = pubDateStr
            ? Math.floor(new Date(pubDateStr.replace(/\//g, '-')).getTime() / 1000)
            : null;

        const now = Math.floor(Date.now() / 1000);
        const todayStart = now - (now % 86400);

        // Parallel fetches
        const [allTime, todayHits, first24h, first28d, overTime, monthly] = await Promise.all([
            // All-time downloads + unique listeners
            this.get(`/insights/${showId}/overview/${episodeId}`, { requiresUnique: 'true' }).catch(() => ({ hits: 0 })),
            // Today's downloads
            this.get(`/insights/${showId}/overview/${episodeId}`, { start: todayStart, end: now }).catch(() => ({ hits: 0 })),
            // First 24h after publish
            pubUnix
                ? this.get(`/insights/${showId}/overview/${episodeId}`, { start: pubUnix, end: pubUnix + 86400 }).catch(() => ({ hits: 0 }))
                : Promise.resolve({ hits: 0 }),
            // First 28 days after publish
            pubUnix
                ? this.get(`/insights/${showId}/overview/${episodeId}`, { start: pubUnix, end: pubUnix + 28 * 86400 }).catch(() => ({ hits: 0 }))
                : Promise.resolve({ hits: 0 }),
            // Daily trend since publish (or last 90d)
            this.post(`/insights/${showId}/over-time/${episodeId}`, {
                gteUnix: pubUnix || (now - 90 * 86400),
                lteUnix: now,
                interval: '1d'
            }).catch(() => ({})),
            // Monthly breakdown
            this.get(`/insights/${showId}/monthly/${episodeId}`).catch(() => ({})),
        ]);

        // Build daily trend (non-zero only, last 60 days max for readability)
        const dailyTrend = (overTime.overTime || [])
            .slice(-60)
            .map((pt, i) => ({
                date: new Date(pt.timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
                downloads: pt.total,
                unique: overTime.uniqueOverTime?.[i]?.total || 0,
            }));

        // Monthly non-zero entries
        const monthlyData = (monthly.past_12_months || [])
            .filter(m => m.y > 0)
            .map(m => ({ label: m.x, downloads: m.y }));

        return {
            episodeId,
            episode: {
                id: ep.id,
                title: ep.title,
                artwork: ep.episode_art,
                publishedAt: pubDateStr,
                status: ep.status,
                shownotes: ep.shownotes,
                episodeNumber: ep.episode_number,
                season: ep.episode_season && ep.episode_season > 0 ? ep.episode_season : null,
                episodeType: ep.episode_type,
                duration: ep.media_duration,
                mediaUrl: ep.media_url,
            },
            downloads: {
                allTime: allTime.hits || 0,
                uniqueListeners: allTime.unique_listeners || 0,
                today: todayHits.hits || 0,
                first24h: first24h.hits || 0,
                first28d: first28d.hits || 0,
                thisMonth: monthly.this_month || 0,
            },
            trend: {
                daily: dailyTrend,
                monthly: monthlyData,
            },
        };
    }

    async getApps(showId) {
        try {
            const data = await this.get(`/insights/${showId}/apps`);
            // Response shape varies — normalise to [{ app, downloads, percentage }]
            const raw = data.apps || data.data || data || [];
            const items = Array.isArray(raw) ? raw : Object.entries(raw).map(([app, v]) => ({
                app,
                downloads: typeof v === 'object' ? (v.total || v.hits || 0) : v,
            }));
            const total = items.reduce((s, i) => s + (i.downloads || 0), 0);
            return items
                .map(i => ({
                    app:        i.app || i.name || i.label || 'Unknown',
                    downloads:  i.downloads || i.total || i.hits || 0,
                    percentage: total > 0 ? Math.round(((i.downloads || 0) / total) * 100) : 0,
                }))
                .filter(i => i.downloads > 0)
                .sort((a, b) => b.downloads - a.downloads)
                .slice(0, 15);
        } catch {
            return [];
        }
    }

    async getAudience(showId) {
        try {
            // Captivate exposes geography data via the apps endpoint in some API versions
            // and via a dedicated geography endpoint in others. Try both.
            const [appsData, geoData] = await Promise.all([
                this.get(`/insights/${showId}/apps`).catch(() => ({})),
                this.get(`/insights/${showId}/geography`).catch(() => ({})),
            ]);

            // Geography: try dedicated endpoint first, then fall back to apps data geo fields
            let geography = [];
            if (geoData.geography || geoData.countries || geoData.data) {
                const raw = geoData.geography || geoData.countries || geoData.data || [];
                geography = (Array.isArray(raw) ? raw : Object.entries(raw).map(([k, v]) => ({ country: k, downloads: typeof v === 'object' ? (v.total || v.hits || 0) : v })))
                    .map(g => ({
                        country:    g.country || g.name || g.label || 'Unknown',
                        downloads:  g.downloads || g.total || g.hits || 0,
                        percentage: g.percentage || 0,
                    }))
                    .filter(g => g.downloads > 0)
                    .sort((a, b) => b.downloads - a.downloads)
                    .slice(0, 50);
                // Compute percentages if missing
                const total = geography.reduce((s, g) => s + g.downloads, 0);
                if (total > 0) geography = geography.map(g => ({ ...g, percentage: g.percentage || Math.round((g.downloads / total) * 100) }));
            }

            // Technology: derive from apps data
            const rawApps = appsData.apps || appsData.data || appsData || [];
            const appItems = Array.isArray(rawApps) ? rawApps : Object.entries(rawApps).map(([app, v]) => ({
                app, downloads: typeof v === 'object' ? (v.total || v.hits || 0) : v,
            }));
            const appTotal = appItems.reduce((s, i) => s + (i.downloads || 0), 0);
            const technology = appItems
                .map(i => ({
                    app:        i.app || i.name || 'Unknown',
                    downloads:  i.downloads || i.total || i.hits || 0,
                    percentage: appTotal > 0 ? Math.round(((i.downloads || 0) / appTotal) * 100) : 0,
                }))
                .filter(i => i.downloads > 0)
                .sort((a, b) => b.downloads - a.downloads)
                .slice(0, 20);

            return { geography, technology };
        } catch (err) {
            console.error('Captivate getAudience error:', err.message);
            return { geography: [], technology: [] };
        }
    }

    // ─────────────────────────────────────────
    // NORMALIZERS
    // ─────────────────────────────────────────

    _normalizeShow(s) {
        if (!s) return {};
        return {
            id: s.id,
            title: s.title,
            description: s.description || s.summary,
            artwork: s.artwork || s.artwork_url,
            author: s.author,
            language: s.language,
            copyright: s.copyright,
            link: s.link,
            type: s.type,
            explicit: s.explicit,
            status: s.status,
            created: s.created,
            lastPublished: s.published_date || s.last_episode_published,
            episodeCount: s.episode_count || s.episodes_count || 0,
            subscriberCount: s.subscribers_count || 0,
            appleSubmissionId: s.apple_submission_id,
            feedLink: s.feed_link,
            podcastGuid: s.podcast_guid,
            role: s.role,
            importedFrom: s.imported_rss_feed,
            timeZone: s.time_zone
        };
    }

    _normalizeEpisode(ep) {
        if (!ep) return {};
        return {
            id: ep.id || ep.episodes_id,
            showId: ep.shows_id,
            mediaId: ep.media_id,
            title: ep.title,
            publishedAt: ep.published_date ? ep.published_date.replace(/\//g, '-') : null,
            status: ep.status,
            episodeType: ep.episode_type || 'full',
            episodeNumber: ep.episode_number,
            season: ep.episode_season && ep.episode_season > 0 ? ep.episode_season : null,
            artwork: ep.episode_art,
            shownotes: ep.shownotes,
            summary: ep.summary,
            explicit: ep.explicit,
            slug: ep.slug,
            mediaUrl: ep.media_url,
            youtubeVideoId: ep.youtube_video_id,
            youtubeVideoTitle: ep.youtube_video_title,
            transcriptionText: ep.transcription_text,
            duration: ep.duration,
            plays: ep.plays || ep.total_imported_legacy_analytics || 0,
            uniqueListeners: ep.unique_listeners || 0,
            captivateEpisodeType: ep.captivate_episode_type,
            itinesTitle: ep.itunes_title,
            link: ep.link,
            isActive: ep.is_active === 1,
            createdAt: ep.created_at,
            updatedAt: ep.updated_at
        };
    }
}

module.exports = new CaptivateService();
