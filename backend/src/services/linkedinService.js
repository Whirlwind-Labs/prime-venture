const axios = require('axios');
const config = require('../config/env');

// In-memory token cache. Starts from env, gets replaced on refresh.
let _accessToken = config.LINKEDIN_ACCESS_TOKEN;
let _refreshing = null;

function _baseHeaders() {
    return {
        'Authorization': `Bearer ${_accessToken}`,
        'X-Restli-Protocol-Version': '2.0.0',
        'LinkedIn-Version': '202401',
        'Content-Type': 'application/json'
    };
}

async function _refreshAccessToken() {
    if (_refreshing) return _refreshing;
    if (!config.LINKEDIN_CLIENT_ID || !config.LINKEDIN_CLIENT_SECRET || !config.LINKEDIN_REFRESH_TOKEN) {
        throw new Error('LinkedIn refresh requires LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET, and LINKEDIN_REFRESH_TOKEN in .env');
    }
    _refreshing = (async () => {
        try {
            const params = new URLSearchParams({
                grant_type:    'refresh_token',
                refresh_token: config.LINKEDIN_REFRESH_TOKEN,
                client_id:     config.LINKEDIN_CLIENT_ID,
                client_secret: config.LINKEDIN_CLIENT_SECRET
            });
            const r = await axios.post('https://www.linkedin.com/oauth/v2/accessToken', params.toString(), {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 15000
            });
            const newToken = r.data?.access_token;
            if (!newToken) throw new Error('LinkedIn refresh: no access_token in response');
            _accessToken = newToken;
            console.log('[LinkedIn] Access token refreshed; expires_in', r.data.expires_in);
            return newToken;
        } finally {
            _refreshing = null;
        }
    })();
    return _refreshing;
}

// Wrapper that auto-refreshes on 401 and retries once
async function liGet(path, opts = {}) {
    const url  = path.startsWith('http') ? path : 'https://api.linkedin.com/v2' + path;
    try {
        return await axios.get(url, { headers: _baseHeaders(), ...opts });
    } catch (err) {
        if (err.response?.status === 401) {
            try {
                await _refreshAccessToken();
                return await axios.get(url, { headers: _baseHeaders(), ...opts });
            } catch (refreshErr) {
                // Surface a useful message to callers
                const msg = refreshErr.response?.data?.error_description || refreshErr.message;
                const e = new Error(`LinkedIn token expired and refresh failed: ${msg}`);
                e.response = refreshErr.response;
                throw e;
            }
        }
        throw err;
    }
}

// Backwards-compatibility: callers in this file used `api.get(path, opts)` — keep the same shape.
const api = { get: liGet };

