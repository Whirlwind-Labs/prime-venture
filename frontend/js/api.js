/**
 * API Client for Social Media Analytics Dashboard
 */

// In prod, frontend and API share a host (/api is proxied by nginx).
// In local dev (npx serve on :3000), point directly at the backend on :3001.
const API_BASE_URL = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? `http://${location.hostname}:3001/api`
    : '/api';

class ApiClient {
    constructor() {
        this.baseUrl = API_BASE_URL;
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;

        try {
            const response = await fetch(url, {
                headers: {
                    'Content-Type': 'application/json',
                    ...options.headers
                },
                ...options
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error(`API Error (${endpoint}):`, error);
            throw error;
        }
    }

    // ========================================
    // Overview
    // ========================================

    async getOverview() {
        return this.request('/overview');
    }

    // ========================================
    // Instagram
    // ========================================

    async getInstagramOverview() {
        return this.request('/instagram/overview');
    }

    async getInstagramInsights(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/instagram/insights?${params}`);
    }

    async getInstagramDemographics(timeframe = 'this_month') {
        return this.request(`/instagram/demographics?timeframe=${timeframe}`);
    }

    async getInstagramMedia(limit = 25) {
        return this.request(`/instagram/media?limit=${limit}`);
    }

    async getInstagramStories() {
        return this.request('/instagram/stories');
    }

    async getInstagramReels() {
        return this.request('/instagram/reels');
    }

    // ========================================
    // Facebook
    // ========================================

    async getFacebookOverview() {
        return this.request('/facebook/overview');
    }

    async getFacebookInsights(startDate, endDate, period = 'day') {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        params.append('period', period);
        return this.request(`/facebook/insights?${params}`);
    }

    async getFacebookDemographics() {
        return this.request('/facebook/demographics');
    }

    async getFacebookPosts(limit = 25) {
        return this.request(`/facebook/posts?limit=${limit}`);
    }

    async getFacebookVideos(limit = 25) {
        return this.request(`/facebook/videos?limit=${limit}`);
    }

    async getFacebookReactions(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/facebook/reactions?${params}`);
    }

    // ========================================
    // LinkedIn
    // ========================================

    async getLinkedInOverview() {
        return this.request('/linkedin/overview');
    }

    async getLinkedInPageStats(startDate, endDate, granularity = 'DAY') {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        params.append('granularity', granularity);
        return this.request(`/linkedin/page-stats?${params}`);
    }

    async getLinkedInFollowers() {
        return this.request('/linkedin/followers');
    }

    async getLinkedInDemographics() {
        return this.request('/linkedin/followers/demographics');
    }

    async getLinkedInShares(limit = 25) {
        return this.request(`/linkedin/shares?limit=${limit}`);
    }

    async getLinkedInPageViews(dimension) {
        return this.request(`/linkedin/page-views/${dimension}`);
    }

    // ========================================
    // YouTube
    // ========================================

    async getYouTubeOverview() {
        return this.request('/youtube/overview');
    }

    async getYouTubeAnalytics(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/youtube/analytics?${params}`);
    }

    async getYouTubeVideos(limit = 200) {
        return this.request(`/youtube/videos?limit=${limit}`);
    }

    async getYouTubeVideoAnalytics(videoId, startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/youtube/videos/${videoId}/analytics?${params}`);
    }

    async getYouTubeRetention(videoId) {
        return this.request(`/youtube/videos/${videoId}/retention`);
    }

    async getYouTubeTrafficSources(startDate, endDate, videoId) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (videoId) params.append('videoId', videoId);
        return this.request(`/youtube/traffic-sources?${params}`);
    }

    async getYouTubeDevices(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/youtube/devices?${params}`);
    }

    async getYouTubeDemographics(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/youtube/demographics?${params}`);
    }

    async getYouTubeGeography(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/youtube/geography?${params}`);
    }

    async getYouTubeSubscriberSources(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/youtube/subscriber-sources?${params}`);
    }

    async getYouTubeTimeSeries(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/youtube/timeseries?${params}`);
    }

    async getYouTubeCardsRevenue(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/youtube/cards-revenue?${params}`);
    }

    // ========================================
    // Twitter / X
    // ========================================

    async getTwitterAccount() {
        return this.request('/twitter/account');
    }

    async getTwitterTweets(limit = 25) {
        return this.request(`/twitter/tweets?limit=${limit}`);
    }

    async getTwitterAnalytics(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/twitter/analytics?${params}`);
    }

    async getTwitterInsights() {
        return this.request('/twitter/insights');
    }

    // ========================================
    // Comparison
    // ========================================

    async compareMetrics(platform, postId1, postId2, dateRange1, dateRange2) {
        return this.request('/compare', {
            method: 'POST',
            body: JSON.stringify({
                platform,
                postId1,
                postId2,
                dateRange1,
                dateRange2
            })
        });
    }

    // ========================================
    // Captivate FM (Podcast)
    // ========================================

    async getCaptivateOverview() {
        return this.request('/captivate/overview');
    }

    async getCaptivateShows() {
        return this.request('/captivate/shows');
    }

    async getCaptivateShow(showId) {
        return this.request(`/captivate/shows/${showId}`);
    }

    async getCaptivateEpisodes(showId, limit = 200) {
        return this.request(`/captivate/shows/${showId}/episodes?limit=${limit}`);
    }

    async getCaptivateEpisode(episodeId) {
        return this.request(`/captivate/episodes/${episodeId}`);
    }

    async getCaptivateEpisodeAnalytics(episodeId) {
        return this.request(`/captivate/episodes/${episodeId}/analytics`);
    }

    async getCaptivateAnalytics(period = 'last28', gte = null, lte = null) {
        let url = `/captivate/analytics?period=${period}`;
        if (gte) url += `&gte=${gte}`;
        if (lte) url += `&lte=${lte}`;
        return this.request(url);
    }

    async getCaptivateShowStats(showId, startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return this.request(`/captivate/shows/${showId}/stats?${params}`);
    }

    async getCaptivateSubscribers(showId) {
        return this.request(`/captivate/shows/${showId}/subscribers`);
    }

    async getCaptivateApps(showId) {
        return this.request(`/captivate/shows/${showId}/apps`);
    }

    async getCaptivateAudience(showId) {
        return this.request(`/captivate/shows/${showId}/audience`);
    }

    async getCaptivateGeography(showId) {
        return this.request(`/captivate/shows/${showId}/geography`);
    }

    async getCaptivateEpisodeStats(episodeId) {
        return this.request(`/captivate/episodes/${episodeId}/stats`);
    }

    async getCaptivateUser() {
        return this.request('/captivate/user');
    }

    // ========================================
    // AI (Gemini)
    // ========================================

    async getAIInsight(payload) {
        return this.request('/ai/insight', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
    }

    // ========================================
    // Health Check
    // ========================================

    async healthCheck() {
        return fetch(`${this.baseUrl.replace('/api', '')}/health`)
            .then(res => res.json())
            .catch(() => ({ status: 'error', message: 'Server not reachable' }));
    }
}

// Export singleton instance
const api = new ApiClient();