class LinkedInService {
    // Get organization overview
    async getOrganizationOverview() {
        if (!config.LINKEDIN_ACCESS_TOKEN || !config.LINKEDIN_ORGANIZATION_ID) {
            throw new Error('LinkedIn configuration missing. Please check .env file.');
        }

        try {
            const orgUrn = `urn:li:organization:${config.LINKEDIN_ORGANIZATION_ID}`;

            // Get organization info
            // Note: v2/organizations/{id} is the correct endpoint
            const orgRes = await api.get(`/organizations/${config.LINKEDIN_ORGANIZATION_ID}`, {
                params: {
                    projection: '(id,vanityName,localizedName,logoV2(original~:playableStreams))'
                }
            });

            // Get follower count (network sizes)
            const followersRes = await api.get(`/networkSizes/${orgUrn}?edgeType=CompanyFollowedByMember`);
            const followers = followersRes.data.firstDegreeSize || 0;

            const org = orgRes.data;
            const logo = org.logoV2?.['original~']?.elements?.[0]?.identifiers?.[0]?.identifier;

            return {
                platform: 'linkedin',
                organization: {
                    ...org,
                    logoV2: logo, // Normalize for frontend
                    vanityName: org.vanityName || 'Company'
                },
                followers: followers,
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.error('LinkedIn API Error:', error.response?.data || error.message);
            throw new Error(`LinkedIn API failed: ${error.response?.data?.message || error.message}`);
        }
    }

    // Get page statistics
    async getPageStatistics({ startDate, endDate, granularity = 'DAY' }) {
        if (!config.LINKEDIN_ACCESS_TOKEN) throw new Error('LinkedIn token missing');

        try {
            const orgUrn = `urn:li:organization:${config.LINKEDIN_ORGANIZATION_ID}`;

            let url = `/organizationPageStatistics?q=organization&organization=${encodeURIComponent(orgUrn)}`;

            if (startDate && endDate) {
                const start = new Date(startDate).getTime();
                const end = new Date(endDate).getTime();
                url += `&timeIntervals=(timeRange:(start:${start},end:${end}),timeGranularityType:${granularity})`;
            }

            const response = await api.get(url);

            return {
                dateRange: { startDate, endDate },
                granularity,
                statistics: this.formatPageStatistics(response.data.elements),
                raw: response.data
            };
        } catch (error) {
            console.error('LinkedIn Page Stats Error:', error.response?.data || error.message);
            throw error;
        }
    }

    // Get follower statistics
    async getFollowerStatistics() {
        if (!config.LINKEDIN_ACCESS_TOKEN) throw new Error('LinkedIn token missing');

        try {
            const orgUrn = `urn:li:organization:${config.LINKEDIN_ORGANIZATION_ID}`;

            const response = await api.get(`/organizationalEntityFollowerStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(orgUrn)}`);

            return {
                followers: this.formatFollowerStatistics(response.data.elements),
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.error('LinkedIn Follower Stats Error:', error.response?.data || error.message);
            throw error;
        }
    }

    // Get follower demographics (7 facets)
    async getFollowerDemographics() {
        if (!config.LINKEDIN_ACCESS_TOKEN) throw new Error('LinkedIn token missing');

        try {
            const orgUrn = `urn:li:organization:${config.LINKEDIN_ORGANIZATION_ID}`;

            const response = await api.get(`/organizationalEntityFollowerStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(orgUrn)}`);

            const data = response.data.elements?.[0] || {};

            return {
                byFunction: this.formatDemographicFacet(data.followerCountsByFunction, 'function'),
                bySeniority: this.formatDemographicFacet(data.followerCountsBySeniority, 'seniority'),
                byIndustry: this.formatDemographicFacet(data.followerCountsByIndustry, 'industry'),
                byCountry: this.formatDemographicFacet(data.followerCountsByGeoCountry, 'geo'),
                byRegion: this.formatDemographicFacet(data.followerCountsByGeo, 'geo'),
                byCompanySize: this.formatDemographicFacet(data.followerCountsByStaffCountRange, 'staffCountRange'),
                byAssociationType: this.formatDemographicFacet(data.followerCountsByAssociationType, 'associationType'),
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.error('LinkedIn Demographics Error:', error.response?.data || error.message);
            // Don't throw here, just return empty so dashboard sections can gracefully hide
            return {
                byFunction: [], bySeniority: [], byIndustry: [], byCountry: [], byRegion: [], byCompanySize: []
            };
        }
    }

    // Get share/post statistics
    async getShareStatistics(limit = 25) {
        if (!config.LINKEDIN_ACCESS_TOKEN) throw new Error('LinkedIn token missing');

        try {
            const orgUrn = `urn:li:organization:${config.LINKEDIN_ORGANIZATION_ID}`;

            // Get organization shares
            const sharesRes = await api.get(`/ugcPosts?q=authors&authors=List(${encodeURIComponent(orgUrn)})&sortBy=CREATED&count=${limit}`);

            // Get insights for each share
            const sharesWithInsights = await Promise.all(
                (sharesRes.data.elements || []).map(async (share) => {
                    try {
                        // ugcPost id looks like urn:li:ugcPost:123. socialActions needs urn:li:share or ugcPost
                        // Logic varies by API version, sometimes simple iteration is enough.
                        // We will try fetching social actions for the URN.
                        const insights = await this.getShareInsights(share.id);
                        return {
                            ...share,
                            // Normalize text access
                            text: share.specificContent?.['com.linkedin.ugc.ShareContent']?.shareCommentary?.text,
                            insights
                        };
                    } catch (e) {
                        return { ...share, insights: null };
                    }
                })
            );

            return {
                shares: sharesWithInsights,
                count: sharesWithInsights.length
            };
        } catch (error) {
            console.error('LinkedIn Shares Error:', error.response?.data || error.message);
            throw error;
        }
    }

    // Get single share insights
    async getShareInsights(shareId) {
        if (!config.LINKEDIN_ACCESS_TOKEN) throw new Error('LinkedIn token missing');

        try {
            const response = await api.get(`/socialActions/${encodeURIComponent(shareId)}`);

            return {
                impressions: 0, // Not available in socialActions endpoint, requires organizationalEntityShareStatistics
                uniqueImpressions: 0,
                clicks: 0,
                likes: response.data.likesSummary?.totalLikes || 0,
                comments: response.data.commentsSummary?.totalComments || 0,
                shares: 0, // Requires advanced metrics
                engagement: 0
            };
        } catch (error) {
            // calculated metrics not always available for all post types
            return { likes: 0, comments: 0 };
        }
    }

    // Get page views by dimension
    async getPageViewsByDimension(dimension) {
        try {
            const stats = await this.getPageStatistics({});
            const data = stats.statistics || stats;

            const dimensionMap = {
                geo: 'byRegion',
                geoCountry: 'byCountry',
                function: 'byFunction',
                industry: 'byIndustry',
                seniority: 'bySeniority',
                staffCountRange: 'byCompanySize'
            };

            // This is slightly different than above structure, aligning with previous logic
            return data[dimensionMap[dimension]] || [];
        } catch (error) {
            console.error('LinkedIn Page Views Error:', error.response?.data || error.message);
            throw error;
        }
    }

    // Compare metrics
    async compareMetrics({ postId1, postId2, dateRange1, dateRange2 }) {
        const data1 = postId1 ? await this.getShareInsights(postId1) : null;
        const data2 = postId2 ? await this.getShareInsights(postId2) : null;

        return {
            comparison: {
                post1: { id: postId1, metrics: data1 },
                post2: { id: postId2, metrics: data2 },
                dateRange1,
                dateRange2
            },
            differences: this.calculateDifferences(data1, data2)
        };
    }

    // Helper: Format page statistics
    formatPageStatistics(elements) {
        if (!elements || !elements.length) return {};

        const data = elements[0];
        return {
            total: data.totalPageStatistics?.views || {},
            byGeo: data.pageStatisticsByGeo || [],
            byCountry: data.pageStatisticsByGeoCountry || [],
            byFunction: data.pageStatisticsByFunction || [],
            byIndustry: data.pageStatisticsByIndustryV2 || [],
            bySeniority: data.pageStatisticsBySeniority || [],
            byCompanySize: data.pageStatisticsByStaffCountRange || []
        };
    }

    // Helper: Format follower statistics
    formatFollowerStatistics(elements) {
        if (!elements || !elements.length) return {};
        return elements[0];
    }

    // Helper: Format demographic facet
    formatDemographicFacet(data, keyField) {
        if (!Array.isArray(data)) return [];

        return data.map(item => ({
            [keyField]: item[keyField],
            organicFollowers: item.followerCounts?.organicFollowerCount || 0,
            paidFollowers: item.followerCounts?.paidFollowerCount || 0,
            total: (item.followerCounts?.organicFollowerCount || 0) + (item.followerCounts?.paidFollowerCount || 0)
        }));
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

module.exports = new LinkedInService();
