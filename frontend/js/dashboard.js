/**
 * Main Dashboard Logic
 */

// State management
const state = {
    currentSection: 'overview',
    dateRange: {
        start: null,
        end: null
    },
    compareMode: false,
    loading: false,
    selectedPost: null,
    posts: {
        instagram: [],
        facebook: [],
        linkedin: [],
        youtube: [],
        twitter: [],
        captivate: []
    },
    data: {
        instagram: null,
        facebook: null,
        linkedin: null,
        youtube: null,
        twitter: null,
        captivate: null
    },
    previous: {
        instagram: null,
        facebook: null,
        linkedin: null,
        youtube: null,
        twitter: null,
    }
};

// DOM Elements
const elements = {
    navItems: document.querySelectorAll('.nav-item'),
    sections: document.querySelectorAll('.section'),
    pageTitle: document.getElementById('pageTitle'),
    refreshBtn: document.getElementById('refreshBtn'),
    exportPdfBtn: document.getElementById('exportPdfBtn'),
    dateRangeInput: document.getElementById('dateRange'),
    compareDatesBtn: document.getElementById('compareDatesBtn'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    toastContainer: document.getElementById('toastContainer')
};

// ========================================
// Initialization
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    initializeDatePicker();
    initializeNavigation();
    initializeEventListeners();
    initPlatformDatePickers();
    loadDashboardData();
});

function initializeDatePicker() {
    if (typeof flatpickr !== 'undefined' && elements.dateRangeInput) {
        flatpickr(elements.dateRangeInput, {
            mode: 'range',
            dateFormat: 'Y-m-d',
            maxDate: 'today',
            defaultDate: [
                new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                new Date()
            ],
            onChange: (selectedDates) => {
                if (selectedDates.length === 2) {
                    state.dateRange.start = selectedDates[0].toISOString().split('T')[0];
                    state.dateRange.end = selectedDates[1].toISOString().split('T')[0];
                }
            }
        });
    }
}

// ── Platform Date Pickers ─────────────────────────────────────────────────────

const platformPeriodState = {
    instagram: { period: 'last28', startDate: null, endDate: null },
    facebook:  { period: 'last28', startDate: null, endDate: null },
    linkedin:  { period: 'last28', startDate: null, endDate: null },
    youtube:   { period: 'last28', startDate: null, endDate: null },
};

// Period label map
const PERIOD_LABELS = {
    today:     'Today',
    yesterday: 'Yesterday',
    last7:     'Last 7 Days',
    last28:    'Last 28 Days',
    last60:    'Last 60 Days',
    last90:    'Last 90 Days',
    allTime:   'All-time',
    custom:    'Custom Range',
};

function _periodToDates(period) {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const fmt = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
    const today = fmt(now);
    switch (period) {
        case 'today':     return { startDate: today, endDate: today };
        case 'yesterday': {
            const y = new Date(now); y.setDate(y.getDate()-1);
            const ys = fmt(y);
            return { startDate: ys, endDate: ys };
        }
        case 'last7':  { const s = new Date(now); s.setDate(s.getDate()-7);  return { startDate: fmt(s), endDate: today }; }
        case 'last28': { const s = new Date(now); s.setDate(s.getDate()-28); return { startDate: fmt(s), endDate: today }; }
        case 'last60': { const s = new Date(now); s.setDate(s.getDate()-60); return { startDate: fmt(s), endDate: today }; }
        case 'last90': { const s = new Date(now); s.setDate(s.getDate()-90); return { startDate: fmt(s), endDate: today }; }
        case 'allTime': return { startDate: '2020-01-01', endDate: today };
        default: return { startDate: null, endDate: null };
    }
}

function initPlatformDatePickers() {
    const platforms = [
        { id: 'instagram', sectionId: 'instagramSection',  onApply: refreshInstagramData },
        { id: 'facebook',  sectionId: 'facebookSection',   onApply: refreshFacebookData },
        { id: 'linkedin',  sectionId: 'linkedinSection',   onApply: refreshLinkedInData },
        { id: 'youtube',   sectionId: 'youtubeSection',    onApply: refreshYouTubeData },
    ];

    platforms.forEach(({ id, sectionId, onApply }) => {
        const header = document.querySelector(`#${sectionId} .section-header`);
        if (!header) return;

        const lastMonthName = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)
            .toLocaleString('default', { month: 'long' });

        const pickerId = `${id}PeriodPicker`;
        const wrapper = document.createElement('div');
        wrapper.style.cssText = 'position:relative;display:inline-block;margin-left:auto;';
        wrapper.innerHTML = `
            <button id="${pickerId}Btn" onclick="togglePlatformPicker('${id}')"
                style="display:flex;align-items:center;gap:7px;padding:8px 14px;background:#fff;border:1.5px solid #e2e8f0;border-radius:10px;font-size:13px;font-weight:600;color:#374151;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,0.06);">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                <span id="${pickerId}Label">Last 28 Days</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </button>
            <div id="${pickerId}Dropdown" style="display:none;position:absolute;top:calc(100% + 6px);right:0;background:#fff;border:1px solid #e2e8f0;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,0.12);z-index:200;min-width:190px;overflow:hidden;">
                <div id="${pickerId}CustomRow" style="display:none;padding:10px 14px;border-bottom:1px solid #f1f5f9;background:#fafafa;">
                    <div style="font-size:11px;font-weight:600;color:#64748b;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.5px;">Custom Range</div>
                    <div style="display:flex;flex-direction:column;gap:6px;">
                        <input type="date" id="${pickerId}From" style="padding:5px 8px;border:1px solid #e2e8f0;border-radius:6px;font-size:12px;">
                        <input type="date" id="${pickerId}To"   style="padding:5px 8px;border:1px solid #e2e8f0;border-radius:6px;font-size:12px;">
                    </div>
                    <button onclick="applyPlatformCustom('${id}')" style="margin-top:8px;width:100%;padding:6px;background:#8B5CF6;color:#fff;border:none;border-radius:7px;font-size:12px;font-weight:600;cursor:pointer;">Apply</button>
                </div>
                <div class="cap-period-opt" data-period="today"     onclick="selectPlatformPeriod('${id}',this)">Today</div>
                <div class="cap-period-opt" data-period="yesterday" onclick="selectPlatformPeriod('${id}',this)">Yesterday</div>
                <div class="cap-period-opt" data-period="last7"     onclick="selectPlatformPeriod('${id}',this)">Last 7 Days</div>
                <div class="cap-period-opt active" data-period="last28" onclick="selectPlatformPeriod('${id}',this)">Last 28 Days</div>
                <div class="cap-period-opt" data-period="last60"    onclick="selectPlatformPeriod('${id}',this)">Last 60 Days</div>
                <div class="cap-period-opt" data-period="last90"    onclick="selectPlatformPeriod('${id}',this)">Last 90 Days</div>
                <div style="border-top:1px solid #f1f5f9;"></div>
                <div class="cap-period-opt" data-period="allTime"   onclick="selectPlatformPeriod('${id}',this)">All-time</div>
                <div class="cap-period-opt" data-period="custom"    onclick="selectPlatformPeriod('${id}',this)">Custom</div>
            </div>
            <span id="${pickerId}Loading" style="display:none;margin-left:10px;font-size:12px;color:#8B5CF6;font-weight:600;">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation:cap-spin 1s linear infinite;vertical-align:middle;"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
                Loading…
            </span>
        `;
        header.style.display = 'flex';
        header.style.alignItems = 'center';
        header.style.flexWrap = 'wrap';
        header.style.gap = '12px';
        header.appendChild(wrapper);
    });
}

function togglePlatformPicker(platform) {
    const id = `${platform}PeriodPickerDropdown`;
    const dd = document.getElementById(id);
    if (!dd) return;
    const isOpen = dd.style.display === 'block';
    dd.style.display = isOpen ? 'none' : 'block';
    if (!isOpen) {
        setTimeout(() => {
            document.addEventListener('click', function _close(e) {
                if (!dd.contains(e.target) && !document.getElementById(`${platform}PeriodPickerBtn`)?.contains(e.target)) {
                    dd.style.display = 'none';
                    document.removeEventListener('click', _close);
                }
            });
        }, 0);
    }
}

function selectPlatformPeriod(platform, el) {
    const period = el.dataset.period;
    const pickerId = `${platform}PeriodPicker`;
    const customRow = document.getElementById(`${pickerId}CustomRow`);
    if (customRow) customRow.style.display = period === 'custom' ? 'block' : 'none';
    if (period === 'custom') return;

    // Update active state
    el.closest('[id$="Dropdown"]')?.querySelectorAll('.cap-period-opt').forEach(o => o.classList.remove('active'));
    el.classList.add('active');

    // Update label
    const labelEl = document.getElementById(`${pickerId}Label`);
    if (labelEl) labelEl.textContent = PERIOD_LABELS[period] || el.textContent;

    // Close dropdown
    document.getElementById(`${pickerId}Dropdown`).style.display = 'none';

    // Apply dates
    const dates = _periodToDates(period);
    platformPeriodState[platform] = { period, ...dates };
    _refreshPlatformData(platform, dates.startDate, dates.endDate);
}

function applyPlatformCustom(platform) {
    const pickerId = `${platform}PeriodPicker`;
    const from = document.getElementById(`${pickerId}From`)?.value;
    const to   = document.getElementById(`${pickerId}To`)?.value;
    if (!from || !to) { alert('Please select both dates.'); return; }
    if (from > to) { alert('Start date must be before end date.'); return; }

    document.getElementById(`${pickerId}Dropdown`).style.display = 'none';
    const labelEl = document.getElementById(`${pickerId}Label`);
    if (labelEl) labelEl.textContent = `${from} – ${to}`;

    platformPeriodState[platform] = { period: 'custom', startDate: from, endDate: to };
    _refreshPlatformData(platform, from, to);
}

async function _refreshPlatformData(platform, startDate, endDate) {
    const loadEl = document.getElementById(`${platform}PeriodPickerLoading`);
    if (loadEl) loadEl.style.display = 'inline';

    try {
        switch (platform) {
            case 'instagram': await refreshInstagramData(startDate, endDate); break;
            case 'facebook':  await refreshFacebookData(startDate, endDate);  break;
            case 'linkedin':  await refreshLinkedInData(startDate, endDate);  break;
            case 'youtube':   await refreshYouTubeData(startDate, endDate);   break;
        }
    } catch (e) {
        console.error(`Failed to refresh ${platform}:`, e);
        showToast(`Failed to update ${platform} data`, 'error');
    } finally {
        if (loadEl) loadEl.style.display = 'none';
    }
}

async function refreshInstagramData(startDate, endDate) {
    const [insights, media, reels, stories] = await Promise.all([
        api.getInstagramInsights(startDate, endDate).catch(() => null),
        api.getInstagramMedia(25).catch(() => null),
        api.getInstagramReels ? api.getInstagramReels().catch(() => null) : Promise.resolve(null),
        api.getInstagramStories ? api.getInstagramStories().catch(() => null) : Promise.resolve(null),
    ]);
    // insights from /insights endpoint is the flat object { reach, impressions, ... }
    const mergedInsights = insights && !insights.error ? insights : state.data.instagram?.insights;
    const merged = { ...(state.data.instagram || {}), insights: mergedInsights };
    updateInstagramSection(merged, null, media, reels, stories);
}

async function refreshFacebookData(startDate, endDate) {
    const [insights, posts, reactions, videos] = await Promise.all([
        api.getFacebookInsights(startDate, endDate).catch(() => null),
        api.getFacebookPosts(25).catch(() => null),
        api.getFacebookReactions(startDate, endDate).catch(() => null),
        api.getFacebookVideos ? api.getFacebookVideos(25).catch(() => null) : Promise.resolve(null),
    ]);
    const mergedInsights = insights && !insights.error ? insights : state.data.facebook?.insights;
    const merged = { ...(state.data.facebook || {}), insights: mergedInsights };
    updateFacebookSection(merged, reactions, posts, videos);
}

async function refreshLinkedInData(startDate, endDate) {
    const [pageStats, demographics, posts] = await Promise.all([
        api.getLinkedInPageStats(startDate, endDate).catch(() => null),
        api.getLinkedInDemographics().catch(() => null),
        api.getLinkedInShares(25).catch(() => null),
    ]);
    const merged = { ...(state.data.linkedin || {}), ...(pageStats || {}) };
    updateLinkedInSection(merged, demographics, posts);
}

// Session-level cache for YouTube API responses keyed by date range
const _ytCache = {};

async function refreshYouTubeData(startDate, endDate) {
    // Compute previous period date range (same length, immediately before current)
    const now = new Date();
    const curEnd   = endDate   ? new Date(endDate)   : now;
    const curStart = startDate ? new Date(startDate) : new Date(now - 28 * 86400000);
    const rangeMs  = curEnd - curStart;
    const prevEnd   = new Date(curStart - 86400000);
    const prevStart = new Date(prevEnd  - rangeMs);
    const fmt = d => d.toISOString().split('T')[0];

    const cacheKey = `${startDate || 'default'}_${endDate || 'default'}`;

    // Return cached data if same date range already fetched this session
    if (_ytCache[cacheKey]) {
        const c = _ytCache[cacheKey];
        updateYouTubeSection(c.merged, c.trafficSources, c.devices, c.videos, c.demographics, c.prevAnalytics, c.subscriberSources, c.cardsRevenue);
        return;
    }

    const [analytics, trafficSources, devices, videos, demographics, geography, timeSeries, prevAnalytics, subscriberSources, cardsRevenue] = await Promise.all([
        api.getYouTubeAnalytics(startDate, endDate).catch(() => null),
        api.getYouTubeTrafficSources(startDate, endDate).catch(() => null),
        api.getYouTubeDevices(startDate, endDate).catch(() => null),
        api.getYouTubeVideos(200).catch(() => null),
        api.getYouTubeDemographics(startDate, endDate).catch(() => null),
        api.getYouTubeGeography(startDate, endDate).catch(() => null),
        api.getYouTubeTimeSeries(startDate, endDate).catch(() => null),
        api.getYouTubeAnalytics(fmt(prevStart), fmt(prevEnd)).catch(() => null),
        api.getYouTubeSubscriberSources(startDate, endDate).catch(() => null),
        api.getYouTubeCardsRevenue(startDate, endDate).catch(() => null),
    ]);
    const merged = {
        ...(state.data.youtube || {}),
        analytics:  analytics  || state.data.youtube?.analytics,
        geography:  geography  || state.data.youtube?.geography,
        timeSeries: timeSeries || state.data.youtube?.timeSeries,
    };

    // Cache this result for the session
    _ytCache[cacheKey] = { merged, trafficSources, devices, videos, demographics, prevAnalytics, subscriberSources, cardsRevenue };

    updateYouTubeSection(merged, trafficSources, devices, videos, demographics, prevAnalytics, subscriberSources, cardsRevenue);
}

// ── End Platform Date Pickers ─────────────────────────────────────────────────

function initializeNavigation() {
    elements.navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            navigateToSection(section);
        });
    });
}

function initializeEventListeners() {
    // Refresh button — clear YouTube session cache so fresh data is fetched
    elements.refreshBtn?.addEventListener('click', () => {
        Object.keys(_ytCache).forEach(k => delete _ytCache[k]);
        loadDashboardData();
    });

    // Export PDF button
    elements.exportPdfBtn?.addEventListener('click', () => {
        exportToPDF();
    });

    // Compare section handlers
    const runCompareBtn = document.getElementById('runCompareBtn');
    runCompareBtn?.addEventListener('click', runComparison);

    const comparePlatform1 = document.getElementById('comparePlatform1');
    const comparePlatform2 = document.getElementById('comparePlatform2');

    comparePlatform1?.addEventListener('change', (e) => loadPostsForComparison(1, e.target.value));
    comparePlatform2?.addEventListener('change', (e) => loadPostsForComparison(2, e.target.value));

    // Modal handlers
    initializeModal();

    // Metric card click navigation
    document.querySelectorAll('.metric-card[data-section]').forEach(card => {
        card.addEventListener('click', () => {
            const section = card.dataset.section;
            if (section) {
                navigateToSection(section);
            }
        });
    });
}

// ========================================
// Modal System
// ========================================

function initializeModal() {
    const modal = document.getElementById('postDetailModal');
    const closeBtn = document.getElementById('closeModal');
    const backdrop = modal?.querySelector('.modal-backdrop');
    const tabBtns = modal?.querySelectorAll('.tab-btn');

    // Close modal
    closeBtn?.addEventListener('click', closeModal);
    backdrop?.addEventListener('click', closeModal);

    // Tab switching
    tabBtns?.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            switchModalTab(tab);
        });
    });

    // Export post PDF
    document.getElementById('exportPostPdf')?.addEventListener('click', exportPostToPDF);

    // Keyboard close
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
}

function openModal() {
    const modal = document.getElementById('postDetailModal');
    modal?.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    const modal = document.getElementById('postDetailModal');
    modal?.classList.remove('active');
    document.body.style.overflow = '';
    state.selectedPost = null;
}

function switchModalTab(tabId) {
    const modal = document.getElementById('postDetailModal');

    // Update tab buttons
    modal?.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    // Update tab content
    modal?.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `${tabId}Tab`);
    });

    // Render charts if switching to charts tab
    if (tabId === 'charts' && state.selectedPost) {
        renderModalCharts(state.selectedPost);
    } else if (tabId === 'demographics' && state.selectedPost) {
        renderModalDemographics(state.selectedPost);
    }
}

function openPostDetail(post, platform) {
    state.selectedPost = { ...post, platform };

    // Set modal title
    const title = post.caption || post.message || post.text || post.title || 'Post Details';
    document.getElementById('modalTitle').textContent = `${getPlatformEmoji(platform)} ${title.substring(0, 50)}...`;

    // Set timestamp
    const timestamp = post.timestamp || post.created_time || post.publishedAt;
    document.getElementById('modalTimestamp').textContent = timestamp ? `Posted: ${new Date(timestamp).toLocaleString()}` : '';

    // Populate metrics tab
    populateModalMetrics(post, platform);

    // Populate engagement tab
    populateEngagementTab(post, platform);

    // Reset to first tab
    switchModalTab('metrics');

    // Open modal
    openModal();
}

function getPlatformEmoji(platform) {
    const emojis = { instagram: '📸', facebook: '📘', linkedin: '💼', youtube: '🎬' };
    return emojis[platform] || '📊';
}

function populateModalMetrics(post, platform) {
    const container = document.getElementById('modalMetrics');
    if (!container) return;

    let metrics = [];

    switch (platform) {
        case 'instagram':
            metrics = [
                { label: 'Likes', value: post.like_count || post.likes || 0 },
                { label: 'Comments', value: post.comments_count || post.comments || 0 },
                { label: 'Saves', value: post.insights?.saved || post.saves || 0 },
                { label: 'Shares', value: post.shares || 0 },
                { label: 'Reach', value: post.insights?.reach || post.reach || 0 },
                { label: 'Impressions', value: post.insights?.impressions || post.impressions || 0 },
                { label: 'Profile Visits', value: post.insights?.profile_visits || 0 },
                { label: 'Follows', value: post.insights?.follows || 0 },
                { label: 'Views', value: post.views || post.video_views || 0 },
                { label: 'Plays', value: post.plays || 0 },
                { label: 'Total Interactions', value: post.insights?.total_interactions || 0 },
                // Reels specific
                { label: 'Avg Watch Time', value: post.ig_reels_avg_watch_time ? formatDuration(post.ig_reels_avg_watch_time) : '-' },
                { label: 'Replays', value: post.clips_replays_count || '-' }
            ];
            break;

        case 'facebook':
            metrics = [
                { label: 'Reactions', value: post.reactions?.summary?.total_count || post.reactions || 0 },
                { label: '👍 Likes', value: post.reactions_breakdown?.like || 0 },
                { label: '❤️ Love', value: post.reactions_breakdown?.love || 0 },
                { label: '😂 Haha', value: post.reactions_breakdown?.haha || 0 },
                { label: '😮 Wow', value: post.reactions_breakdown?.wow || 0 },
                { label: '😢 Sad', value: post.reactions_breakdown?.sad || 0 },
                { label: '😠 Angry', value: post.reactions_breakdown?.angry || 0 },
                { label: 'Comments', value: post.comments?.summary?.total_count || post.comments || 0 },
                { label: 'Shares', value: post.shares?.count || post.shares || 0 },
                { label: 'Reach', value: post.reach || 0 },
                { label: 'Impressions', value: post.impressions || 0 },
                { label: 'Clicks', value: post.clicks || 0 },
                // Video specific
                { label: '3s Views', value: post.video_views_3s || '-' },
                { label: '30s Views', value: post.video_views_30s || '-' },
                { label: 'Organic Views', value: post.video_views_organic || '-' },
                { label: 'Paid Views', value: post.video_views_paid || '-' }
            ];
            break;

        case 'linkedin':
            metrics = [
                { label: 'Impressions', value: post.impressionCount || post.impressions || 0 },
                { label: 'Unique Views', value: post.uniqueImpressionsCount || 0 },
                { label: 'Clicks', value: post.clickCount || post.clicks || 0 },
                { label: 'Likes', value: post.likeCount || post.likes || 0 },
                { label: 'Comments', value: post.commentCount || post.comments || 0 },
                { label: 'Shares', value: post.shareCount || post.shares || 0 },
                { label: 'Engagement Rate', value: formatPercentage(post.engagement || 0) },
                { label: 'CTR', value: formatPercentage(post.ctr || 0) }
            ];
            break;

        case 'youtube':
            metrics = [
                { label: 'Views', value: post.statistics?.viewCount || post.views || 0 },
                { label: 'Likes', value: post.statistics?.likeCount || post.likes || 0 },
                { label: 'Dislikes', value: post.statistics?.dislikeCount || post.dislikes || '-' },
                { label: 'Comments', value: post.statistics?.commentCount || post.comments || 0 },
                { label: 'Shares', value: post.shares || 0 },
                { label: 'Watch Time (min)', value: post.estimatedMinutesWatched || 0 },
                { label: 'Avg View Duration', value: formatDuration(post.averageViewDuration || 0) },
                { label: 'Avg View %', value: formatPercentage(post.averageViewPercentage || 0) },
                { label: 'Subs Gained', value: post.subscribersGained || 0 },
                { label: 'Subs Lost', value: post.subscribersLost || 0 },
                { label: 'Card Clicks', value: post.cardClicks || '-' },
                { label: 'End Screen Clicks', value: post.endScreenClicks || '-' }
            ];
            break;
    }

    container.innerHTML = metrics
        .filter(m => m.value !== '-' && m.value !== 0 && m.value !== '0' && m.value !== '0%')
        .map(m => `
      <div class="modal-metric">
        <div class="modal-metric-value">${typeof m.value === 'number' ? formatNumber(m.value) : m.value}</div>
        <div class="modal-metric-label">${m.label}</div>
      </div>
    `).join('') || '<p>No detailed metrics available for this post.</p>';
}

function populateEngagementTab(post, platform) {
    const container = document.getElementById('engagementDetails');
    if (!container) return;

    let html = '';

    // Reactions breakdown for Facebook
    if (platform === 'facebook' && post.reactions_breakdown) {
        html += `
      <div class="engagement-section">
        <h4>Reactions Breakdown</h4>
        <div class="reactions-grid">
          <div class="reaction-item"><div class="reaction-icon">👍</div><div class="reaction-count">${formatNumber(post.reactions_breakdown.like || 0)}</div></div>
          <div class="reaction-item"><div class="reaction-icon">❤️</div><div class="reaction-count">${formatNumber(post.reactions_breakdown.love || 0)}</div></div>
          <div class="reaction-item"><div class="reaction-icon">😂</div><div class="reaction-count">${formatNumber(post.reactions_breakdown.haha || 0)}</div></div>
          <div class="reaction-item"><div class="reaction-icon">😮</div><div class="reaction-count">${formatNumber(post.reactions_breakdown.wow || 0)}</div></div>
          <div class="reaction-item"><div class="reaction-icon">😢</div><div class="reaction-count">${formatNumber(post.reactions_breakdown.sad || 0)}</div></div>
          <div class="reaction-item"><div class="reaction-icon">😠</div><div class="reaction-count">${formatNumber(post.reactions_breakdown.angry || 0)}</div></div>
        </div>
      </div>
    `;
    }

    // Story navigation for Instagram
    if (platform === 'instagram' && post.media_type === 'STORY') {
        html += `
      <div class="engagement-section">
        <h4>Story Navigation</h4>
        <div class="reactions-grid">
          <div class="reaction-item"><div class="reaction-icon">⏩</div><div class="reaction-count">${formatNumber(post.navigation?.tap_forward || 0)}</div><small>Forward</small></div>
          <div class="reaction-item"><div class="reaction-icon">⏪</div><div class="reaction-count">${formatNumber(post.navigation?.tap_back || 0)}</div><small>Back</small></div>
          <div class="reaction-item"><div class="reaction-icon">❌</div><div class="reaction-count">${formatNumber(post.navigation?.exit || 0)}</div><small>Exit</small></div>
          <div class="reaction-item"><div class="reaction-icon">➡️</div><div class="reaction-count">${formatNumber(post.navigation?.swipe_forward || 0)}</div><small>Next</small></div>
        </div>
      </div>
    `;
    }

    // Profile activity for Instagram
    if (platform === 'instagram' && post.insights?.profile_activity) {
        html += `
      <div class="engagement-section">
        <h4>Profile Activity</h4>
        <div class="reactions-grid">
          <div class="reaction-item"><div class="reaction-icon">🔗</div><div class="reaction-count">${formatNumber(post.insights.profile_activity.bio_link_clicked || 0)}</div><small>Bio Link</small></div>
          <div class="reaction-item"><div class="reaction-icon">📞</div><div class="reaction-count">${formatNumber(post.insights.profile_activity.call || 0)}</div><small>Call</small></div>
          <div class="reaction-item"><div class="reaction-icon">📧</div><div class="reaction-count">${formatNumber(post.insights.profile_activity.email || 0)}</div><small>Email</small></div>
          <div class="reaction-item"><div class="reaction-icon">📍</div><div class="reaction-count">${formatNumber(post.insights.profile_activity.direction || 0)}</div><small>Direction</small></div>
        </div>
      </div>
    `;
    }

    // Traffic sources for YouTube
    if (platform === 'youtube' && post.trafficSources) {
        html += `
      <div class="engagement-section">
        <h4>Top Traffic Sources</h4>
        <ul style="list-style: none; padding: 0;">
          ${post.trafficSources.slice(0, 5).map(t => `
            <li style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee;">
              <span>${t.source || t.trafficSource}</span>
              <strong>${formatNumber(t.views)} views</strong>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
    }

    // Video Retention Breakdown (25%, 50%, 75%, 100%) - for all video posts
    const isVideo = post.media_type === 'VIDEO' || post.media_type === 'REELS' ||
        post.type === 'video' || platform === 'youtube';

    if (isVideo) {
        const retention = post.retention || post.video_retention || {
            at_25: post.retention_25 || null,
            at_50: post.retention_50 || null,
            at_75: post.retention_75 || null,
            at_100: post.retention_100 || null
        };

        if (retention.at_25 || retention.at_50 || retention.at_75 || retention.at_100) {
            html += `
      <div class="engagement-section">
        <h4>📊 Video Retention Breakdown</h4>
        <p style="font-size: 12px; color: #666; margin-bottom: 12px;">Percentage of viewers who watched to each point</p>
        <div class="retention-breakdown">
          <div class="retention-bar-container">
            <div class="retention-row">
              <span class="retention-label">25% of video</span>
              <div class="retention-bar-wrapper">
                <div class="retention-bar" style="width: ${retention.at_25}%; background: linear-gradient(90deg, #10B981, #34D399);"></div>
              </div>
              <span class="retention-value">${retention.at_25}%</span>
            </div>
            <div class="retention-row">
              <span class="retention-label">50% of video</span>
              <div class="retention-bar-wrapper">
                <div class="retention-bar" style="width: ${retention.at_50}%; background: linear-gradient(90deg, #3B82F6, #60A5FA);"></div>
              </div>
              <span class="retention-value">${retention.at_50}%</span>
            </div>
            <div class="retention-row">
              <span class="retention-label">75% of video</span>
              <div class="retention-bar-wrapper">
                <div class="retention-bar" style="width: ${retention.at_75}%; background: linear-gradient(90deg, #F59E0B, #FBBF24);"></div>
              </div>
              <span class="retention-value">${retention.at_75}%</span>
            </div>
            <div class="retention-row">
              <span class="retention-label">100% of video</span>
              <div class="retention-bar-wrapper">
                <div class="retention-bar" style="width: ${retention.at_100}%; background: linear-gradient(90deg, #EF4444, #F87171);"></div>
              </div>
              <span class="retention-value">${retention.at_100}%</span>
            </div>
          </div>
        </div>
      </div>
    `;
        }

        // Additional video metrics for YouTube
        if (platform === 'youtube') {
            html += `
      <div class="engagement-section">
        <h4>📈 Audience Retention Metrics</h4>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; text-align: center;">
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px;">
            <div style="font-size: 18px; font-weight: 700; color: #8B5CF6;">${post.averageViewPercentage ? formatPercentage(post.averageViewPercentage) : 'N/A'}</div>
            <div style="font-size: 11px; color: #666;">Avg. View %</div>
          </div>
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px;">
            <div style="font-size: 18px; font-weight: 700; color: #8B5CF6;">${post.averageViewDuration ? formatDuration(post.averageViewDuration) : 'N/A'}</div>
            <div style="font-size: 11px; color: #666;">Avg. Duration</div>
          </div>
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px;">
            <div style="font-size: 18px; font-weight: 700; color: #8B5CF6;">${post.relativeRetentionPerformance ? formatPercentage(post.relativeRetentionPerformance * 100) : 'N/A'}</div>
            <div style="font-size: 11px; color: #666;">vs Similar Videos</div>
          </div>
        </div>
      </div>
    `;
        }

        // Additional video metrics for Facebook
        if (platform === 'facebook') {
            html += `
      <div class="engagement-section">
        <h4>📺 Video View Breakdown</h4>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px; text-align: center;">
            <div style="font-size: 18px; font-weight: 700; color: #1877F2;">${formatNumber(post.video_views_3s || 0)}</div>
            <div style="font-size: 11px; color: #666;">3-Second Views</div>
          </div>
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px; text-align: center;">
            <div style="font-size: 18px; font-weight: 700; color: #1877F2;">${formatNumber(post.video_views_30s || 0)}</div>
            <div style="font-size: 11px; color: #666;">30-Second Views</div>
          </div>
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px; text-align: center;">
            <div style="font-size: 18px; font-weight: 700; color: #10B981;">${formatNumber(post.video_views_organic || 0)}</div>
            <div style="font-size: 11px; color: #666;">Organic Views</div>
          </div>
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px; text-align: center;">
            <div style="font-size: 18px; font-weight: 700; color: #F59E0B;">${formatNumber(post.video_views_paid || 0)}</div>
            <div style="font-size: 11px; color: #666;">Paid Views</div>
          </div>
        </div>
      </div>
    `;
        }

        // Additional Reels metrics for Instagram
        if (platform === 'instagram' && (post.media_type === 'REELS' || post.media_type === 'VIDEO')) {
            html += `
      <div class="engagement-section">
        <h4>🎬 Reels Performance</h4>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; text-align: center;">
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px;">
            <div style="font-size: 18px; font-weight: 700; color: #E4405F;">${formatDuration(post.ig_reels_avg_watch_time || 0)}</div>
            <div style="font-size: 11px; color: #666;">Avg Watch Time</div>
          </div>
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px;">
            <div style="font-size: 18px; font-weight: 700; color: #E4405F;">${formatNumber(post.ig_reels_video_view_total_time || 0)}</div>
            <div style="font-size: 11px; color: #666;">Total Watch Time</div>
          </div>
          <div style="background: #f5f5f5; padding: 12px; border-radius: 8px;">
            <div style="font-size: 18px; font-weight: 700; color: #E4405F;">${formatNumber(post.clips_replays_count || 0)}</div>
            <div style="font-size: 11px; color: #666;">Replays</div>
          </div>
        </div>
      </div>
    `;
        }
    }

    container.innerHTML = html || '<p>No engagement details available for this post.</p>';
}

function renderModalCharts(post) {
    const { platform } = post;

    // Engagement breakdown chart
    createDoughnutChart('modalEngagementChart', {
        labels: ['Likes', 'Comments', 'Shares', 'Saves'],
        values: [
            post.like_count || post.likes || post.statistics?.likeCount || 0,
            post.comments_count || post.comments || post.statistics?.commentCount || 0,
            post.shares?.count || post.shares || post.shareCount || 0,
            post.insights?.saved || post.saves || 0
        ]
    });

    // Reach vs Impressions
    createBarChart('modalReachChart', {
        labels: ['Reach', 'Impressions'],
        datasets: [{
            label: 'Count',
            data: [
                post.insights?.reach || post.reach || 0,
                post.insights?.impressions || post.impressions || 0
            ],
            colors: chartColors.orange
        }]
    });

    // Platform-specific retention/navigation chart
    if (platform === 'youtube' && post.retention) {
        document.getElementById('modalRetentionTitle').textContent = 'Audience Retention';
        createRetentionChart('modalRetentionChart', post.retention);
    } else if (platform === 'instagram' && post.media_type === 'STORY') {
        document.getElementById('modalRetentionTitle').textContent = 'Story Navigation';
        createDoughnutChart('modalRetentionChart', {
            labels: ['Forward', 'Back', 'Exit', 'Next'],
            values: [
                post.navigation?.tap_forward || 25,
                post.navigation?.tap_back || 10,
                post.navigation?.exit || 15,
                post.navigation?.swipe_forward || 10
            ],
            colors: ['#10B981', '#3B82F6', '#EF4444', '#F59E0B']
        });
    } else {
        const retentionContainer = document.getElementById('modalRetentionChart')?.parentElement;
        if (retentionContainer) retentionContainer.style.display = 'none';
    }
}

function renderModalDemographics(post) {
    const ageGroups = post.demographics?.ageGroups || post.insights?.age_gender_distribution || null;
    if (ageGroups && ageGroups.length > 0) {
        createBarChart('modalAgeChart', {
            labels: ageGroups.map(d => d.range || d.age || d.label),
            datasets: [{
                label: 'Viewers',
                data: ageGroups.map(d => d.percentage || d.value || 0),
                colors: chartColors.orange
            }]
        });
    } else {
        const ageContainer = document.getElementById('modalAgeChart')?.parentElement;
        if (ageContainer) ageContainer.style.display = 'none';
    }

    const genderData = post.demographics?.gender || post.insights?.gender_distribution || null;
    if (genderData) {
        createDoughnutChart('modalGenderChart', {
            labels: ['Male', 'Female', 'Other'],
            values: [genderData.male || 0, genderData.female || 0, genderData.other || 0],
            colors: [chartColors.facebook, chartColors.instagram, chartColors.twitter]
        });
    } else {
        const genderContainer = document.getElementById('modalGenderChart')?.parentElement;
        if (genderContainer) genderContainer.style.display = 'none';
    }

    const locations = post.demographics?.locations || post.geography?.countries || null;
    if (locations && locations.length > 0) {
        createHorizontalBarChart('modalLocationsChart', {
            labels: locations.slice(0, 5).map(l => l.name || l.country),
            values: locations.slice(0, 5).map(l => l.percentage || l.views || l.value || 0)
        });
    } else {
        const locContainer = document.getElementById('modalLocationsChart')?.parentElement;
        if (locContainer) locContainer.style.display = 'none';
    }

    // Professional demographics (for LinkedIn)
    if (post.platform === 'linkedin') {
        const profData = post.demographics?.byFunction || null;
        if (profData && profData.length > 0) {
            document.getElementById('modalProfessionalChart').style.display = 'block';
            createHorizontalBarChart('modalProfChart', {
                labels: profData.slice(0, 5).map(d => d.function?.split(':').pop() || d.function),
                values: profData.slice(0, 5).map(d => d.organicFollowers || d.followers || 0),
                colors: chartColors.linkedin
            });
        } else {
            document.getElementById('modalProfessionalChart').style.display = 'none';
        }
    } else {
        document.getElementById('modalProfessionalChart').style.display = 'none';
    }
}

async function exportPostToPDF() {
    if (!state.selectedPost) return;

    showToast('Generating post report...', 'info');

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const post = state.selectedPost;

        // Title
        doc.setFontSize(20);
        doc.setTextColor(139, 92, 246);
        doc.text(`${getPlatformEmoji(post.platform)} Post Analytics Report`, 20, 20);

        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 20, 28);

        // Post title
        doc.setFontSize(14);
        doc.setTextColor(26, 26, 26);
        const title = post.caption || post.message || post.title || 'Post';
        doc.text(title.substring(0, 80), 20, 40);

        doc.save(`${post.platform}-post-report.pdf`);
        showToast('Post report downloaded!', 'success');
    } catch (error) {
        console.error('PDF export error:', error);
        showToast('Failed to generate PDF', 'error');
    }
}

// ========================================
// Navigation
// ========================================

function navigateToSection(sectionId) {
    // Update state
    state.currentSection = sectionId;

    // Update nav items
    elements.navItems.forEach(item => {
        item.classList.toggle('active', item.dataset.section === sectionId);
    });

    // Update sections
    elements.sections.forEach(section => {
        section.classList.toggle('active', section.id === `${sectionId}Section`);
    });

    // Update page title
    const titles = {
        overview: 'Overview',
        instagram: '📸 Instagram',
        facebook: '📘 Facebook',
        linkedin: '💼 LinkedIn',
        youtube: '🎬 YouTube',
        twitter: '✖️ X / Twitter',
        captivate: '🎙️ Podcast',
        compare: '⚖️ Compare'
    };
    elements.pageTitle.textContent = titles[sectionId] || 'Dashboard';

    // Load section-specific data if needed
    loadSectionData(sectionId);
}

// ========================================
// Data Loading
// ========================================

async function loadDashboardData() {
    showLoading(true);

    try {
        // Check API health
        const health = await api.healthCheck();
        if (health.status !== 'ok') {
            showToast('Server connection issue. Data may be unavailable.', 'warning');
        }

        // Load overview data
        const overview = await api.getOverview();

        // Use null (not undefined) so platform loaders can detect missing data cleanly
        state.data = {
            instagram: overview.instagram  || null,
            facebook:  overview.facebook   || null,
            linkedin:  overview.linkedin   || null,
            youtube:   overview.youtube    || null,
            twitter:   overview.twitter    || null,
            captivate: overview.captivate  || null
        };

        // Store previous snapshots for trend indicators
        state.previous = {
            instagram: overview.instagram_previous || null,
            facebook:  overview.facebook_previous  || null,
            linkedin:  overview.linkedin_previous  || null,
            youtube:   overview.youtube_previous   || null,
            twitter:   overview.twitter_previous   || null,
        };

        // Update UI
        updateOverviewSection();
        showToast('Data refreshed successfully!', 'success');

    } catch (error) {
        console.error('Error loading data:', error);
        showToast('Failed to load data. Please checks API configuration.', 'error');
        // No mock data fallback — real API data only
    } finally {
        showLoading(false);
    }
}

async function loadSectionData(sectionId) {
    switch (sectionId) {
        case 'instagram':
            await loadInstagramData();
            break;
        case 'facebook':
            await loadFacebookData();
            break;
        case 'linkedin':
            await loadLinkedInData();
            break;
        case 'youtube':
            await loadYouTubeData();
            break;
        case 'twitter':
            await loadTwitterData();
            break;
        case 'captivate':
            await loadCaptivateData();
            break;
    }
}

async function loadInstagramData() {
    // Show cached data immediately if available
    const instagram = state.data.instagram;
    if (instagram && !instagram.error) {
        updateInstagramSection(instagram, null, [], null, null);
    }
    // Then fetch live data (media with per-post insights)
    refreshInstagramData(null, null).catch(e => console.error('Error loading Instagram data:', e));
}

async function loadFacebookData() {
    // Show cached data immediately if available
    const facebook = state.data.facebook;
    if (facebook && !facebook.error) {
        updateFacebookSection(facebook, null, [], null);
    }
    // Then fetch live data (posts with per-post insights + reactions)
    refreshFacebookData(null, null).catch(e => console.error('Error loading Facebook data:', e));
}

async function loadLinkedInData() {
    const linkedin = state.data.linkedin;
    if (linkedin && !linkedin.error) {
        updateLinkedInSection(linkedin, null, null);
    }
    // Fetch live data in parallel
    const [overview, demographics, posts] = await Promise.all([
        api.getLinkedInOverview().catch(() => null),
        api.getLinkedInDemographics().catch(() => null),
        api.getLinkedInShares(25).catch(() => null),
    ]);
    const merged = { ...(linkedin || {}), ...(overview || {}) };
    state.data.linkedin = merged;
    updateLinkedInSection(merged, demographics, posts);
}

async function loadYouTubeData() {
    const youtube = state.data.youtube;
    // If we have valid cached overview data, render it immediately while live data loads
    if (youtube && !youtube.error) {
        updateYouTubeSection(youtube, null, null, null, null);
    }
    // Always fetch live analytics regardless of DB cache state
    refreshYouTubeData().catch(e => {
        console.warn('YouTube refresh failed:', e);
        // If we had no cached data and live fetch failed, show an error message
        if (!youtube || youtube.error) {
            showToast('YouTube data unavailable. Check API credentials.', 'error');
        }
    });
}

async function loadTwitterData() {
    try {
        const twitter = state.data.twitter;
        if (twitter && !twitter.error) {
            updateTwitterSection(twitter, null, []);
        } else {
            throw new Error(twitter?.error || "Twitter data not found");
        }
    } catch (error) {
        console.error('Error loading Twitter data:', error);
    }
}

async function loadCaptivateData() {
    try {
        // Fetch fresh overview (includes top 10 episodes + stats + show info)
        const overview = await api.getCaptivateOverview();

        if (overview && !overview.error) {
            // Also fetch ALL episodes for the full table
            const showId = overview.show?.id;
            if (showId) {
                try {
                    const epData = await api.getCaptivateEpisodes(showId, 200);
                    overview.episodes = epData.episodes || overview.episodes;
                } catch (e) {
                    console.warn('Could not fetch full episode list, using overview subset:', e.message);
                }
            }
            state.data.captivate = overview;
            updateCaptivateSection(overview);
        } else {
            throw new Error(overview?.error || "Captivate data not found");
        }
    } catch (error) {
        console.error('Error loading Captivate data:', error);
        const tbody = document.getElementById('capEpisodesTableBody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:#EF4444;padding:2rem;">Failed to load podcast data.</td></tr>';
    }
}

// ── Captivate Pagination State ────────────────────────
const capState = {
    currentPage: 1,
    pageSize: 20,
    activeTab: 'all',
    activeStatus: 'all',
    searchQuery: '',
    allEpisodes: [],
    filteredEpisodes: [],
    episodeDownloads: {},
    currentAnalytics: null,    // store latest analytics for period re-rank
};

function updateCaptivateSection(data) {
    if (!data) return;

    const show     = data.show     || {};
    const stats    = data.stats    || {};
    const an       = data.analytics || {};
    const episodes = data.episodes || [];

    // ── Show Banner ───────────────────────────────────
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('capShowTitle', show.title || 'Podcast Analytics');
    setText('capShowSubtitle', show.author ? `by ${show.author} · Captivate.fm` : 'Powered by Captivate.fm');
    setText('capLastUpdated', an.lastUpdated ? `Last updated: ${an.lastUpdated}` : '');

    const artworkEl = document.getElementById('capShowArtwork');
    if (artworkEl && show.artwork) { artworkEl.src = show.artwork; artworkEl.style.display = 'block'; }

    const feedLinkEl = document.getElementById('capFeedLink');
    if (feedLinkEl && show.feedUrl) { feedLinkEl.href = show.feedUrl; feedLinkEl.style.display = 'inline-flex'; }

    const metaParts = [];
    if (show.language) metaParts.push(show.language.toUpperCase());
    if (show.explicit) metaParts.push(show.explicit === 'clean' ? 'Clean' : 'Explicit');
    if (show.type)     metaParts.push(show.type.charAt(0).toUpperCase() + show.type.slice(1));
    setText('capShowMeta', metaParts.join(' · '));

    // ── Main tab switching ────────────────────────────
    // Charts in previously-hidden tabs need resize() so they fill the container correctly.
    const tabCharts = {
        summary:    ['capDlTrendChart'],
        audience:   ['capAudienceTrendChart', 'capTypeChart', 'capSeasonChart', 'capAppsChart'],
        engagement: ['capTimelineChart', 'capPubTimelineChart', 'capStatusChart'],
        episodes:   []
    };
    document.querySelectorAll('.cap-main-tab').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.cap-main-tab').forEach(b => {
                b.style.color = '#64748b'; b.style.borderBottomColor = 'transparent'; b.style.fontWeight = '500';
            });
            btn.style.color = '#8B5CF6'; btn.style.borderBottomColor = '#8B5CF6'; btn.style.fontWeight = '600';
            ['summary','audience','engagement','episodes'].forEach(t => {
                const el = document.getElementById('capTab-' + t);
                if (el) el.style.display = btn.dataset.maintab === t ? 'block' : 'none';
            });
            // Resize charts that were rendered while their tab was hidden
            (tabCharts[btn.dataset.maintab] || []).forEach(id => {
                if (chartInstances[id]) chartInstances[id].resize();
            });
        };
    });

    // ── SUMMARY TAB ───────────────────────────────────
    const dl = an.summary?.downloads || {};
    const avg = an.summary?.averages || {};
    setText('capDlToday',    formatNumber(dl.today    || 0));
    setText('capDlYesterday',formatNumber(dl.yesterday|| 0));
    setText('capDl7',        formatNumber(dl.last7    || 0));
    setText('capDl28',       formatNumber(dl.last28   || 0));
    setText('capDl90',       formatNumber(dl.last90   || 0));
    setText('capDlAllTime',  formatNumber(dl.allTime  || 0));
    setText('capAvgDay',     formatNumber(avg.perDay  || 0));
    setText('capAvgWeek',    formatNumber(avg.perWeek || 0));
    setText('capAvg28',      formatNumber(avg.per28Days || 0));
    setText('capAvg90',      formatNumber(avg.per90Days || 0));

    // Subscriber count pill
    const subCount = stats.subscriberCount || 0;
    const subPill = document.getElementById('capSubscriberPill');
    if (subPill) {
        if (subCount > 0) {
            setText('capSubscriberCount', formatNumber(subCount));
            subPill.style.display = 'inline-flex';
        } else {
            subPill.style.display = 'none';
        }
    }

    // vs-previous-period comparison row (real prior-window data from API)
    _renderCapDeltaRow(dl, capPeriodState.period, an.summary?.previousPeriod);

    // Selected period hero card
    _renderCapSelectedCard(dl, an.summary?.uniqueListeners || {}, capPeriodState.period);

    // Download trend chart (selected period)
    const dailyTrend = an.engagement?.selectedTrend || an.engagement?.dailyTrend || [];
    if (dailyTrend.length > 0) {
        _updateOrCreateCapChart('capDlTrendChart',
            dailyTrend.map(d => d.date),
            [{ label: 'Downloads', data: dailyTrend.map(d => d.downloads), color: '#8B5CF6' }]
        );
    }

    // Show info footer
    const lastPub = show.lastPublished ? new Date(show.lastPublished) : null;
    const lastPubStr = lastPub ? lastPub.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '--';
    const footer = document.getElementById('capShowInfoFooter');
    if (footer) {
        footer.style.display = 'block';
        setText('capInfoAuthor',    show.author || '--');
        setText('capInfoLanguage',  show.language || '--');
        setText('capInfoType',      show.type ? (show.type.charAt(0).toUpperCase() + show.type.slice(1)) : '--');
        setText('capInfoExplicit',  show.explicit || '--');
        setText('capEpisodeCount',  show.publishedEpisodeCount || show.episodeCount || '--');
        setText('capLastPublished', lastPubStr);
        setText('capInfoCreated',   show.created ? new Date(show.created).toLocaleDateString() : '--');
        setText('capInfoAppleId',   show.appleSubmissionId || '--');
    }

    // ── AUDIENCE TAB ─────────────────────────────────
    const ul = an.summary?.uniqueListeners || {};
    setText('capUlToday',    formatNumber(ul.today    || 0));
    setText('capUlYesterday',formatNumber(ul.yesterday|| 0));
    setText('capUl7',        formatNumber(ul.last7    || 0));
    setText('capUl28',       formatNumber(ul.last28   || 0));
    setText('capUl90',       formatNumber(ul.last90   || 0));
    setText('capUlAllTime',  formatNumber(ul.allTime  || ul.last90 || 0));

    // Audience trend: downloads vs unique listeners (selected period)
    if (dailyTrend.length > 0) {
        _updateOrCreateCapChart('capAudienceTrendChart',
            dailyTrend.map(d => d.date),
            [
                { label: 'Unique Listeners', data: dailyTrend.map(d => d.unique),    color: '#8B5CF6' },
                { label: 'Downloads',        data: dailyTrend.map(d => d.downloads), color: '#C4B5FD' }
            ]
        );
    }

    // App / client breakdown chart
    _renderCapAppsChart(an.apps || []);

    // Geography breakdown
    _renderCapGeoSection(data.geography || []);

    // Type breakdown chart
    const typeBreakdown = stats.typeBreakdown || {};
    const typeKeys = Object.keys(typeBreakdown);
    if (typeKeys.length > 0) {
        createDoughnutChart('capTypeChart', {
            labels: typeKeys.map(k => k.charAt(0).toUpperCase() + k.slice(1)),
            values: typeKeys.map(k => typeBreakdown[k]),
            colors: ['#8B5CF6','#A78BFA','#6D28D9','#C4B5FD']
        });
    }

    // Season distribution chart
    const seasonBreakdown = stats.seasonBreakdown || {};
    const seasonKeys = Object.keys(seasonBreakdown);
    if (seasonKeys.length > 0) {
        createDoughnutChart('capSeasonChart', {
            labels: seasonKeys,
            values: seasonKeys.map(k => seasonBreakdown[k]),
            colors: ['#8B5CF6','#A78BFA','#6D28D9','#C4B5FD','#7C3AED','#DDD6FE']
        });
    }

    // ── ENGAGEMENT TAB ────────────────────────────────
    // 12-month download trend
    const monthlyTrend = an.engagement?.monthlyTrend || [];
    if (monthlyTrend.length > 0) {
        createBarChart('capTimelineChart', {
            labels: monthlyTrend.map(d => d.label),
            datasets: [{ label: 'Downloads', data: monthlyTrend.map(d => d.downloads), colors: '#8B5CF6' }]
        });
    }

    // Top episodes by downloads — rendered via shared helper (also used on period refresh)
    _renderTopEpisodesByPeriod(an);

    // Episode publication timeline (from episode metadata)
    const pubTimeline = stats.monthlyTimeline || [];
    if (pubTimeline.length > 0 && pubTimeline.some(t => t.count > 0)) {
        createBarChart('capPubTimelineChart', {
            labels: pubTimeline.map(t => t.label),
            datasets: [{ label: 'Published', data: pubTimeline.map(t => t.count), colors: '#A78BFA' }]
        });
    }

    // Status breakdown chart
    const statusBreakdown = state.posts.captivate.length > 0
        ? state.posts.captivate.reduce((acc, ep) => { const s = ep.status || 'Unknown'; acc[s] = (acc[s]||0)+1; return acc; }, {})
        : episodes.reduce((acc, ep) => { const s = ep.status || 'Unknown'; acc[s] = (acc[s]||0)+1; return acc; }, {});
    const statusKeys = Object.keys(statusBreakdown);
    if (statusKeys.length > 0) {
        createDoughnutChart('capStatusChart', {
            labels: statusKeys,
            values: statusKeys.map(k => statusBreakdown[k]),
            colors: ['#10B981','#F59E0B','#EF4444','#6B7280']
        });
    }

    // Store analytics for period-aware re-ranking
    capState.currentAnalytics = an;

    // ── EPISODES TAB ─────────────────────────────────
    // Build download map for enriching episode rows
    // Prefer the full episodeTotals map (all episodes); fall back to topEpisodes list
    capState.episodeDownloads = an.episodeTotals
        ? { ...an.episodeTotals }
        : {};
    if (!an.episodeTotals) {
        (an.topEpisodes || []).forEach(ep => { capState.episodeDownloads[ep.id] = ep.downloads; });
    }

    capState.currentPage = 1;
    capState.activeTab = 'all';
    capState.activeStatus = 'all';
    capState.searchQuery = '';
    capState.allEpisodes = (state.posts.captivate.length > 0 ? state.posts.captivate : episodes).slice();
    capState.filteredEpisodes = capState.allEpisodes.slice();

    // Build dynamic season tabs from seasonBreakdown
    _buildCapSeasonTabs(seasonBreakdown, capState.allEpisodes);

    // Build status filter tabs from episode data
    _buildCapStatusTabs(capState.allEpisodes);

    const searchInput = document.getElementById('capEpisodeSearch');
    if (searchInput) {
        searchInput.oninput = () => {
            capState.searchQuery = searchInput.value.toLowerCase();
            capState.currentPage = 1;
            capApplyFilter();
        };
    }

    capApplyFilter();
}

function capApplyFilter() {
    const all = capState.allEpisodes?.length > 0
        ? capState.allEpisodes
        : (state.posts.captivate.length > 0 ? state.posts.captivate : []);

    const tab    = capState.activeTab || 'all';
    const status = capState.activeStatus || 'all';
    const q      = capState.searchQuery || '';

    let filtered = all.filter(ep => {
        // Season/type tab filter
        if (tab === 'noseason') {
            if (ep.season) return false;
        } else if (tab === 'full') {
            if (ep.episodeType !== 'full') return false;
        } else if (tab === 'trailer') {
            if (ep.episodeType !== 'trailer') return false;
        } else if (tab === 'bonus') {
            if (ep.episodeType !== 'bonus') return false;
        } else if (tab.startsWith('season:')) {
            const sn = parseInt(tab.split(':')[1]);
            if (ep.season !== sn) return false;
        }

        // Status filter
        if (status !== 'all') {
            if ((ep.status || '').toLowerCase() !== status.toLowerCase()) return false;
        }

        return true;
    });

    if (q) filtered = filtered.filter(ep => (ep.title || '').toLowerCase().includes(q));

    capState.filteredEpisodes = filtered;
    const countEl = document.getElementById('capEpisodeCount2');
    if (countEl) countEl.textContent = `${filtered.length} episode${filtered.length !== 1 ? 's' : ''}`;
    renderCapPage();
}

function renderCapPage() {
    const { filteredEpisodes, currentPage, pageSize } = capState;
    const totalPages = Math.max(1, Math.ceil(filteredEpisodes.length / pageSize));
    const page = Math.min(currentPage, totalPages);
    capState.currentPage = page;
    const start = (page - 1) * pageSize;
    renderEpisodesTableRows(filteredEpisodes.slice(start, start + pageSize));
    renderCapPagination(page, totalPages, filteredEpisodes.length, start);
}

function renderCapPagination(page, totalPages, totalCount, start) {
    const end = Math.min(start + capState.pageSize, totalCount);
    const pageInfo = document.getElementById('capPageInfo');
    if (pageInfo) pageInfo.textContent = `Showing ${start + 1}–${end} of ${totalCount} episodes`;

    const prevBtn = document.getElementById('capPrevPage');
    const nextBtn = document.getElementById('capNextPage');
    if (prevBtn) prevBtn.disabled = page <= 1;
    if (nextBtn) nextBtn.disabled = page >= totalPages;

    const pageNumbers = document.getElementById('capPageNumbers');
    if (!pageNumbers) return;
    const range = new Set([1, totalPages, page, page-1, page+1].filter(p => p >= 1 && p <= totalPages));
    const sorted = Array.from(range).sort((a,b) => a-b);
    const pages = [];
    let prev = null;
    sorted.forEach(p => { if (prev !== null && p - prev > 1) pages.push('…'); pages.push(p); prev = p; });
    pageNumbers.innerHTML = pages.map(p => {
        if (p === '…') return `<span style="padding:0 4px;color:#94a3b8;">…</span>`;
        const active = p === page;
        return `<button onclick="capGoToPage(${p})" style="width:30px;height:30px;border-radius:6px;border:1px solid ${active?'#8B5CF6':'#e2e8f0'};background:${active?'#8B5CF6':'#fff'};color:${active?'#fff':'#374151'};font-size:13px;cursor:pointer;font-weight:${active?'600':'400'};">${p}</button>`;
    }).join('');
}

function capChangePage(delta) {
    const totalPages = Math.ceil(capState.filteredEpisodes.length / capState.pageSize);
    capState.currentPage = Math.max(1, Math.min(capState.currentPage + delta, totalPages));
    renderCapPage();
    document.getElementById('capEpisodesTable')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function capGoToPage(p) {
    capState.currentPage = p;
    renderCapPage();
    document.getElementById('capEpisodesTable')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function updateEpisodesTable(episodes) {
    state.posts.captivate = episodes;
    capState.allEpisodes = episodes.slice();
    capApplyFilter();
}

function renderEpisodesTableRows(episodes) {
    const tbody = document.getElementById('capEpisodesTableBody');
    if (!tbody) return;
    if (!episodes || episodes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#64748b;padding:2rem;">No episodes match this filter.</td></tr>';
        return;
    }
    tbody.innerHTML = episodes.map(ep => {
        const pub = ep.publishedAt
            ? new Date(ep.publishedAt).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })
            : '--';
        const statusColor = ep.status === 'Published'
            ? { bg:'#D1FAE5', text:'#065F46' } : { bg:'#FEF3C7', text:'#92400E' };
        const typeBadge = ep.episodeType
            ? `<span style="background:#EDE9FE;color:#6D28D9;padding:2px 7px;border-radius:10px;font-size:10px;font-weight:600;">${ep.episodeType}</span>`
            : '--';
        const seasonLabel = ep.season
            ? `<span style="background:#F0FDF4;color:#166534;padding:2px 7px;border-radius:10px;font-size:10px;font-weight:600;">S${ep.season}</span>`
            : `<span style="color:#94a3b8;">—</span>`;
        const dlCount = capState.episodeDownloads?.[ep.id];
        const dlCell = dlCount != null
            ? `<span style="font-weight:700;color:#8B5CF6;">${formatNumber(dlCount)}</span>`
            : `<span style="color:#94a3b8;">—</span>`;
        const listenLink = ep.mediaUrl
            ? `<a href="${ep.mediaUrl}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;background:#8B5CF6;color:#fff;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;">▶ Listen</a>`
            : '';
        const ytLink = ep.youtubeVideoId
            ? `<a href="https://youtube.com/watch?v=${ep.youtubeVideoId}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;background:#EF4444;color:#fff;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;margin-left:4px;">▶ YT</a>`
            : '';
        return `<tr onclick="openEpisodeModal('${ep.id}')" style="cursor:pointer;" onmouseover="this.style.background='#f8f5ff'" onmouseout="this.style.background=''">
          <td style="color:#8B5CF6;font-weight:700;font-size:13px;white-space:nowrap;">${ep.episodeNumber || '--'}</td>
          <td style="max-width:300px;">
            <div style="display:flex;align-items:flex-start;gap:8px;">
              ${ep.artwork ? `<img src="${ep.artwork}" style="width:36px;height:36px;border-radius:5px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">` : ''}
              <div style="min-width:0;">
                <div style="font-weight:500;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:260px;" title="${(ep.title||'').replace(/"/g,'&quot;')}">${ep.title || 'Untitled'}</div>
                ${ep.shownotes ? `<div style="font-size:11px;color:#94a3b8;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:260px;">${ep.shownotes.replace(/<[^>]*>/g,'').substring(0,90)}</div>` : ''}
              </div>
            </div>
          </td>
          <td>${typeBadge}</td>
          <td>${seasonLabel}</td>
          <td style="white-space:nowrap;font-size:13px;color:#374151;">${pub}</td>
          <td>${dlCell}</td>
          <td><span style="background:${statusColor.bg};color:${statusColor.text};padding:2px 8px;border-radius:12px;font-size:11px;font-weight:600;">${ep.status || 'Unknown'}</span></td>
          <td style="white-space:nowrap;" onclick="event.stopPropagation()">${listenLink}${ytLink}</td>
        </tr>`;
    }).join('');
}

// ── Episode Analytics Modal ───────────────────────────────────────────────────

function openEpisodeModal(episodeId) {
    const modal = document.getElementById('episodeAnalyticsModal');
    if (!modal) return;

    // Show modal in loading state
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Reset content
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('epModalTitle', 'Loading…');
    setText('epModalMeta', '');
    setText('epModalSub', '');
    setText('epModalAllTime', '--');
    setText('epModalUnique', '--');
    setText('epModalThisMonth', '--');
    setText('epModalToday', '--');
    setText('epModalFirst24h', '--');
    setText('epModalFirst28d', '--');

    const artEl = document.getElementById('epModalArtwork');
    if (artEl) { artEl.src = ''; artEl.style.display = 'none'; }

    const vsAvgEl = document.getElementById('epModalVsAvg');
    if (vsAvgEl) vsAvgEl.style.display = 'none';

    const shownotesSection = document.getElementById('epModalShownotesSection');
    if (shownotesSection) shownotesSection.style.display = 'none';

    const loadEl = document.getElementById('epModalLoading');
    const errEl  = document.getElementById('epModalError');
    const detEl  = document.getElementById('epModalDetails');
    if (loadEl) loadEl.style.display = 'block';
    if (errEl)  errEl.style.display  = 'none';
    if (detEl)  detEl.innerHTML = '';

    // Destroy old charts
    if (chartInstances['epModalTrendChart'])   { chartInstances['epModalTrendChart'].destroy();   delete chartInstances['epModalTrendChart']; }
    if (chartInstances['epModalMonthlyChart']) { chartInstances['epModalMonthlyChart'].destroy(); delete chartInstances['epModalMonthlyChart']; }

    // Fetch analytics
    api.getCaptivateEpisodeAnalytics(episodeId)
        .then(data => {
            if (loadEl) loadEl.style.display = 'none';
            if (data.error) throw new Error(data.error);
            populateEpisodeModal(data);
        })
        .catch(err => {
            if (loadEl) loadEl.style.display = 'none';
            if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Failed to load analytics: ' + err.message; }
        });
}

function closeEpisodeModal() {
    const modal = document.getElementById('episodeAnalyticsModal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
}

function populateEpisodeModal(data) {
    const ep  = data.episode   || {};
    const dl  = data.downloads || {};
    const tr  = data.trend     || {};

    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

    // Header
    setText('epModalTitle', ep.title || 'Episode Analytics');

    const metaParts = [];
    if (ep.episodeType) metaParts.push(ep.episodeType.charAt(0).toUpperCase() + ep.episodeType.slice(1));
    if (ep.season)      metaParts.push('Season ' + ep.season);
    if (ep.episodeNumber) metaParts.push('Episode ' + ep.episodeNumber);
    setText('epModalMeta', metaParts.join(' · '));

    const pub = ep.publishedAt
        ? new Date(ep.publishedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
        : '';
    setText('epModalSub', pub ? `Published ${pub}` : '');

    const artEl = document.getElementById('epModalArtwork');
    if (artEl && ep.artwork) { artEl.src = ep.artwork; artEl.style.display = 'block'; }

    // Key metrics
    setText('epModalAllTime',   formatNumber(dl.allTime  || 0));
    setText('epModalUnique',    formatNumber(dl.uniqueListeners || 0));
    setText('epModalThisMonth', formatNumber(dl.thisMonth || 0));
    setText('epModalToday',     formatNumber(dl.today    || 0));
    setText('epModalFirst24h',  formatNumber(dl.first24h || 0));
    setText('epModalFirst28d',  formatNumber(dl.first28d || 0));

    // vs show average badge
    _renderEpVsAvgBadge(ep, dl);

    // Daily trend chart with milestone markers
    const daily = tr.daily || [];
    if (daily.length > 0) {
        const labels    = daily.map(d => d.date);
        const dlValues  = daily.map(d => d.downloads);
        const ulValues  = daily.map(d => d.unique);

        // Milestone indices
        const milestone24h = 0;                             // publish day
        const milestone28d = Math.min(27, daily.length - 1); // 28th day

        const show24h = dl.first24h > 0;
        const show28d = dl.first28d > 0 && daily.length > 7;

        // Inline plugin to draw vertical reference lines
        const milestonePlugin = {
            id: 'milestoneLines',
            afterDraw(chart) {
                const ctx  = chart.ctx;
                const xAxis = chart.scales.x;
                const yAxis = chart.scales.y;
                const top    = yAxis.top;
                const bottom = yAxis.bottom;

                const drawLine = (index, color, label) => {
                    if (index < 0 || index >= chart.data.labels.length) return;
                    const x = xAxis.getPixelForValue(index);
                    ctx.save();
                    ctx.beginPath();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 2;
                    ctx.setLineDash([4, 4]);
                    ctx.moveTo(x, top);
                    ctx.lineTo(x, bottom);
                    ctx.stroke();
                    // Label
                    ctx.fillStyle = color;
                    ctx.font = '10px Inter, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(label, x, top - 4);
                    ctx.restore();
                };

                if (show24h) drawLine(milestone24h, '#F59E0B', '24h');
                if (show28d) drawLine(milestone28d, '#10B981', '28d');
            }
        };

        // Destroy existing and recreate with custom plugin
        if (chartInstances['epModalTrendChart']) {
            chartInstances['epModalTrendChart'].destroy();
            delete chartInstances['epModalTrendChart'];
        }
        const ctx = document.getElementById('epModalTrendChart');
        if (ctx) {
            chartInstances['epModalTrendChart'] = new Chart(ctx, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Downloads', data: dlValues,
                            borderColor: '#8B5CF6', backgroundColor: '#8B5CF620',
                            fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5
                        },
                        {
                            label: 'Unique Listeners', data: ulValues,
                            borderColor: '#C4B5FD', backgroundColor: '#C4B5FD10',
                            fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5
                        }
                    ]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'top', align: 'end' } },
                    scales: {
                        x: { grid: { display: false } },
                        y: { beginAtZero: true, grid: { color: '#E8E8E8' } }
                    },
                    layout: { padding: { top: 14 } }
                },
                plugins: [milestonePlugin]
            });
        }

        // Show milestone legend if we have any markers
        const legendEl = document.getElementById('epModalMilestoneLegend');
        if (legendEl) legendEl.style.display = (show24h || show28d) ? 'flex' : 'none';
    } else {
        const legendEl = document.getElementById('epModalMilestoneLegend');
        if (legendEl) legendEl.style.display = 'none';
    }

    // Monthly chart
    const monthly = tr.monthly || [];
    const monthlySection = document.getElementById('epModalMonthlySection');
    if (monthly.length > 0 && monthlySection) {
        monthlySection.style.display = 'block';
        createBarChart('epModalMonthlyChart', {
            labels: monthly.map(m => m.label),
            datasets: [{ label: 'Downloads', data: monthly.map(m => m.downloads), colors: '#8B5CF6' }]
        });
    } else if (monthlySection) {
        monthlySection.style.display = 'none';
    }

    // Episode details grid
    const detEl = document.getElementById('epModalDetails');
    if (detEl) {
        const details = [
            ['Status',   ep.status || '--'],
            ['Duration', ep.duration ? formatDuration(ep.duration) : '--'],
            ['Type',     ep.episodeType ? (ep.episodeType.charAt(0).toUpperCase() + ep.episodeType.slice(1)) : '--'],
            ['Season',   ep.season ? 'Season ' + ep.season : 'No Season'],
        ];
        detEl.innerHTML = details.map(([label, val]) =>
            `<div><span style="color:#374151;font-weight:600;">${label}:</span> ${val}</div>`
        ).join('');

        // Add listen link if available
        if (ep.mediaUrl) {
            detEl.innerHTML += `<div style="grid-column:span 2;margin-top:8px;">
                <a href="${ep.mediaUrl}" target="_blank" style="display:inline-flex;align-items:center;gap:6px;background:#8B5CF6;color:#fff;padding:8px 16px;border-radius:8px;font-size:13px;font-weight:600;text-decoration:none;">▶ Listen to Episode</a>
            </div>`;
        }
    }

    // Show notes
    const shownotesSection = document.getElementById('epModalShownotesSection');
    const shownotesContent = document.getElementById('epModalShownotesContent');
    if (shownotesSection && shownotesContent) {
        const rawNotes = ep.shownotes || '';
        if (rawNotes.trim()) {
            // Sanitize: strip script tags, keep basic HTML
            const cleaned = rawNotes.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
            shownotesContent.innerHTML = cleaned;
            shownotesSection.style.display = 'block';
            // Reset collapsed state
            shownotesContent.style.display = 'none';
            const chevron = document.getElementById('epShownotesChevron');
            if (chevron) chevron.style.transform = '';
        } else {
            shownotesSection.style.display = 'none';
        }
    }
}

/**
 * Render the "vs show average" badge on the All-Time downloads card.
 * Compares actual all-time downloads to what an average episode would have
 * earned in the same number of days, using the show-level daily average.
 */
function _renderEpVsAvgBadge(ep, dl) {
    const badge = document.getElementById('epModalVsAvg');
    if (!badge) return;

    const avgPerDay = state.data.captivate?.analytics?.summary?.averages?.perDay || 0;
    const allTime   = dl.allTime || 0;
    const pubDate   = ep.publishedAt ? new Date(ep.publishedAt) : null;

    // Need valid publish date, a show average, and actual downloads
    if (!pubDate || !avgPerDay || !allTime) {
        badge.style.display = 'none';
        return;
    }

    const daysSince   = Math.max(1, Math.floor((Date.now() - pubDate.getTime()) / 86400000));
    // Expected = show daily avg × days since publish, scaled per-episode
    // perDay is a show-level average; divide by published episode count for per-episode daily rate
    const episodeCount = state.data.captivate?.show?.publishedEpisodeCount || 1;
    const epAvgPerDay  = avgPerDay / episodeCount;
    const expected     = Math.round(epAvgPerDay * daysSince);

    if (expected <= 0) { badge.style.display = 'none'; return; }

    const pct = Math.round(((allTime - expected) / expected) * 100);
    const absP = Math.abs(pct);

    let text, bg, color;
    if (pct >= 50) {
        text = `↑ ${absP}% above avg — top performer`;
        bg = 'rgba(16,185,129,0.12)'; color = '#059669';
    } else if (pct >= 10) {
        text = `↑ ${absP}% above show avg`;
        bg = 'rgba(16,185,129,0.1)'; color = '#10B981';
    } else if (pct >= -10) {
        text = `≈ on par with show avg`;
        bg = 'rgba(100,116,139,0.1)'; color = '#64748b';
    } else if (pct >= -40) {
        text = `↓ ${absP}% below show avg`;
        bg = 'rgba(245,158,11,0.1)'; color = '#D97706';
    } else {
        text = `↓ ${absP}% below avg`;
        bg = 'rgba(239,68,68,0.1)'; color = '#DC2626';
    }

    badge.textContent = text;
    badge.style.cssText = `display:inline-block;margin-top:6px;font-size:11px;font-weight:700;padding:3px 9px;border-radius:20px;background:${bg};color:${color};`;
}

function toggleEpShownotes() {
    const content = document.getElementById('epModalShownotesContent');
    const chevron = document.getElementById('epShownotesChevron');
    if (!content) return;
    const isOpen = content.style.display !== 'none';
    content.style.display = isOpen ? 'none' : 'block';
    if (chevron) chevron.style.transform = isOpen ? '' : 'rotate(180deg)';
}

function formatDuration(seconds) {
    if (!seconds) return '--';
    const s = parseInt(seconds);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m ${sec}s`;
}

// Parse ISO 8601 duration (PT4M32S) → "4:32"
function formatIsoDuration(iso) {
    if (!iso || typeof iso !== 'string') return '--';
    const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return iso;
    const h = parseInt(match[1] || 0);
    const m = parseInt(match[2] || 0);
    const s = parseInt(match[3] || 0);
    const pad = n => String(n).padStart(2, '0');
    if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
    return `${m}:${pad(s)}`;
}

// Close modal on Escape key
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeEpisodeModal(); closeYouTubeModal(); }
});

// ── Trend Indicators ──────────────────────────────────────────────────────────

/**
 * Compute % change between current and previous values.
 * Returns null if previous is 0 or unavailable.
 */
function calcTrend(current, previous) {
    if (!previous || previous === 0) return null;
    return ((current - previous) / Math.abs(previous)) * 100;
}

/**
 * Render a trend badge into an element.
 * el: DOM element to inject into
 * pct: number (the % change), or null to hide
 */
function renderTrendBadge(el, pct) {
    if (!el) return;
    // Remove any existing badge
    el.querySelectorAll('.trend-badge').forEach(b => b.remove());
    if (pct === null || isNaN(pct)) return;
    const up = pct >= 0;
    const badge = document.createElement('span');
    badge.className = 'trend-badge';
    badge.style.cssText = `
        display:inline-flex;align-items:center;gap:2px;
        font-size:11px;font-weight:700;margin-left:8px;
        padding:2px 7px;border-radius:20px;
        background:${up ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)'};
        color:${up ? '#059669' : '#DC2626'};
        white-space:nowrap;
    `;
    badge.innerHTML = `${up ? '↑' : '↓'} ${Math.abs(pct).toFixed(1)}%`;
    el.appendChild(badge);
}

/**
 * Set a metric card's trend badge given element IDs and current/previous values.
 * footerElId: the element to append the badge to (usually the metric-footer span)
 */
function setTrend(footerElId, current, previous) {
    const el = document.getElementById(footerElId);
    renderTrendBadge(el, calcTrend(current, previous));
}

/**
 * Inject a trend badge below the metric-value element for platform section cards.
 * valueElId: the id of the .metric-value element
 */
function setMetricTrend(valueElId, current, previous) {
    const valueEl = document.getElementById(valueElId);
    if (!valueEl) return;
    // Remove existing trend badge from this card
    const existing = valueEl.parentElement?.querySelector('.metric-inline-trend');
    if (existing) existing.remove();

    const pct = calcTrend(current, previous);
    if (pct === null || isNaN(pct)) return;

    const up = pct >= 0;
    const badge = document.createElement('div');
    badge.className = 'metric-inline-trend';
    badge.style.cssText = `
        display:inline-flex;align-items:center;gap:3px;margin-top:4px;
        font-size:11px;font-weight:700;
        color:${up ? '#059669' : '#DC2626'};
    `;
    badge.innerHTML = `
        <span style="font-size:13px;">${up ? '↑' : '↓'}</span>
        ${Math.abs(pct).toFixed(1)}% vs prev period
    `;
    valueEl.insertAdjacentElement('afterend', badge);
}

// ── End Trend Indicators ──────────────────────────────────────────────────────

// ── End Episode Analytics Modal ───────────────────────────────────────────────

// ── Captivate Period Selector ──────────────────────────────────────────────────

const capPeriodState = {
    period: 'last28',
    customGte: null,
    customLte: null,
};

function togglePeriodDropdown() {
    const dd = document.getElementById('capPeriodDropdown');
    if (!dd) return;
    const isOpen = dd.style.display === 'block';
    dd.style.display = isOpen ? 'none' : 'block';
    if (!isOpen) {
        // Set last month label dynamically
        const lastMonthEl = document.getElementById('capLastMonthOpt');
        if (lastMonthEl) {
            const d = new Date();
            const lastMonth = new Date(d.getFullYear(), d.getMonth() - 1, 1);
            const name = lastMonth.toLocaleString('default', { month: 'long' });
            lastMonthEl.textContent = `Last Month: ${name}`;
        }
        // Close on outside click
        setTimeout(() => {
            document.addEventListener('click', _closePeriodDropdown, { once: true });
        }, 0);
    }
}

function _closePeriodDropdown(e) {
    const dd = document.getElementById('capPeriodDropdown');
    const btn = document.getElementById('capPeriodBtn');
    if (dd && !dd.contains(e.target) && btn && !btn.contains(e.target)) {
        dd.style.display = 'none';
    }
}

function selectPeriod(el) {
    const period = el.dataset.period;

    // Show/hide custom date row
    const customRow = document.getElementById('capCustomDateRow');
    if (customRow) customRow.style.display = period === 'custom' ? 'block' : 'none';

    if (period === 'custom') return; // wait for Apply

    // Mark active
    document.querySelectorAll('.cap-period-opt').forEach(o => o.classList.remove('active'));
    el.classList.add('active');

    // Update button label
    const label = document.getElementById('capPeriodLabel');
    if (label) label.textContent = el.textContent;

    // Close dropdown
    const dd = document.getElementById('capPeriodDropdown');
    if (dd) dd.style.display = 'none';

    capPeriodState.period    = period;
    capPeriodState.customGte = null;
    capPeriodState.customLte = null;

    refreshCapAnalytics(period, null, null);
}

function applyCustomPeriod() {
    const fromInput = document.getElementById('capCustomFrom');
    const toInput   = document.getElementById('capCustomTo');
    if (!fromInput?.value || !toInput?.value) {
        alert('Please select both start and end dates.');
        return;
    }
    const gte = Math.floor(new Date(fromInput.value).getTime() / 1000);
    const lte = Math.floor(new Date(toInput.value + 'T23:59:59').getTime() / 1000);
    if (gte > lte) { alert('Start date must be before end date.'); return; }

    capPeriodState.period    = 'custom';
    capPeriodState.customGte = gte;
    capPeriodState.customLte = lte;

    // Mark active
    document.querySelectorAll('.cap-period-opt').forEach(o => o.classList.remove('active'));
    document.querySelector('[data-period="custom"]')?.classList.add('active');

    // Update label
    const label = document.getElementById('capPeriodLabel');
    const from  = fromInput.value;
    const to    = toInput.value;
    if (label) label.textContent = `${from} – ${to}`;

    const dd = document.getElementById('capPeriodDropdown');
    if (dd) dd.style.display = 'none';

    refreshCapAnalytics('custom', gte, lte);
}

async function refreshCapAnalytics(period, customGte, customLte) {
    const loadEl = document.getElementById('capPeriodLoading');
    if (loadEl) { loadEl.style.display = 'inline-flex'; loadEl.textContent = 'Updating…'; }

    try {
        const an = await api.getCaptivateAnalytics(period, customGte, customLte);

        // Merge updated analytics into cached data
        if (state.data.captivate) {
            state.data.captivate.analytics = { ...state.data.captivate.analytics, ...an };
        }

        const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        const dlData  = an.summary?.downloads        || {};
        const ulData  = an.summary?.uniqueListeners  || {};
        const avgData = an.summary?.averages         || {};

        // Summary cards
        setText('capDlToday',    formatNumber(dlData.today     || 0));
        setText('capDlYesterday',formatNumber(dlData.yesterday || 0));
        setText('capDl7',        formatNumber(dlData.last7     || 0));
        setText('capDl28',       formatNumber(dlData.last28    || 0));
        setText('capDl90',       formatNumber(dlData.last90    || 0));
        setText('capDlAllTime',  formatNumber(dlData.allTime   || 0));
        setText('capAvgDay',     formatNumber(avgData.perDay   || 0));
        setText('capAvgWeek',    formatNumber(avgData.perWeek  || 0));
        setText('capAvg28',      formatNumber(avgData.per28Days|| 0));
        setText('capAvg90',      formatNumber(avgData.per90Days|| 0));

        // Audience cards
        setText('capUlToday',    formatNumber(ulData.today     || 0));
        setText('capUlYesterday',formatNumber(ulData.yesterday || 0));
        setText('capUl7',        formatNumber(ulData.last7     || 0));
        setText('capUl28',       formatNumber(ulData.last28    || 0));
        setText('capUl90',       formatNumber(ulData.last90    || 0));
        setText('capUlAllTime',  formatNumber(ulData.allTime   || ulData.last90 || 0));

        // Update last-updated indicator
        setText('capLastUpdated', an.lastUpdated ? `Last updated: ${an.lastUpdated}` : '');

        // Update trend charts — update in-place if they exist, recreate if not
        const trend = an.engagement?.selectedTrend || [];
        const labels = trend.map(d => d.date);
        const dlValues = trend.map(d => d.downloads);
        const ulValues = trend.map(d => d.unique);

        _updateOrCreateCapChart('capDlTrendChart', labels, [
            { label: 'Downloads', data: dlValues, color: '#8B5CF6' }
        ]);
        _updateOrCreateCapChart('capAudienceTrendChart', labels, [
            { label: 'Unique Listeners', data: ulValues, color: '#8B5CF6' },
            { label: 'Downloads',        data: dlValues, color: '#C4B5FD' }
        ]);

        // vs-previous comparison row update (real prior-window data)
        _renderCapDeltaRow(dlData, period, an.summary?.previousPeriod);

        // Selected period hero card update
        _renderCapSelectedCard(dlData, ulData, period);

        // App breakdown (stable across periods — only re-render if new data present)
        if (an.apps?.length) _renderCapAppsChart(an.apps);

        // Geography is period-independent — use cached data if present
        const geo = state.data.captivate?.geography;
        if (geo?.length) _renderCapGeoSection(geo);

        // Re-rank top episodes by the refreshed period data
        capState.currentAnalytics = an;
        _renderTopEpisodesByPeriod(an);

        // Update episode download map with new period-aware data
        if (an.episodeTotals) {
            capState.episodeDownloads = { ...an.episodeTotals };
        } else {
            (an.topEpisodes || []).forEach(ep => { capState.episodeDownloads[ep.id] = ep.downloads; });
        }
        renderCapPage();

    } catch (err) {
        console.error('Failed to refresh analytics:', err);
    } finally {
        if (loadEl) loadEl.style.display = 'none';
    }
}

// ── Geography Breakdown ───────────────────────────────────────────────────────

/**
 * Render the top-countries bar list in the Audience tab.
 * geography: [{ country, downloads, percentage }] sorted descending
 */
function _renderCapGeoSection(geography) {
    const section = document.getElementById('capGeoSection');
    const body    = document.getElementById('capGeoBody');
    if (!section || !body) return;

    if (!geography || geography.length === 0) {
        section.style.display = 'none';
        return;
    }

    section.style.display = 'block';

    const total = geography.reduce((s, g) => s + g.downloads, 0);
    const top = geography.slice(0, 20);

    // Country flag helper (unicode regional indicators)
    const countryFlag = (name) => {
        // Map common country name variants to ISO-2 codes
        const lookup = {
            'united states': 'us', 'usa': 'us', 'united kingdom': 'gb', 'uk': 'gb',
            'canada': 'ca', 'australia': 'au', 'india': 'in', 'germany': 'de',
            'france': 'fr', 'brazil': 'br', 'netherlands': 'nl', 'sweden': 'se',
            'norway': 'no', 'denmark': 'dk', 'finland': 'fi', 'spain': 'es',
            'italy': 'it', 'ireland': 'ie', 'new zealand': 'nz', 'south africa': 'za',
            'singapore': 'sg', 'japan': 'jp', 'south korea': 'kr', 'mexico': 'mx',
            'philippines': 'ph', 'nigeria': 'ng', 'kenya': 'ke', 'ghana': 'gh',
        };
        const lower = (name || '').toLowerCase().trim();
        const code  = lookup[lower] || (lower.length === 2 ? lower : null);
        if (!code) return '';
        return String.fromCodePoint(...[...code.toUpperCase()].map(c => 0x1F1E0 + c.charCodeAt(0) - 65));
    };

    body.innerHTML = top.map((g, i) => {
        const pct   = total > 0 ? Math.round((g.downloads / total) * 100) : (g.percentage || 0);
        const flag  = countryFlag(g.country);
        const rank  = i < 3
            ? ['🥇','🥈','🥉'][i]
            : `<span style="font-weight:700;color:#94a3b8;font-size:12px;">#${i+1}</span>`;
        return `
        <div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid #f1f5f9;">
            <div style="width:28px;text-align:center;flex-shrink:0;">${rank}</div>
            <div style="flex:1;min-width:0;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                    <span style="font-size:13px;font-weight:500;color:#374151;">${flag ? flag + ' ' : ''}${g.country}</span>
                    <span style="font-size:12px;font-weight:700;color:#8B5CF6;white-space:nowrap;">${formatNumber(g.downloads)} <span style="font-weight:400;color:#94a3b8;">(${pct}%)</span></span>
                </div>
                <div style="height:5px;background:#f1f5f9;border-radius:3px;overflow:hidden;">
                    <div style="height:100%;width:${Math.min(pct, 100)}%;background:linear-gradient(90deg,#8B5CF6,#A78BFA);border-radius:3px;transition:width 0.4s ease;"></div>
                </div>
            </div>
        </div>`;
    }).join('');
}

// ── App / Client Breakdown Chart ─────────────────────────────────────────────

/**
 * Render the horizontal bar chart showing which podcast apps listeners use.
 * apps: [{ app, downloads, percentage }] sorted descending
 */
function _renderCapAppsChart(apps) {
    const section = document.getElementById('capAppsSection');
    if (!section) return;

    if (!apps || apps.length === 0) {
        section.style.display = 'none';
        return;
    }

    section.style.display = 'block';

    // Bucket very small apps into "Other" so the chart stays readable
    const threshold = 15;  // show top 15 individually
    const top   = apps.slice(0, threshold);
    const rest  = apps.slice(threshold);
    const otherDl = rest.reduce((s, a) => s + a.downloads, 0);
    if (otherDl > 0) top.push({ app: 'Other', downloads: otherDl, percentage: 0 });

    // App-specific colour hints (best-effort match on name substring)
    const appColors = {
        'apple':     '#8B5CF6',
        'spotify':   '#1DB954',
        'overcast':  '#FC7E0F',
        'pocket':    '#F43F5E',
        'castro':    '#00B4D8',
        'google':    '#4285F4',
        'amazon':    '#FF9900',
        'stitcher':  '#0087BE',
        'iheartradio': '#CC0001',
        'pandora':   '#3668FF',
        'castbox':   '#F0A500',
        'podbean':   '#5B9BD5',
        'other':     '#94a3b8',
    };

    const getColor = name => {
        const lower = (name || '').toLowerCase();
        for (const [key, color] of Object.entries(appColors)) {
            if (lower.includes(key)) return color;
        }
        return '#A78BFA';
    };

    const labels = top.map(a => a.app);
    const values = top.map(a => a.downloads);
    const colors = top.map(a => getColor(a.app));

    // Resize canvas container height based on item count
    const container = document.querySelector('#capAppsSection .chart-body');
    if (container) container.style.height = `${Math.max(180, top.length * 32 + 40)}px`;

    if (chartInstances['capAppsChart']) {
        chartInstances['capAppsChart'].destroy();
        delete chartInstances['capAppsChart'];
    }
    createHorizontalBarChart('capAppsChart', { labels, values, colors }, {
        plugins: {
            tooltip: {
                callbacks: {
                    label: ctx => {
                        const item = top[ctx.dataIndex];
                        const pct  = item?.percentage || Math.round((ctx.raw / values.reduce((s,v)=>s+v,0)) * 100);
                        return ` ${formatNumber(ctx.raw)} downloads (${pct}%)`;
                    }
                }
            }
        }
    });
}

// ── Selected Period Hero Card ─────────────────────────────────────────────────

/**
 * Populate the prominent "selected period" hero card at the top of the Summary tab.
 * dl:  an.summary.downloads object  (has .selected, .today, .last7 etc.)
 * ul:  an.summary.uniqueListeners object
 * period: capPeriodState.period string
 */
function _renderCapSelectedCard(dl, ul, period) {
    const card = document.getElementById('capSelectedPeriodCard');
    if (!card) return;

    const dlSel = dl.selected || 0;
    const ulSel = ul.selected || 0;

    // Always show the card — it gives the clearest "what happened in this window" answer
    card.style.display = 'block';

    const labelEl = document.getElementById('capSelectedPeriodLabel');
    if (labelEl) labelEl.textContent = PERIOD_LABELS[period] || period;

    const dlEl = document.getElementById('capSelectedDl');
    if (dlEl) dlEl.textContent = formatNumber(dlSel);

    const ulEl = document.getElementById('capSelectedUl');
    if (ulEl) ulEl.textContent = formatNumber(ulSel);

    // Downloads-per-listener ratio (only meaningful if both > 0)
    const ratioRow  = document.getElementById('capSelectedRatioPill');
    const ratioText = document.getElementById('capSelectedRatioText');
    if (ratioRow && ratioText) {
        if (dlSel > 0 && ulSel > 0) {
            const ratio = (dlSel / ulSel).toFixed(2);
            ratioText.textContent = `${ratio} downloads per unique listener · ${formatNumber(dlSel - ulSel)} repeat plays`;
            ratioRow.style.display = 'block';
        } else {
            ratioRow.style.display = 'none';
        }
    }

    // Also update the trend chart title to reflect the period
    const trendHeader = document.querySelector('#capTab-summary .chart-header h3');
    if (trendHeader) {
        trendHeader.textContent = `Downloads Over Time — ${PERIOD_LABELS[period] || period}`;
    }
}

// ── Delta Row: vs previous equivalent period ──────────────────────────────────

/**
 * Render the "vs previous period" comparison row under the download cards.
 * Uses actual prior-window data from the API (not approximations).
 * dl: an.summary.downloads  |  prevPeriod: an.summary.previousPeriod  |  period: capPeriodState.period
 */
function _renderCapDeltaRow(dl, period, prevPeriod) {
    const row  = document.getElementById('capDeltaRow');
    const grid = document.getElementById('capDeltaGrid');
    if (!row || !grid) return;

    const today     = dl.today     || 0;
    const yesterday = dl.yesterday || 0;
    const last7     = dl.last7     || 0;
    const last28    = dl.last28    || 0;
    const last90    = dl.last90    || 0;

    // Use real prior-window totals from API; fall back to yesterday for today comparison
    const prev7  = prevPeriod?.last7    ?? null;
    const prev28 = prevPeriod?.last28   ?? null;
    const prev90 = prevPeriod?.last90   ?? null;
    const prevSel = prevPeriod?.selected ?? null;

    const periodLabel = PERIOD_LABELS[period] || period;

    const metrics = [
        { label: 'Today vs Yesterday',      current: today,  prev: yesterday > 0 ? yesterday : null },
        { label: 'Last 7d vs prior 7d',     current: last7,  prev: prev7  },
        { label: 'Last 28d vs prior 28d',   current: last28, prev: prev28 },
        { label: 'Last 90d vs prior 90d',   current: last90, prev: prev90 },
    ];

    // If a custom/non-standard period is selected, add a selected-period comparison
    if (!['today','yesterday','last7','last28','last90','allTime'].includes(period) && prevSel !== null) {
        metrics.push({ label: `${periodLabel} vs prior`, current: dl.selected || 0, prev: prevSel });
    }

    const validMetrics = metrics.filter(m => m.prev !== null && (m.prev > 0 || m.current > 0));
    if (validMetrics.length === 0) { row.style.display = 'none'; return; }

    row.style.display = 'block';
    grid.innerHTML = validMetrics.map(m => {
        const pct = calcTrend(m.current, m.prev);
        const up  = pct !== null && pct >= 0;
        const badge = pct !== null
            ? `<span style="font-size:13px;font-weight:800;color:${up ? '#059669' : '#DC2626'};">${up ? '↑' : '↓'} ${Math.abs(pct).toFixed(1)}%</span>`
            : `<span style="font-size:13px;color:#94a3b8;">—</span>`;
        return `
            <div style="text-align:center;">
                <div style="font-size:11px;color:#94a3b8;font-weight:600;text-transform:uppercase;letter-spacing:0.3px;margin-bottom:4px;">${m.label}</div>
                ${badge}
                <div style="font-size:11px;color:#64748b;margin-top:2px;">${formatNumber(m.current)} vs ${formatNumber(m.prev ?? 0)}</div>
            </div>`;
    }).join('');
}

// ── Dynamic Season & Status Tabs ──────────────────────────────────────────────

/**
 * Build season tabs dynamically from seasonBreakdown object.
 * seasonBreakdown: { 'Season 1': 12, 'No Season': 3, ... }
 */
function _buildCapSeasonTabs(seasonBreakdown, allEpisodes) {
    const container = document.getElementById('capSeasonTabs');
    if (!container) return;

    const tabStyle    = (active) => `padding:10px 18px;border:none;background:none;font-size:13px;font-weight:${active?'600':'500'};cursor:pointer;color:${active?'#8B5CF6':'#64748b'};border-bottom:2px solid ${active?'#8B5CF6':'transparent'};margin-bottom:-2px;white-space:nowrap;`;

    // Derive seasons from episodes (sorted numerically)
    const seasonNums = [...new Set(allEpisodes.filter(ep => ep.season > 0).map(ep => ep.season))].sort((a,b) => a-b);
    const hasNoSeason = allEpisodes.some(ep => !ep.season || ep.season === 0);
    const hasFull     = allEpisodes.some(ep => ep.episodeType === 'full');
    const hasTrailer  = allEpisodes.some(ep => ep.episodeType === 'trailer');
    const hasBonus    = allEpisodes.some(ep => ep.episodeType === 'bonus');

    let html = `<button class="cap-tab active" data-tab="all" style="${tabStyle(true)}">All <span style="font-size:11px;color:#94a3b8;">(${allEpisodes.length})</span></button>`;

    seasonNums.forEach(sn => {
        const count = allEpisodes.filter(ep => ep.season === sn).length;
        html += `<button class="cap-tab" data-tab="season:${sn}" style="${tabStyle(false)}">Season ${sn} <span style="font-size:11px;color:#94a3b8;">(${count})</span></button>`;
    });
    if (hasNoSeason) {
        const count = allEpisodes.filter(ep => !ep.season).length;
        html += `<button class="cap-tab" data-tab="noseason" style="${tabStyle(false)}">No Season <span style="font-size:11px;color:#94a3b8;">(${count})</span></button>`;
    }
    if (hasFull) {
        const count = allEpisodes.filter(ep => ep.episodeType === 'full').length;
        html += `<button class="cap-tab" data-tab="full" style="${tabStyle(false)}">Full <span style="font-size:11px;color:#94a3b8;">(${count})</span></button>`;
    }
    if (hasTrailer) {
        const count = allEpisodes.filter(ep => ep.episodeType === 'trailer').length;
        html += `<button class="cap-tab" data-tab="trailer" style="${tabStyle(false)}">Trailers <span style="font-size:11px;color:#94a3b8;">(${count})</span></button>`;
    }
    if (hasBonus) {
        const count = allEpisodes.filter(ep => ep.episodeType === 'bonus').length;
        html += `<button class="cap-tab" data-tab="bonus" style="${tabStyle(false)}">Bonus <span style="font-size:11px;color:#94a3b8;">(${count})</span></button>`;
    }

    container.innerHTML = html;
    _attachCapTabListeners();
}

/**
 * Build status filter tabs (Published / Draft / Scheduled) from actual episode data.
 */
function _buildCapStatusTabs(allEpisodes) {
    const container = document.getElementById('capStatusTabs');
    if (!container) return;

    const statuses = [...new Set(allEpisodes.map(ep => ep.status || 'Unknown').filter(Boolean))];
    if (statuses.length <= 1) { container.innerHTML = ''; return; }

    const tabStyle = (active) => `padding:10px 14px;border:none;background:none;font-size:12px;font-weight:${active?'600':'500'};cursor:pointer;color:${active?'#8B5CF6':'#94a3b8'};border-bottom:2px solid ${active?'#8B5CF6':'transparent'};margin-bottom:-2px;white-space:nowrap;`;

    const statusColors = { Published: '#059669', Draft: '#D97706', Scheduled: '#2563EB', Unknown: '#6B7280' };

    let html = `<span style="width:1px;background:#e2e8f0;margin:4px 4px 6px;align-self:stretch;"></span>`;
    html += `<button class="cap-status-tab active" data-status="all" style="${tabStyle(true)}">All Status</button>`;
    statuses.forEach(s => {
        const count = allEpisodes.filter(ep => (ep.status || 'Unknown') === s).length;
        const dot = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${statusColors[s]||'#6B7280'};margin-right:4px;vertical-align:middle;"></span>`;
        html += `<button class="cap-status-tab" data-status="${s}" style="${tabStyle(false)}">${dot}${s} <span style="font-size:11px;color:#94a3b8;">(${count})</span></button>`;
    });

    container.innerHTML = html;
    _attachCapStatusTabListeners();
}

function _attachCapTabListeners() {
    document.querySelectorAll('.cap-tab').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.cap-tab').forEach(b => {
                b.style.color = '#64748b'; b.style.borderBottomColor = 'transparent'; b.style.fontWeight = '500';
            });
            btn.style.color = '#8B5CF6'; btn.style.borderBottomColor = '#8B5CF6'; btn.style.fontWeight = '600';
            capState.activeTab = btn.dataset.tab;
            capState.currentPage = 1;
            capApplyFilter();
        };
    });
}

function _attachCapStatusTabListeners() {
    document.querySelectorAll('.cap-status-tab').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.cap-status-tab').forEach(b => {
                b.style.color = '#94a3b8'; b.style.borderBottomColor = 'transparent'; b.style.fontWeight = '500';
            });
            btn.style.color = '#8B5CF6'; btn.style.borderBottomColor = '#8B5CF6'; btn.style.fontWeight = '600';
            capState.activeStatus = btn.dataset.status;
            capState.currentPage = 1;
            capApplyFilter();
        };
    });
}

// ── Top Episodes Re-rank by Period ────────────────────────────────────────────

/**
 * Re-render the top episodes table using the current analytics period data.
 * an: analytics object from captivateService.getAnalytics()
 */
function _renderTopEpisodesByPeriod(an) {
    const topEps = an.topEpisodes || [];
    const topTbody = document.getElementById('capTopEpisodesBody');
    if (!topTbody) return;

    const periodLabel = PERIOD_LABELS[capPeriodState.period] || capPeriodState.period;

    // Update the section header to reflect the current period
    const heading = document.getElementById('capTopEpisodesHeading');
    if (heading) heading.textContent = `Top Episodes by Downloads — ${periodLabel}`;

    if (topEps.length === 0) {
        topTbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#64748b;padding:1.5rem;">No download data for ${periodLabel}.</td></tr>`;
        return;
    }
    topTbody.innerHTML = topEps.map((ep, i) => {
        const pub = ep.publishedAt ? new Date(ep.publishedAt).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '--';
        return `<tr>
          <td style="color:#8B5CF6;font-weight:700;">${i + 1}</td>
          <td style="max-width:320px;">
            <div style="display:flex;align-items:center;gap:8px;">
              ${ep.artwork ? `<img src="${ep.artwork}" style="width:32px;height:32px;border-radius:5px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">` : ''}
              <span style="font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:260px;" title="${(ep.title||'').replace(/"/g,'&quot;')}">${ep.title || 'Untitled'}</span>
            </div>
          </td>
          <td style="font-size:13px;color:#64748b;white-space:nowrap;">${pub}</td>
          <td style="font-weight:700;color:#8B5CF6;">${formatNumber(ep.downloads)}</td>
        </tr>`;
    }).join('');
}

// Update chart data in-place (avoids canvas size=0 issue when tab is hidden),
// or create fresh if not yet initialised.
function _updateOrCreateCapChart(canvasId, labels, datasets) {
    const existing = chartInstances[canvasId];
    if (existing) {
        // Update data in-place — works even when the canvas tab is hidden
        existing.data.labels = labels;
        datasets.forEach((ds, i) => {
            if (existing.data.datasets[i]) {
                existing.data.datasets[i].data = ds.data;
                existing.data.datasets[i].label = ds.label;
            }
        });
        existing.update('none'); // 'none' = no animation, instant
    } else {
        // Chart doesn't exist yet — create it.
        // If the canvas is inside a hidden tab, temporarily make the parent visible,
        // create the chart, then hide it again.
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const hiddenParent = _findHiddenParent(canvas);
        if (hiddenParent) hiddenParent.style.display = 'block';

        createLineChart(canvasId, { labels, datasets });

        if (hiddenParent) hiddenParent.style.display = 'none';
    }
}

// Walk up DOM to find the nearest ancestor with display:none
function _findHiddenParent(el) {
    let node = el.parentElement;
    while (node && node !== document.body) {
        if (node.style.display === 'none') return node;
        node = node.parentElement;
    }
    return null;
}

// ── End Captivate Period Selector ──────────────────────────────────────────────

// ── YouTube Video Analytics Modal ─────────────────────────────────────────────

function openYouTubeModal(videoId, tableIndex) {
    const modal = document.getElementById('ytVideoModal');
    if (!modal) return;

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Destroy old charts
    ['ytModalRetentionChart','ytModalTrafficChart','ytModalDevicesChart','ytModalAgeChart','ytModalGenderChart'].forEach(id => {
        if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; }
    });

    // Reset
    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setText('ytModalTitle', 'Loading…');
    setText('ytModalSub', '');
    ['ytModalViews','ytModalLikes','ytModalComments','ytModalWatchTime','ytModalAvgDuration','ytModalRetentionPct']
        .forEach(id => setText(id, '--'));
    document.getElementById('ytModalThumb').style.display = 'none';
    document.getElementById('ytModalBody').style.display = 'none';
    document.getElementById('ytModalLoading').style.display = 'block';
    document.getElementById('ytModalError').style.display = 'none';
    document.getElementById('ytModalDetails').innerHTML = '';
    const sharesCard   = document.getElementById('ytModalSharesCard');
    const dislikesCard = document.getElementById('ytModalDislikesCard');
    const engPills     = document.getElementById('ytModalEngPills');
    const descEl       = document.getElementById('ytModalDescription');
    const tagsEl       = document.getElementById('ytModalTags');
    if (sharesCard)   sharesCard.style.display   = 'none';
    if (dislikesCard) dislikesCard.style.display = 'none';
    if (engPills)     { engPills.style.display   = 'none'; engPills.innerHTML = ''; }
    if (descEl)       descEl.style.display       = 'none';
    if (tagsEl)       { tagsEl.style.display     = 'none'; tagsEl.innerHTML   = ''; }

    // Pre-fill basic info from table data if available
    const video = state.posts.youtube[tableIndex];
    if (video) {
        setText('ytModalTitle', video.title || video.snippet?.title || 'Video Analytics');
        const thumb = document.getElementById('ytModalThumb');
        const thumbUrl = video.thumbnail || video.snippet?.thumbnails?.medium?.url || video.snippet?.thumbnails?.default?.url;
        if (thumb && thumbUrl) { thumb.src = thumbUrl; thumb.style.display = 'block'; }
    }

    if (!videoId) {
        document.getElementById('ytModalLoading').style.display = 'none';
        document.getElementById('ytModalError').style.display = 'block';
        document.getElementById('ytModalError').textContent = 'No video ID available.';
        return;
    }

    // Fetch analytics + retention in parallel
    // For video-level analytics use the video's publish date as start so we capture all-time data
    const { endDate } = platformPeriodState.youtube;
    const videoPublishedAt = video?.publishedAt || video?.snippet?.publishedAt;
    const videoStart = videoPublishedAt
        ? videoPublishedAt.split('T')[0]
        : platformPeriodState.youtube.startDate;
    const videoEnd = endDate || new Date().toISOString().split('T')[0];

    Promise.all([
        api.getYouTubeVideoAnalytics(videoId, videoStart, videoEnd).catch(() => null),
        api.getYouTubeRetention(videoId).catch(() => null),
        api.getYouTubeTrafficSources(videoStart, videoEnd, videoId).catch(() => null),
        api.getYouTubeDevices(videoStart, videoEnd).catch(() => null),
        api.getYouTubeDemographics(videoStart, videoEnd).catch(() => null),
    ]).then(([analytics, retention, traffic, devices, demographics]) => {
        document.getElementById('ytModalLoading').style.display = 'none';
        populateYouTubeModal(video, analytics, retention, traffic, devices, demographics);
        document.getElementById('ytModalBody').style.display = 'block';
    }).catch(err => {
        document.getElementById('ytModalLoading').style.display = 'none';
        const errEl = document.getElementById('ytModalError');
        errEl.style.display = 'block';
        errEl.textContent = 'Failed to load video analytics: ' + err.message;
    });
}

function closeYouTubeModal() {
    const modal = document.getElementById('ytVideoModal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
}

function populateYouTubeModal(video, analytics, retention, traffic, devices, demographics) {
    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

    // Title / subtitle
    const title = video?.title || video?.snippet?.title || 'Video Analytics';
    setText('ytModalTitle', title);

    const pubDate = video?.publishedAt || video?.snippet?.publishedAt;
    const pubStr  = pubDate ? new Date(pubDate).toLocaleDateString('en-IN', { day:'2-digit', month:'long', year:'numeric' }) : '';
    setText('ytModalSub', pubStr ? `Published ${pubStr}` : '');

    const thumb = document.getElementById('ytModalThumb');
    const thumbUrl = video?.thumbnail || video?.snippet?.thumbnails?.medium?.url;
    if (thumb && thumbUrl) { thumb.src = thumbUrl; thumb.style.display = 'block'; }

    // Key metrics — analytics may be nested under .metrics (route wraps it)
    const an = analytics?.metrics || analytics || {};
    // Fallback chain: analytics API → normalized stats (views/likes/comments) → raw YT API stats (viewCount etc)
    const views       = an.views       || video?.statistics?.views    || video?.statistics?.viewCount    || video?.views    || 0;
    const likes       = an.likes       || video?.statistics?.likes    || video?.statistics?.likeCount    || video?.likes    || 0;
    const comments    = an.comments    || video?.statistics?.comments || video?.statistics?.commentCount || video?.comments || 0;
    const watchMins   = an.estimatedMinutesWatched || 0;
    const avgDuration = an.averageViewDuration || 0;
    const retentionPct = an.averageViewPercentage || 0;

    // Determine if Analytics API returned any data at all for this video
    const analyticsAvailable = watchMins > 0 || avgDuration > 0 || retentionPct > 0;
    const noAnalyticsMsg = 'N/A'; // YouTube Analytics requires minimum views threshold

    setText('ytModalViews',       formatNumber(views));
    setText('ytModalLikes',       formatNumber(likes));
    setText('ytModalComments',    formatNumber(comments));
    setText('ytModalWatchTime',   watchMins > 0 ? formatNumber(Math.round(watchMins / 60)) : noAnalyticsMsg);
    setText('ytModalAvgDuration', avgDuration > 0 ? formatDuration(avgDuration) : noAnalyticsMsg);
    setText('ytModalRetentionPct', retentionPct ? formatPercentage(retentionPct) : noAnalyticsMsg);

    // Show a tooltip/note if Analytics API data is unavailable for this video
    if (!analyticsAvailable) {
        const analyticsNote = document.getElementById('ytModalAnalyticsNote');
        if (analyticsNote) {
            analyticsNote.style.display = 'block';
            analyticsNote.textContent = '⚠️ Watch time, avg duration & retention require a minimum view count threshold in the YouTube Analytics API. These will populate once the video accumulates more views.';
        }
    } else {
        const analyticsNote = document.getElementById('ytModalAnalyticsNote');
        if (analyticsNote) analyticsNote.style.display = 'none';
    }

    // Shares + dislikes cards (shown only if data present)
    const sharesEl   = document.getElementById('ytModalSharesCard');
    const dislikesEl = document.getElementById('ytModalDislikesCard');
    if (an.shares > 0 && sharesEl)   { sharesEl.style.display = 'block';   setText('ytModalShares',   formatNumber(an.shares));   }
    if (an.dislikes > 0 && dislikesEl) { dislikesEl.style.display = 'block'; setText('ytModalDislikes', formatNumber(an.dislikes)); }

    // Retention curve — backend returns { videoId, retention: [{timeRatio, audienceWatchRatio, relativePerformance}] }
    const retData = retention?.retention || [];
    const retSection = document.getElementById('ytModalRetentionSection');
    if (Array.isArray(retData) && retData.length > 0) {
        if (retSection) retSection.style.display = 'block';
        const labels = retData.map((_, i) => `${Math.round(i / retData.length * 100)}%`);
        const values = retData.map(r => typeof r === 'object' ? (r.audienceWatchRatio || 0) * 100 : r);
        const hasRelative = retData.some(r => typeof r === 'object' && r.relativePerformance != null);
        const relValues = hasRelative
            ? retData.map(r => typeof r === 'object' ? (r.relativePerformance || 0) * 100 : null)
            : [];
        const retDatasets = [{ label: 'Your Retention %', data: values, color: '#EF4444', fill: true }];
        if (relValues.length > 0) {
            retDatasets.push({ label: 'vs Similar Videos', data: relValues, color: '#8B5CF6', fill: false });
        }
        createLineChart('ytModalRetentionChart', { labels, datasets: retDatasets });
    } else if (retSection) {
        retSection.style.display = 'none';
    }

    // Traffic sources — field is .trafficSource (not .source)
    const trafficSources = traffic?.trafficSources || [];
    const trafficSection = document.getElementById('ytModalTrafficSection');
    if (Array.isArray(trafficSources) && trafficSources.length > 0) {
        if (trafficSection) trafficSection.style.display = 'block';
        createDoughnutChart('ytModalTrafficChart', {
            labels: trafficSources.slice(0, 6).map(s => _fmtTrafficSource(s.trafficSource || s.source || s.name || 'Unknown')),
            values: trafficSources.slice(0, 6).map(s => s.views || 0),
            colors: chartColors.palette
        });
    } else if (trafficSection) {
        trafficSection.style.display = 'none';
    }

    // Devices — field is .device (not .deviceType)
    const deviceData = devices?.devices || [];
    const devSection = document.getElementById('ytModalDevicesSection');
    if (Array.isArray(deviceData) && deviceData.length > 0) {
        if (devSection) devSection.style.display = 'block';
        createDoughnutChart('ytModalDevicesChart', {
            labels: deviceData.map(d => d.device || d.deviceType || d.name || 'Unknown'),
            values: deviceData.map(d => d.views || 0),
            colors: [chartColors.palette[2], chartColors.palette[0], chartColors.palette[3], chartColors.palette[4]]
        });
    } else if (devSection) {
        devSection.style.display = 'none';
    }

    // ── Subs / Playlist / Card / End Screen metrics (from analytics) ───────────
    const subsGained  = an.subscribersGained || 0;
    const subsLost    = an.subscribersLost   || 0;
    const addedPl     = an.videosAddedToPlaylists    || 0;
    const removedPl   = an.videosRemovedFromPlaylists || 0;
    const cardClicks  = an.cardClicks        || 0;
    const cardImpr    = an.cardImpressions   || 0;
    const esClicks    = an.endscreenClicks   || 0;
    const esImpr      = an.endscreenImpressions || 0;
    const cardCTR     = cardImpr  > 0 ? ((cardClicks / cardImpr)  * 100).toFixed(1) : null;
    const esCTR       = esImpr    > 0 ? ((esClicks   / esImpr)    * 100).toFixed(1) : null;

    // ── Engagement insight pills ─────────────────────────────────────────────
    const pillsEl = document.getElementById('ytModalEngPills');
    if (pillsEl) {
        const engRate   = views > 0 ? ((likes + comments) / views * 100).toFixed(2) : null;
        const likeRate  = views > 0 ? (likes   / views * 100).toFixed(2) : null;
        const cmtRate   = views > 0 ? (comments / views * 100).toFixed(2) : null;
        const pills = [
            engRate  ? { label: 'Engagement Rate', value: engRate  + '%', color: '#EF4444' } : null,
            likeRate ? { label: 'Like Rate',        value: likeRate + '%', color: '#F59E0B' } : null,
            cmtRate  ? { label: 'Comment Rate',     value: cmtRate  + '%', color: '#8B5CF6' } : null,
            cardCTR  ? { label: 'Card CTR',         value: cardCTR  + '%', color: '#3B82F6' } : null,
            esCTR    ? { label: 'End Screen CTR',   value: esCTR    + '%', color: '#10B981' } : null,
            subsGained > 0 ? { label: 'Subs Gained', value: '+' + formatNumber(subsGained), color: '#059669' } : null,
            addedPl   > 0 ? { label: 'Added to Playlists', value: formatNumber(addedPl), color: '#6366F1' } : null,
        ].filter(Boolean);
        if (pills.length > 0) {
            pillsEl.style.display = 'flex';
            pillsEl.innerHTML = pills.map(p =>
                `<div style="padding:8px 14px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;text-align:center;">
                    <div style="font-size:15px;font-weight:700;color:${p.color};">${p.value}</div>
                    <div style="font-size:11px;color:#64748b;margin-top:2px;">${p.label}</div>
                </div>`
            ).join('');
        } else {
            pillsEl.style.display = 'none';
        }
    }

    // ── Description ─────────────────────────────────────────────────────────
    const descEl = document.getElementById('ytModalDescription');
    if (descEl) {
        const desc = video?.description;
        if (desc) {
            descEl.style.display = 'block';
            descEl.querySelector('#ytModalDescText').textContent = desc;
        } else {
            descEl.style.display = 'none';
        }
    }

    // ── Tags ─────────────────────────────────────────────────────────────────
    const tagsEl = document.getElementById('ytModalTags');
    if (tagsEl) {
        const tags = video?.tags || [];
        if (tags.length > 0) {
            tagsEl.style.display = 'flex';
            tagsEl.innerHTML = tags.slice(0, 15).map(t =>
                `<span style="padding:3px 8px;background:#f1f5f9;border-radius:4px;font-size:11px;color:#475569;">${t}</span>`
            ).join('');
        } else {
            tagsEl.style.display = 'none';
        }
    }

    // ── Full details grid ────────────────────────────────────────────────────
    const detEl = document.getElementById('ytModalDetails');
    if (detEl) {
        const dur = formatIsoDuration(video?.duration || video?.contentDetails?.duration);
        const def = video?.definition ? (video.definition === 'hd' ? 'HD' : 'SD') : null;
        const hasCaption = video?.caption === 'true' ? 'Yes' : video?.caption === 'false' ? 'No' : null;

        const details = [
            ['Duration',     dur],
            ['Published',    pubStr || '--'],
            ['Views',        formatNumber(views)],
            ['Watch Hours',  watchMins > 0 ? formatNumber(Math.round(watchMins / 60)) : '--'],
            ['Likes',        formatNumber(likes)],
            an.dislikes  > 0 ? ['Dislikes',    formatNumber(an.dislikes)] : null,
            ['Comments',     formatNumber(comments)],
            an.shares    > 0 ? ['Shares',      formatNumber(an.shares)]   : null,
            subsGained   > 0 ? ['Subs Gained', '+' + formatNumber(subsGained)] : null,
            subsLost     > 0 ? ['Subs Lost',   '-' + formatNumber(subsLost)]   : null,
            retentionPct > 0 ? ['Avg Retention', formatPercentage(retentionPct)] : null,
            cardClicks   > 0 ? ['Card Clicks',   formatNumber(cardClicks) + (cardCTR ? ` (${cardCTR}% CTR)` : '')] : null,
            esClicks     > 0 ? ['End Screen Clicks', formatNumber(esClicks) + (esCTR ? ` (${esCTR}% CTR)` : '')] : null,
            addedPl      > 0 ? ['Added to Playlists', formatNumber(addedPl)] : null,
            def              ? ['Quality',     def]         : null,
            hasCaption       ? ['Captions',    hasCaption]  : null,
        ].filter(Boolean);

        detEl.style.gridTemplateColumns = '1fr 1fr';
        detEl.innerHTML = details.map(([label, val]) =>
            `<div><span style="font-weight:600;color:#374151;">${label}:</span> <span style="color:#4b5563;">${val}</span></div>`
        ).join('');

        const videoId = video?.id || video?.videoId;
        if (videoId) {
            detEl.innerHTML += `<div style="grid-column:span 2;margin-top:12px;">
                <a href="https://youtube.com/watch?v=${videoId}" target="_blank"
                   style="display:inline-flex;align-items:center;gap:6px;background:#EF4444;color:#fff;padding:8px 18px;border-radius:8px;font-size:13px;font-weight:600;text-decoration:none;">
                   ▶ Watch on YouTube
                </a>
            </div>`;
        }
    }

    // ── Demographics in modal ─────────────────────────────────────────────────
    const modalDemoSection = document.getElementById('ytModalDemographicsSection');
    const demData = demographics?.demographics || demographics || null;
    if (modalDemoSection && demData) {
        const ageGroups = demData.ageGroups || [];
        const gender    = demData.gender    || {};
        if (ageGroups.length > 0 || gender.male) {
            modalDemoSection.style.display = 'block';
            if (ageGroups.length > 0) {
                createHorizontalBarChart('ytModalAgeChart', {
                    labels: ageGroups.map(a => (a.age || '').replace('age', '').replace('_', '–')),
                    values: ageGroups.map(a => parseFloat(a.percentage).toFixed(1)),
                    colors: '#8B5CF6'
                });
            }
            if (gender.male || gender.female) {
                const gLabels = [], gValues = [], gColors = [];
                if (gender.male)   { gLabels.push('Male');   gValues.push(parseFloat(gender.male).toFixed(1));   gColors.push('#3B82F6'); }
                if (gender.female) { gLabels.push('Female'); gValues.push(parseFloat(gender.female).toFixed(1)); gColors.push('#EC4899'); }
                if (gender.other)  { gLabels.push('Other');  gValues.push(parseFloat(gender.other).toFixed(1));  gColors.push('#94a3b8'); }
                createDoughnutChart('ytModalGenderChart', { labels: gLabels, values: gValues, colors: gColors });
            }
        } else {
            // No demographic data available for this channel yet
            modalDemoSection.style.display = 'block';
            modalDemoSection.innerHTML = `<div style="padding:16px;text-align:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;color:#64748b;font-size:13px;">
                📊 Demographic data not yet available — YouTube requires a minimum subscriber &amp; watch time threshold.
            </div>`;
        }
    } else if (modalDemoSection) {
        modalDemoSection.style.display = 'none';
    }
}

// ── End YouTube Video Analytics Modal ─────────────────────────────────────────

function updateTwitterSection(data, demographics, tweets) {
    if (!data) return;

    // Profile info
    document.getElementById('twUsername').textContent = '@' + (data.username || 'username');
    document.getElementById('twFollowers').textContent = formatNumber(data.followers || 0) + ' Followers';

    // Metrics cards
    const metricsContainer = document.getElementById('twMetricsCards');
    metricsContainer.innerHTML = `
        <div class="metric-card">
            <div class="metric-body">
                <div class="metric-value">${formatNumber(data.impressions || 0)}</div>
                <div class="metric-label">Impressions</div>
            </div>
            <div class="metric-footer">
                <span class="metric-change positive">Total views</span>
            </div>
        </div>
        <div class="metric-card">
            <div class="metric-body">
                <div class="metric-value">${formatNumber(data.likes || 0)}</div>
                <div class="metric-label">Likes</div>
            </div>
        </div>
        <div class="metric-card">
            <div class="metric-body">
                <div class="metric-value">${formatNumber(data.retweets || 0)}</div>
                <div class="metric-label">Retweets</div>
            </div>
        </div>
        <div class="metric-card">
            <div class="metric-body">
                <div class="metric-value">${data.engagementRate || 0}%</div>
                <div class="metric-label">Engagement Rate</div>
            </div>
        </div>
    `;

    // Charts
    if (data.engagementTrend && Array.isArray(data.engagementTrend)) {
        createLineChart('twEngagementChart', {
            labels: data.engagementTrend.map(d => d.date || d.label),
            datasets: [{
                label: 'Engagement',
                data: data.engagementTrend.map(d => d.value || d.count || 0),
                color: chartColors.twitter
            }]
        });
    } else {
        const twChartContainer = document.getElementById('twEngagementChart')?.parentElement;
        if (twChartContainer) twChartContainer.style.display = 'none';
    }

    createBarChart('twPerformanceChart', {
        labels: ['Likes', 'Retweets', 'Replies', 'Quotes', 'Bookmarks'],
        datasets: [{
            label: 'Count',
            data: [
                data.likes || 0,
                data.retweets || 0,
                data.replies || 0,
                data.quotes || 0,
                data.bookmarks || 0
            ],
            colors: chartColors.twitter
        }]
    });

    // Update tweets table
    updateTweetsTable(tweets?.tweets || []);
}

function updateTweetsTable(tweets) {
    const table = document.getElementById('twTweetsTable');
    if (!table) return;

    // Store tweets for later reference
    state.posts.twitter = tweets;

    const tbody = table.querySelector('tbody');
    tbody.innerHTML = tweets.slice(0, 10).map((tweet, index) => {
        const metrics = tweet.metrics || {};
        const engagementRate = metrics.impressions > 0
            ? (((metrics.likes || 0) + (metrics.retweets || 0) + (metrics.replies || 0)) / metrics.impressions * 100).toFixed(2)
            : '0.00';

        return `
        <tr data-index="${index}" data-platform="twitter" onclick="openPostDetail(state.posts.twitter[${index}], 'twitter')" title="Click to view details">
          <td>${(tweet.text || 'Tweet').substring(0, 50)}...</td>
          <td>${formatNumber(metrics.impressions || 0)}</td>
          <td>${formatNumber(metrics.likes || 0)}</td>
          <td>${formatNumber(metrics.retweets || 0)}</td>
          <td>${formatNumber(metrics.replies || 0)}</td>
          <td>${engagementRate}%</td>
        </tr>
      `;
    }).join('');
}


// ========================================
// UI Updates
// ========================================

function updateOverviewSection() {
    const { instagram, facebook, linkedin, youtube, captivate } = state.data;
    const prev = state.previous;

    // ── Instagram card ──
    const igFollowers = instagram?.followers || instagram?.account?.followers_count || 0;
    const igEngagement = instagram?.insights?.engagement || instagram?.insights?.total_interactions || 0;
    document.getElementById('igFollowers').textContent = formatNumber(igFollowers);
    document.getElementById('igEngagement').textContent = formatNumber(igEngagement) + ' engagement';
    setTrend('igEngagement', igFollowers,
        prev.instagram?.followers || prev.instagram?.account?.followers_count);

    // ── Facebook card ──
    const fbFollowers = facebook?.followers || facebook?.page?.fan_count || 0;
    const fbReach = facebook?.insights?.pageReach || facebook?.insights?.page_impressions_unique || 0;
    document.getElementById('fbFollowers').textContent = formatNumber(fbFollowers);
    document.getElementById('fbReach').textContent = formatNumber(fbReach) + ' reach';
    setTrend('fbReach', fbFollowers,
        prev.facebook?.followers || prev.facebook?.page?.fan_count);

    // ── LinkedIn card ──
    const liFollowers = linkedin?.followers || 0;
    const liViews = linkedin?.pageViews?.total || 0;
    document.getElementById('liFollowers').textContent = formatNumber(liFollowers);
    document.getElementById('liImpressions').textContent = formatNumber(liViews) + ' page views';
    setTrend('liImpressions', liFollowers,
        prev.linkedin?.followers);

    // ── YouTube card ──
    const ytSubs = youtube?.statistics?.subscribers || 0;
    const ytViews = youtube?.analytics?.views || youtube?.statistics?.totalViews || 0;
    document.getElementById('ytSubscribers').textContent = formatNumber(ytSubs);
    document.getElementById('ytViews').textContent = formatNumber(ytViews) + ' views';
    setTrend('ytViews', ytViews,
        prev.youtube?.analytics?.views || prev.youtube?.statistics?.totalViews);

    // ── Captivate / Podcast card ──
    const capStats = captivate?.stats || {};
    const capShow = captivate?.show || {};
    const capEps = captivate?.episodes || [];
    const capDl = captivate?.analytics?.summary?.downloads?.last28 || capStats.totalDownloads || 0;
    document.getElementById('capDownloads').textContent = formatNumber(capDl);
    document.getElementById('capEpisodes').textContent = formatNumber(capShow.episodeCount || capEps.length || 0) + ' episodes';

    // ── Twitter overview card ──
    const twitter = state.data.twitter;
    const twFollOvEl = document.getElementById('twFollowersOverview');
    const twEngOvEl = document.getElementById('twEngagementOverview');
    if (twFollOvEl) twFollOvEl.textContent = formatNumber(twitter?.followers || 0);
    if (twEngOvEl) {
        twEngOvEl.textContent = (twitter?.engagementRate || 0) + '% engagement';
        setTrend('twEngagementOverview', twitter?.followers || 0,
            prev.twitter?.followers);
    }

    // Create overview charts
    createOverviewCharts();
}

function createOverviewCharts() {
    // Platform distribution
    createDoughnutChart('platformDistChart', {
        labels: ['Instagram', 'Facebook', 'LinkedIn', 'YouTube', 'X (Twitter)', 'Podcast'],
        values: [
            state.data.instagram?.followers || 0,
            state.data.facebook?.followers || state.data.facebook?.page?.fan_count || 0,
            state.data.linkedin?.followers || 0,
            state.data.youtube?.statistics?.subscribers || 0,
            state.data.twitter?.followers || 0,
            state.data.captivate?.stats?.totalDownloads || 0
        ],
        colors: [chartColors.instagram, chartColors.facebook, chartColors.linkedin, chartColors.youtube, chartColors.twitter, '#8B5CF6']
    });

    // Engagement trends (hidden if no data)
    if (state.data.engagementTrends) {
        createLineChart('engagementChart', {
            labels: state.data.engagementTrends.labels || [],
            datasets: state.data.engagementTrends.datasets || []
        });
    } else {
        const chartContainer = document.getElementById('engagementChart')?.parentElement;
        if (chartContainer) chartContainer.style.display = 'none';

        // Show "No data" message
        const noDataMsg = document.createElement('div');
        noDataMsg.className = 'no-data-message';
        noDataMsg.textContent = 'Not enough data for engagement trends';
        noDataMsg.style.textAlign = 'center';
        noDataMsg.style.padding = '2rem';
        noDataMsg.style.color = '#64748b';

        const parent = document.getElementById('engagementChart')?.parentElement?.parentElement;
        if (parent) parent.appendChild(noDataMsg);
    }

    // Age distribution (hidden if no data)
    const ageData = state.data.instagram?.demographics?.ageGroups || [];
    if (ageData.length > 0) {
        createBarChart('ageDistChart', {
            labels: ageData.map(d => d.range || d.age),
            datasets: [{
                label: 'Percentage',
                data: ageData.map(d => d.percentage),
                colors: chartColors.orange
            }]
        });
    } else {
        const chartContainer = document.getElementById('ageDistChart')?.parentElement;
        if (chartContainer) chartContainer.style.display = 'none';
    }

    // Top locations (hidden if no data)
    const locationData = state.data.locations || [];
    if (locationData.length > 0) {
        createHorizontalBarChart('locationsChart', {
            labels: locationData.slice(0, 5).map(l => l.name),
            values: locationData.slice(0, 5).map(l => l.value)
        });
    } else {
        const chartContainer = document.getElementById('locationsChart')?.parentElement;
        if (chartContainer) chartContainer.style.display = 'none';
    }

    // Gender breakdown (hidden if no data)
    const genderData = state.data.gender || null;
    if (genderData) {
        createDoughnutChart('genderChart', {
            labels: ['Male', 'Female', 'Other'],
            values: [genderData.male || 0, genderData.female || 0, genderData.other || 0],
            colors: [chartColors.facebook, chartColors.instagram, chartColors.twitter]
        });
    } else {
        const chartContainer = document.getElementById('genderChart')?.parentElement;
        if (chartContainer) chartContainer.style.display = 'none';
    }
}

function updateInstagramSection(data, demographics, media, reels, stories) {
    const prev = state.previous.instagram?.insights || {};
    // Update metrics
    const igReach = data?.insights?.reach || 0;
    const igImpr  = data?.insights?.views || data?.insights?.impressions || 0;   // 'views' replaced 'impressions' in v22+
    const igProf  = data?.insights?.profile_views || data?.insights?.profileViews || 0;
    const igWeb   = data?.insights?.website_clicks || data?.insights?.websiteClicks || 0;
    const igNewFol = data?.insights?.follower_count || 0;
    document.getElementById('igReach').textContent          = formatNumber(igReach);
    document.getElementById('igImpressions').textContent    = formatNumber(igImpr);
    document.getElementById('igProfileViews').textContent   = formatNumber(igProf);
    document.getElementById('igWebsiteClicks').textContent  = formatNumber(igWeb);
    const igNewFollEl = document.getElementById('igNewFollowers');
    if (igNewFollEl) igNewFollEl.textContent = formatNumber(igNewFol);
    setMetricTrend('igReach',          igReach, prev.reach         || prev.page_impressions_unique);
    setMetricTrend('igImpressions',    igImpr,  prev.impressions   || prev.page_impressions);
    setMetricTrend('igProfileViews',   igProf,  prev.profile_views || prev.profileViews);
    setMetricTrend('igWebsiteClicks',  igWeb,   prev.website_clicks || prev.websiteClicks);

    // Engagement breakdown chart — aggregate from media posts (not account insights)
    const posts = media?.media || data?.recentPosts || [];
    const aggLikes    = posts.reduce((s, p) => s + (p.like_count    || p.insights?.likes    || 0), 0);
    const aggComments = posts.reduce((s, p) => s + (p.comments_count || p.insights?.comments || 0), 0);
    const aggSaved    = posts.reduce((s, p) => s + (p.insights?.saved  || 0), 0);
    const aggShares   = posts.reduce((s, p) => s + (p.insights?.shares || 0), 0);

    createBarChart('igPostsChart', {
        labels: ['Likes', 'Comments', 'Saves', 'Shares'],
        datasets: [{
            label: 'Engagement',
            data: [aggLikes, aggComments, aggSaved, aggShares],
            colors: chartColors.instagram
        }]
    });

    // Story navigation chart (hidden if no data)
    if (data?.storyNavigation) {
        createDoughnutChart('igStoryNavChart', {
            labels: ['Forward', 'Back', 'Exit', 'Next Story'],
            values: [
                data.storyNavigation.forward   || 0,
                data.storyNavigation.back      || 0,
                data.storyNavigation.exits     || 0,
                data.storyNavigation.nextStory || 0
            ],
            colors: [chartColors.palette[5], chartColors.palette[1], chartColors.palette[3], chartColors.palette[4]]
        });
    } else {
        const chartContainer = document.getElementById('igStoryNavChart')?.parentElement;
        if (chartContainer) chartContainer.style.display = 'none';
    }

    // Update posts table
    updatePostsTable('igPostsTable', posts);

    // Render reels and stories tabs
    _renderIgReelsTab(reels);
    _renderIgStoriesTab(stories);
    _renderIgAudienceTab(demographics);

    // Wire up Instagram tab switching
    document.querySelectorAll('.ig-tab').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.ig-tab').forEach(b => {
                b.style.color = '#64748b'; b.style.borderBottomColor = 'transparent'; b.style.fontWeight = '500';
            });
            btn.style.color = '#E4405F'; btn.style.borderBottomColor = '#E4405F'; btn.style.fontWeight = '600';
            ['posts', 'reels', 'stories', 'audience'].forEach(t => {
                const el = document.getElementById('igTab-' + t);
                if (el) el.style.display = btn.dataset.tab === t ? 'block' : 'none';
            });
            // Resize charts that may have been rendered while hidden
            ['igPostsChart','igStoryNavChart','igAgeChart','igGenderChart','igCitiesChart','igCountriesChart'].forEach(id => {
                if (chartInstances[id]) chartInstances[id].resize();
            });
            // Fetch audience demographics on demand
            if (btn.dataset.tab === 'audience' && !demographics) {
                api.getInstagramDemographics().then(d => _renderIgAudienceTab(d)).catch(() => _renderIgAudienceTab(null));
            }
        };
    });
}

// Sort state for IG Reels, Stories, FB Posts, FB Videos tables
const igReelsSort   = { col: 'likes',     dir: 'desc' };
const igStoriesSort = { col: 'reach',     dir: 'desc' };
const fbPostsSort   = { col: 'reactions', dir: 'desc' };
const fbVideosSort  = { col: 'views',     dir: 'desc' };

// Pagination state for tables
const _tablePage = {};
const PAGE_SIZE = 10;

function _renderPagination(containerId, total, current, onPage) {
    const totalPages = Math.ceil(total / PAGE_SIZE);
    const el = document.getElementById(containerId);
    if (!el) return;
    if (totalPages <= 1) { el.innerHTML = ''; return; }

    const pages = [];
    // Always show first, last, current ±1
    const show = new Set([1, totalPages, current, current-1, current+1].filter(p => p >= 1 && p <= totalPages));
    const sorted = [...show].sort((a,b) => a-b);

    let html = '<div style="display:flex;align-items:center;gap:6px;padding:12px 0;justify-content:center;flex-wrap:wrap;">';
    html += `<button onclick="${onPage}(${current-1})" ${current===1?'disabled':''} style="padding:5px 10px;border:1px solid #e2e8f0;border-radius:6px;cursor:pointer;background:#fff;font-size:12px;${current===1?'opacity:0.4;cursor:default;':''}">‹</button>`;

    let prev = 0;
    for (const p of sorted) {
        if (p - prev > 1) html += '<span style="color:#94a3b8;font-size:12px;">…</span>';
        const active = p === current;
        html += `<button onclick="${onPage}(${p})" style="padding:5px 10px;border:1px solid ${active?'#6366f1':'#e2e8f0'};border-radius:6px;cursor:pointer;background:${active?'#6366f1':'#fff'};color:${active?'#fff':'#374151'};font-weight:${active?'700':'400'};font-size:12px;">${p}</button>`;
        prev = p;
    }

    html += `<button onclick="${onPage}(${current+1})" ${current===totalPages?'disabled':''} style="padding:5px 10px;border:1px solid #e2e8f0;border-radius:6px;cursor:pointer;background:#fff;font-size:12px;${current===totalPages?'opacity:0.4;cursor:default;':''}">›</button>`;
    html += `<span style="color:#64748b;font-size:11px;margin-left:4px;">${total} total</span>`;
    html += '</div>';
    el.innerHTML = html;
}

function _bindTableSort(tableId, sortState, renderFn, dataStore, pageKey) {
    const thead = document.querySelector(`#${tableId} thead tr`);
    if (!thead || thead.dataset.sortBound) return;
    thead.dataset.sortBound = '1';
    thead.querySelectorAll('th[data-sort]').forEach(th => {
        th.addEventListener('click', () => {
            const col = th.dataset.sort;
            if (sortState.col === col) {
                sortState.dir = sortState.dir === 'desc' ? 'asc' : 'desc';
            } else {
                sortState.col = col;
                sortState.dir = 'desc';
            }
            if (pageKey) _tablePage[pageKey] = 1;
            thead.querySelectorAll('th[data-sort]').forEach(t => t.querySelector('.sort-ind')?.remove());
            const ind = document.createElement('span');
            ind.className = 'sort-ind';
            ind.style.cssText = 'margin-left:4px;font-size:10px;';
            ind.textContent = sortState.dir === 'desc' ? '▼' : '▲';
            th.appendChild(ind);
            renderFn(dataStore.data);
        });
    });
}

function _sortList(list, col, dir) {
    const d = dir === 'desc' ? -1 : 1;
    return [...list].sort((a, b) => {
        let va, vb;
        switch (col) {
            case 'likes':         va = a.like_count||a.likes||0;                          vb = b.like_count||b.likes||0;                          break;
            case 'comments':      va = a.comments_count||a.comments?.summary?.total_count||(typeof a.comments==='number'?a.comments:0); vb = b.comments_count||b.comments?.summary?.total_count||(typeof b.comments==='number'?b.comments:0); break;
            case 'shares':        va = a.insights?.shares||a.shares?.count||(typeof a.shares==='number'?a.shares:0); vb = b.insights?.shares||b.shares?.count||(typeof b.shares==='number'?b.shares:0); break;
            case 'saves':         va = a.insights?.saved||a.saves||0;                     vb = b.insights?.saved||b.saves||0;                     break;
            case 'reach':         va = a.insights?.reach||a.reach||0;                     vb = b.insights?.reach||b.reach||0;                     break;
            case 'eng_rate':      { const ra=a.insights?.reach||a.reach||0; const la=a.like_count||a.likes||0,ca=a.comments_count||a.comments||0,sa=a.insights?.shares||a.shares||0,sva=a.insights?.saved||a.saves||0; va=ra>0?(la+ca+sa+sva)/ra:0; const rb=b.insights?.reach||b.reach||0; const lb=b.like_count||b.likes||0,cb=b.comments_count||b.comments||0,sb=b.insights?.shares||b.shares||0,svb=b.insights?.saved||b.saves||0; vb=rb>0?(lb+cb+sb+svb)/rb:0; break; }
            case 'taps_fwd':      va = a.insights?.taps_forward||a.navigation?.tap_forward||0; vb = b.insights?.taps_forward||b.navigation?.tap_forward||0; break;
            case 'taps_back':     va = a.insights?.taps_back||a.navigation?.tap_back||0;  vb = b.insights?.taps_back||b.navigation?.tap_back||0;  break;
            case 'exits':         va = a.insights?.exits||a.navigation?.exit||0;          vb = b.insights?.exits||b.navigation?.exit||0;          break;
            case 'replies':       va = a.insights?.replies||a.replies||0;                 vb = b.insights?.replies||b.replies||0;                 break;
            case 'reactions':     va = a.reactions?.summary?.total_count||(typeof a.reactions==='number'?a.reactions:0); vb = b.reactions?.summary?.total_count||(typeof b.reactions==='number'?b.reactions:0); break;
            case 'clicks':        va = a.clicks||0;                                       vb = b.clicks||0;                                       break;
            case 'views':         va = a.total_video_views||a.views||0;                   vb = b.total_video_views||b.views||0;                   break;
            case 'views_10s':     va = a.total_video_10s_views||0;                        vb = b.total_video_10s_views||0;                        break;
            case 'complete_views':va = a.total_video_complete_views_organic||0;           vb = b.total_video_complete_views_organic||0;           break;
            case 'date':          va = new Date(a.timestamp||a.created_time||0).getTime();vb = new Date(b.timestamp||b.created_time||0).getTime();break;
            default:              va = 0; vb = 0;
        }
        return (va < vb ? -1 : va > vb ? 1 : 0) * d;
    });
}

const _igReelsStore   = { data: [] };
const _igStoriesStore = { data: [] };
const _fbPostsStore   = { data: [] };
const _fbVideosStore  = { data: null };

function _renderIgReelsRows(reelsList) {
    const tbody = document.querySelector('#igReelsTable tbody');
    if (!tbody) return;
    const sorted = _sortList(reelsList, igReelsSort.col, igReelsSort.dir);
    if (!_tablePage.igReels) _tablePage.igReels = 1;
    const page = _tablePage.igReels;
    const paged = sorted.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
    _renderPagination('igReelsPagination', sorted.length, page, '_goIgReelsPage');
    tbody.innerHTML = paged.map((reel, idx) => {
        const caption   = (reel.caption || 'Reel').substring(0, 40);
        const likes     = reel.like_count || reel.likes || 0;
        const comments  = reel.comments_count || reel.comments || 0;
        const shares    = reel.insights?.shares || reel.shares || 0;
        const saves     = reel.insights?.saved || reel.saves || 0;
        const reach     = reel.insights?.reach || reel.reach || 0;
        const engRate   = reach > 0 ? ((likes + comments + shares + saves) / reach * 100).toFixed(2) + '%' : '--';
        const thumb     = reel.thumbnail_url ? `<img src="${reel.thumbnail_url}" style="width:40px;height:40px;border-radius:6px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">` : '';
        const posted    = reel.timestamp ? new Date(reel.timestamp).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '--';
        const viewBtn   = reel.permalink ? `<a href="${reel.permalink}" target="_blank" onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:#E4405F;color:#fff;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;white-space:nowrap;">▶ View</a>` : '';
        return `<tr onclick="openPostDetail(${JSON.stringify(reel).replace(/"/g,'&quot;')}, 'instagram')" style="cursor:pointer;" onmouseover="this.style.background='#fdf2f8'" onmouseout="this.style.background=''">
            <td><div style="display:flex;align-items:center;gap:8px;">${thumb}<span style="font-size:13px;">${caption}${reel.caption && reel.caption.length > 40 ? '…' : ''}</span></div></td>
            <td style="font-size:12px;color:#64748b;white-space:nowrap;">${posted}</td>
            <td>${formatNumber(likes)}</td>
            <td>${formatNumber(comments)}</td>
            <td>${formatNumber(shares)}</td>
            <td>${formatNumber(saves)}</td>
            <td>${formatNumber(reach)}</td>
            <td style="font-weight:600;color:#E4405F;">${engRate}</td>
            <td>${viewBtn}</td>
        </tr>`;
    }).join('');
}

function _renderIgReelsTab(reels) {
    const summaryEl = document.getElementById('igReelsSummary');
    const tbody = document.querySelector('#igReelsTable tbody');
    if (!summaryEl || !tbody) return;

    const reelsList = reels?.reels || reels?.media || (Array.isArray(reels) ? reels : []);
    if (!reelsList || reelsList.length === 0) {
        summaryEl.innerHTML = '';
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:#64748b;padding:2rem;">No reels data available for this period.</td></tr>';
        return;
    }

    _igReelsStore.data = reelsList;

    // Aggregate cards
    const totReach   = reelsList.reduce((s, r) => s + (r.insights?.reach || r.reach || 0), 0);
    const totLikes   = reelsList.reduce((s, r) => s + (r.like_count || r.likes || 0), 0);
    const totShares  = reelsList.reduce((s, r) => s + (r.insights?.shares || r.shares || 0), 0);
    const totSaves   = reelsList.reduce((s, r) => s + (r.insights?.saved || r.saves || 0), 0);
    const aggCards = [
        { label: 'Total Reach',  value: formatNumber(totReach),  color: '#E4405F' },
        { label: 'Total Likes',  value: formatNumber(totLikes),  color: '#F97316' },
        { label: 'Total Shares', value: formatNumber(totShares), color: '#8B5CF6' },
        { label: 'Total Saves',  value: formatNumber(totSaves),  color: '#10B981' },
    ];
    summaryEl.innerHTML = aggCards.map(c => `
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 20px;min-width:140px;flex:1;">
            <div style="font-size:22px;font-weight:800;color:${c.color};">${c.value}</div>
            <div style="font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.4px;margin-top:3px;">${c.label}</div>
        </div>`).join('');

    _tablePage.igReels = 1;
    _renderIgReelsRows(reelsList);
    _bindTableSort('igReelsTable', igReelsSort, _renderIgReelsRows, _igReelsStore, 'igReels');
}

function _goIgReelsPage(p) { _tablePage.igReels = p; _renderIgReelsRows(_igReelsStore.data); }
function _goIgStoriesPage(p) { _tablePage.igStories = p; _renderIgStoriesRows(_igStoriesStore.data); }
function _goFbPostsPage(p) { _tablePage.fbPosts = p; _renderFbPostsRows(_fbPostsStore.data); }
function _goFbVideosPage(p) { _tablePage.fbVideos = p; _renderFbVideosRows(_fbVideosStore.data); }
function _goIgPostsPage(p) {
    const tableId = 'igPostsTable';
    _postsTableSort[tableId] = _postsTableSort[tableId] || { col: null, dir: 'desc' };
    if (!_tablePage.igPosts) _tablePage.igPosts = 1;
    _tablePage.igPosts = p;
    // Re-render the posts table with new page
    const posts = _postsTableStore[tableId] || [];
    const sortState = _postsTableSort[tableId];
    const sorted = sortState.col ? _sortList(posts, sortState.col, sortState.dir) : posts;
    const paged = sorted.slice((p-1)*PAGE_SIZE, p*PAGE_SIZE);
    const tbody = document.querySelector('#igPostsTable tbody');
    if (!tbody) return;
    tbody.innerHTML = paged.map((post) => {
        const origIdx = (state.posts.instagram||[]).indexOf(post);
        const idxRef = origIdx >= 0 ? origIdx : 0;
        return `<tr data-platform="instagram" onclick="openPostDetail(state.posts['instagram'][${idxRef}], 'instagram')" title="Click to view details">
          <td>${(post.caption || post.message || post.text || 'Post').substring(0, 40)}...</td>
          <td>${post.media_type || post.type || '-'}</td>
          <td>${formatNumber(post.like_count || post.likes || (typeof post.reactions === 'number' ? post.reactions : post.reactions?.summary?.total_count) || 0)}</td>
          <td>${formatNumber(post.comments_count || post.comments?.summary?.total_count || (typeof post.comments === 'number' ? post.comments : 0))}</td>
          <td>${formatNumber(post.insights?.saved || post.saves || 0)}</td>
          <td>${formatNumber(post.shares?.count || (typeof post.shares === 'number' ? post.shares : 0))}</td>
          <td>${formatNumber(post.insights?.reach || post.reach || 0)}</td>
        </tr>`;
    }).join('');
    _renderPagination('igPostsPagination', posts.length, p, '_goIgPostsPage');
}

function _renderIgStoriesRows(storiesList) {
    const tbody = document.querySelector('#igStoriesTable tbody');
    if (!tbody) return;
    const sorted = _sortList(storiesList, igStoriesSort.col, igStoriesSort.dir);
    if (!_tablePage.igStories) _tablePage.igStories = 1;
    const page = _tablePage.igStories;
    const paged = sorted.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
    _renderPagination('igStoriesPagination', sorted.length, page, '_goIgStoriesPage');
    tbody.innerHTML = paged.map(story => {
        const caption  = (story.caption || story.media_type || 'Story').substring(0, 40);
        const reach    = story.insights?.reach || story.reach || 0;
        const fwd      = story.insights?.taps_forward || story.navigation?.tap_forward || 0;
        const back     = story.insights?.taps_back || story.navigation?.tap_back || 0;
        const exits    = story.insights?.exits || story.navigation?.exit || 0;
        const replies  = story.insights?.replies || story.replies || 0;
        const posted   = story.timestamp ? new Date(story.timestamp).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '--';
        const viewBtn  = story.permalink ? `<a href="${story.permalink}" target="_blank" onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:#E4405F;color:#fff;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;white-space:nowrap;">▶ View</a>` : '';
        return `<tr onmouseover="this.style.background='#fdf2f8'" onmouseout="this.style.background=''">
            <td style="font-size:13px;">${caption}${story.caption?.length > 40 ? '…' : ''}</td>
            <td style="font-size:12px;color:#64748b;white-space:nowrap;">${posted}</td>
            <td>${formatNumber(reach)}</td>
            <td>${formatNumber(fwd)}</td>
            <td>${formatNumber(back)}</td>
            <td>${formatNumber(exits)}</td>
            <td>${formatNumber(replies)}</td>
            <td>${viewBtn}</td>
        </tr>`;
    }).join('');
}

function _renderIgStoriesTab(stories) {
    const summaryEl = document.getElementById('igStoriesSummary');
    const tbody = document.querySelector('#igStoriesTable tbody');
    if (!summaryEl || !tbody) return;

    const storiesList = stories?.stories || stories?.media || (Array.isArray(stories) ? stories : []);
    if (!storiesList || storiesList.length === 0) {
        summaryEl.innerHTML = '';
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#64748b;padding:2rem;">No active stories. Stories disappear after 24 hours.</td></tr>';
        return;
    }

    _igStoriesStore.data = storiesList;

    // Aggregate cards
    const totReach   = storiesList.reduce((s, st) => s + (st.insights?.reach || st.reach || 0), 0);
    const totFwd     = storiesList.reduce((s, st) => s + (st.insights?.taps_forward || st.navigation?.tap_forward || 0), 0);
    const totBack    = storiesList.reduce((s, st) => s + (st.insights?.taps_back || st.navigation?.tap_back || 0), 0);
    const totExits   = storiesList.reduce((s, st) => s + (st.insights?.exits || st.navigation?.exit || 0), 0);
    const totReplies = storiesList.reduce((s, st) => s + (st.insights?.replies || st.replies || 0), 0);
    const aggCards = [
        { label: 'Total Reach',   value: formatNumber(totReach),   color: '#E4405F' },
        { label: 'Taps Forward',  value: formatNumber(totFwd),     color: '#10B981' },
        { label: 'Taps Back',     value: formatNumber(totBack),    color: '#3B82F6' },
        { label: 'Exits',         value: formatNumber(totExits),   color: '#EF4444' },
        { label: 'Replies',       value: formatNumber(totReplies), color: '#8B5CF6' },
    ];
    summaryEl.innerHTML = aggCards.map(c => `
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 20px;min-width:130px;flex:1;">
            <div style="font-size:22px;font-weight:800;color:${c.color};">${c.value}</div>
            <div style="font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.4px;margin-top:3px;">${c.label}</div>
        </div>`).join('');

    _tablePage.igStories = 1;
    _renderIgStoriesRows(storiesList);
    _bindTableSort('igStoriesTable', igStoriesSort, _renderIgStoriesRows, _igStoriesStore, 'igStories');
}

function _renderIgAudienceTab(demographics) {
    const tabEl = document.getElementById('igTab-audience');
    if (!tabEl) return;

    const demData = demographics?.demographics || demographics || null;
    const hasData = demData && (
        (demData.ageGroups && demData.ageGroups.length > 0) ||
        demData.gender?.male || demData.gender?.female ||
        (demData.cities && demData.cities.length > 0) ||
        (demData.countries && demData.countries.length > 0)
    );

    if (!hasData) {
        // Show friendly message in the tab — keep the chart card structure but show the message in a banner
        const existing = tabEl.querySelector('.ig-audience-msg');
        if (!existing) {
            const msg = document.createElement('div');
            msg.className = 'ig-audience-msg';
            msg.style.cssText = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:24px;text-align:center;color:#64748b;font-size:13px;line-height:1.6;margin-bottom:20px;';
            msg.innerHTML = '📊 Audience demographics require a minimum follower threshold. Data will appear here once available.';
            tabEl.insertBefore(msg, tabEl.firstChild);
        }
        return;
    }

    // Remove any "no data" message if demographics now available
    const existing = tabEl.querySelector('.ig-audience-msg');
    if (existing) existing.remove();

    const ageGroups = demData.ageGroups || [];
    const gender = demData.gender || {};
    const cities = demData.cities || [];
    const countries = demData.countries || [];

    if (ageGroups.length > 0 && document.getElementById('igAgeChart')) {
        createHorizontalBarChart('igAgeChart', {
            labels: ageGroups.map(a => a.range || a.age || a.label),
            values: ageGroups.map(a => a.percentage || a.value || 0),
            colors: '#E4405F'
        });
    }
    if ((gender.male || gender.female) && document.getElementById('igGenderChart')) {
        const gLabels = [], gValues = [], gColors = [];
        if (gender.male)   { gLabels.push('Male');   gValues.push(parseFloat(gender.male).toFixed(1));   gColors.push('#3B82F6'); }
        if (gender.female) { gLabels.push('Female'); gValues.push(parseFloat(gender.female).toFixed(1)); gColors.push('#EC4899'); }
        if (gender.other)  { gLabels.push('Other');  gValues.push(parseFloat(gender.other).toFixed(1));  gColors.push('#94a3b8'); }
        createDoughnutChart('igGenderChart', { labels: gLabels, values: gValues, colors: gColors });
    }
    if (cities.length > 0 && document.getElementById('igCitiesChart')) {
        createHorizontalBarChart('igCitiesChart', {
            labels: cities.slice(0, 8).map(c => c.name || c.city || c.label),
            values: cities.slice(0, 8).map(c => c.percentage || c.value || c.count || 0),
            colors: '#E4405F'
        });
    }
    if (countries.length > 0 && document.getElementById('igCountriesChart')) {
        createHorizontalBarChart('igCountriesChart', {
            labels: countries.slice(0, 8).map(c => c.name || c.country || c.label),
            values: countries.slice(0, 8).map(c => c.percentage || c.value || c.count || 0),
            colors: '#8B5CF6'
        });
    }
}

function updateFacebookSection(data, reactions, posts, videos) {
    const insights = data?.insights || {};
    const prevIns  = state.previous.facebook?.insights || {};
    const fbViews  = insights.page_views_total || insights.page_impressions || 0;
    const fbReach  = insights.page_impressions_unique || insights.page_impressions || 0;
    const fbEngage = insights.page_post_engagements || insights.page_engaged_users || 0;
    const fbVideo  = insights.page_video_views || insights.page_video_views_paid || insights.total_video_views || 0;
    document.getElementById('fbPageViews').textContent   = formatNumber(fbViews);
    document.getElementById('fbPageReach').textContent   = formatNumber(fbReach);
    document.getElementById('fbEngagements').textContent = formatNumber(fbEngage);
    document.getElementById('fbVideoViews').textContent  = formatNumber(fbVideo);
    setMetricTrend('fbPageViews',   fbViews,  prevIns.page_views_total || prevIns.page_impressions);
    setMetricTrend('fbPageReach',   fbReach,  prevIns.page_impressions_unique || prevIns.page_impressions);
    setMetricTrend('fbEngagements', fbEngage, prevIns.page_post_engagements   || prevIns.page_engaged_users);
    setMetricTrend('fbVideoViews',  fbVideo,  prevIns.page_video_views        || prevIns.total_video_views);

    // Reactions chart — from /reactions endpoint or fall back to empty (rendered in Insights tab)
    const reactionsData = reactions?.reactions || data?.reactions || {};
    const fbInsightsTab = document.getElementById('fbTab-insights');
    if (Object.values(reactionsData).some(v => v > 0)) {
        const chartContainer = document.getElementById('fbReactionsChart')?.parentElement;
        const hiddenParent = chartContainer ? _findHiddenParent(document.getElementById('fbReactionsChart')) : null;
        if (hiddenParent) hiddenParent.style.display = 'block';
        createReactionsChart('fbReactionsChart', reactionsData);
        if (hiddenParent) hiddenParent.style.display = 'none';
        const chartCard = document.getElementById('fbReactionsChart')?.closest('.chart-card');
        if (chartCard) chartCard.style.display = '';
        fbInsightsTab?.querySelector('.fb-insights-empty')?.remove();
    } else {
        const chartCard = document.getElementById('fbReactionsChart')?.closest('.chart-card');
        if (chartCard) chartCard.style.display = 'none';
        if (fbInsightsTab && !fbInsightsTab.querySelector('.fb-insights-empty')) {
            const msg = document.createElement('div');
            msg.className = 'fb-insights-empty';
            msg.style.cssText = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:24px;text-align:center;color:#64748b;font-size:13px;margin-bottom:20px;';
            msg.innerHTML = '📊 Reactions data will appear here once your posts have enough engagement.';
            fbInsightsTab.insertBefore(msg, fbInsightsTab.firstChild);
        }
    }

    // Video retention chart (rendered in Insights tab)
    if (data?.videoRetention) {
        const retCanvas = document.getElementById('fbVideoRetentionChart');
        const hiddenParent = retCanvas ? _findHiddenParent(retCanvas) : null;
        if (hiddenParent) hiddenParent.style.display = 'block';
        createLineChart('fbVideoRetentionChart', {
            labels: ['0%', '25%', '50%', '75%', '100%'],
            datasets: [{
                label: 'Audience Retention',
                data: data.videoRetention,
                color: chartColors.facebook,
                fill: true
            }]
        });
        if (hiddenParent) hiddenParent.style.display = 'none';
    } else {
        const chartContainer = document.getElementById('fbVideoRetentionChart')?.parentElement;
        if (chartContainer) chartContainer.style.display = 'none';
    }

    // Render Facebook-specific posts table
    _renderFbPostsTable(posts?.posts || data?.recentPosts || []);

    // Render videos tab
    _renderFbVideosTab(videos);

    // Wire up Facebook tab switching
    document.querySelectorAll('.fb-tab').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.fb-tab').forEach(b => {
                b.style.color = '#64748b'; b.style.borderBottomColor = 'transparent'; b.style.fontWeight = '500';
            });
            btn.style.color = '#1877F2'; btn.style.borderBottomColor = '#1877F2'; btn.style.fontWeight = '600';
            ['posts', 'videos', 'insights'].forEach(t => {
                const el = document.getElementById('fbTab-' + t);
                if (el) el.style.display = btn.dataset.tab === t ? 'block' : 'none';
            });
            // Resize charts in the insights tab when it becomes visible
            ['fbReactionsChart','fbVideoRetentionChart'].forEach(id => {
                if (chartInstances[id]) chartInstances[id].resize();
            });
        };
    });
}

function _renderFbPostsRows(postsList) {
    const tbody = document.querySelector('#fbPostsTable tbody');
    if (!tbody) return;
    const sorted = _sortList(postsList, fbPostsSort.col, fbPostsSort.dir);
    if (!_tablePage.fbPosts) _tablePage.fbPosts = 1;
    const page = _tablePage.fbPosts;
    const paged = sorted.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
    _renderPagination('fbPostsPagination', sorted.length, page, '_goFbPostsPage');
    tbody.innerHTML = paged.map((post, index) => {
        const message   = (post.message || post.caption || post.text || 'Post').substring(0, 50);
        const totalReact = post.reactions?.summary?.total_count ?? (typeof post.reactions === 'number' ? post.reactions : 0);
        const rb = post.reactions_breakdown || post.insights?.reactions_by_type || {};
        const reactParts = [];
        if (rb.like)  reactParts.push(`👍${formatNumber(rb.like)}`);
        if (rb.love)  reactParts.push(`❤️${formatNumber(rb.love)}`);
        if (rb.haha)  reactParts.push(`😂${formatNumber(rb.haha)}`);
        if (rb.wow)   reactParts.push(`😮${formatNumber(rb.wow)}`);
        if (rb.sad)   reactParts.push(`😢${formatNumber(rb.sad)}`);
        if (rb.angry) reactParts.push(`😠${formatNumber(rb.angry)}`);
        const reactCell = reactParts.length > 0
            ? `<span style="font-weight:700;">${formatNumber(totalReact)}</span> <span style="font-size:11px;color:#64748b;">${reactParts.join(' ')}</span>`
            : formatNumber(totalReact);
        const comments = post.comments?.summary?.total_count ?? (typeof post.comments === 'number' ? post.comments : 0);
        const shares   = post.shares?.count ?? (typeof post.shares === 'number' ? post.shares : 0);
        const clicks   = post.clicks || 0;
        const reach    = post.reach || 0;
        const origIdx  = state.posts.facebook.indexOf(post);
        return `<tr onclick="openPostDetail(state.posts.facebook[${origIdx >= 0 ? origIdx : index}], 'facebook')" style="cursor:pointer;" onmouseover="this.style.background='#eff6ff'" onmouseout="this.style.background=''">
            <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${message}${post.message?.length > 50 ? '…' : ''}</td>
            <td>${reactCell}</td>
            <td>${formatNumber(comments)}</td>
            <td>${formatNumber(shares)}</td>
            <td>${formatNumber(clicks)}</td>
            <td>${formatNumber(reach)}</td>
        </tr>`;
    }).join('');
}

function _renderFbPostsTable(postsList) {
    const tbody = document.querySelector('#fbPostsTable tbody');
    if (!tbody) return;

    // Store posts for later reference
    state.posts.facebook = postsList;

    if (!postsList || postsList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:2rem;">No posts data available.</td></tr>';
        return;
    }

    _fbPostsStore.data = postsList;
    _tablePage.fbPosts = 1;
    _renderFbPostsRows(postsList);
    _bindTableSort('fbPostsTable', fbPostsSort, _renderFbPostsRows, _fbPostsStore, 'fbPosts');
}

function _renderFbVideosRows(videosList) {
    const tbody = document.querySelector('#fbVideosTable tbody');
    if (!tbody) return;
    const sorted = _sortList(videosList, fbVideosSort.col, fbVideosSort.dir);
    if (!_tablePage.fbVideos) _tablePage.fbVideos = 1;
    const page = _tablePage.fbVideos;
    const paged = sorted.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
    _renderPagination('fbVideosPagination', sorted.length, page, '_goFbVideosPage');
    tbody.innerHTML = paged.map(video => {
        const title      = (video.title || video.description || 'Video').substring(0, 50);
        const views      = video.total_video_views || 0;
        const avgWatch   = video.total_video_avg_time_watched ? formatDuration(video.total_video_avg_time_watched / 1000) : '--';
        const views10s   = video.total_video_10s_views || 0;
        const complete   = video.total_video_complete_views_organic || 0;
        const length     = video.length ? formatDuration(video.length) : '--';
        const posted     = video.created_time ? new Date(video.created_time).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '--';
        const viewBtn    = video.permalink_url ? `<a href="${video.permalink_url}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:#1877F2;color:#fff;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;white-space:nowrap;">▶ View</a>` : '';
        return `<tr onmouseover="this.style.background='#eff6ff'" onmouseout="this.style.background=''">
            <td><div style="display:flex;align-items:center;gap:8px;">${video.picture ? `<img src="${video.picture}" style="width:48px;height:28px;border-radius:4px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">` : ''}<span style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:200px;" title="${(video.title||'').replace(/"/g,'&quot;')}">${title}${(video.title || video.description || '').length > 50 ? '…' : ''}</span></div></td>
            <td style="font-size:12px;color:#64748b;white-space:nowrap;">${posted}</td>
            <td>${formatNumber(views)}</td>
            <td>${avgWatch}</td>
            <td>${formatNumber(views10s)}</td>
            <td>${formatNumber(complete)}</td>
            <td>${length}</td>
            <td>${viewBtn}</td>
        </tr>`;
    }).join('');
}

function _renderFbVideosTab(videosData) {
    const aggEl = document.getElementById('fbVideoAggCards');
    const tbody = document.querySelector('#fbVideosTable tbody');
    if (!aggEl || !tbody) return;

    const videosList = videosData?.videos || (Array.isArray(videosData) ? videosData : []);
    if (!videosList || videosList.length === 0) {
        aggEl.innerHTML = '';
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#64748b;padding:2rem;">No video data available.</td></tr>';
        return;
    }

    _fbVideosStore.data = videosList;
    _tablePage.fbVideos = 1;

    const totals = videosData?.totals || {};
    const totViews    = totals.total_video_views    || videosList.reduce((s, v) => s + (v.total_video_views || 0), 0);
    const tot10s      = totals.total_video_10s_views || videosList.reduce((s, v) => s + (v.total_video_10s_views || 0), 0);
    const totComplete = totals.total_video_complete_views_organic || videosList.reduce((s, v) => s + (v.total_video_complete_views_organic || 0), 0);
    const aggCards = [
        { label: 'Total Views',           value: formatNumber(totViews),    color: '#1877F2' },
        { label: 'Total 10s Views',       value: formatNumber(tot10s),      color: '#10B981' },
        { label: 'Total Complete Views',  value: formatNumber(totComplete), color: '#8B5CF6' },
    ];
    aggEl.innerHTML = aggCards.map(c => `
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 20px;min-width:150px;flex:1;">
            <div style="font-size:22px;font-weight:800;color:${c.color};">${c.value}</div>
            <div style="font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.4px;margin-top:3px;">${c.label}</div>
        </div>`).join('');

    _renderFbVideosRows(videosList);
    _bindTableSort('fbVideosTable', fbVideosSort, _renderFbVideosRows, _fbVideosStore, 'fbVideos');
}

// Sort state for LinkedIn posts table
const liPostsSort = { col: 'impressions', dir: 'desc' };
const _liPostsStore = { data: [] };

function _goLiPostsPage(p) { _tablePage.liPosts = p; _renderLiPostsRows(_liPostsStore.data); }

function _renderLiPostsRows(postsList) {
    const tbody = document.querySelector('#liPostsTable tbody');
    if (!tbody) return;
    const d = liPostsSort.dir === 'desc' ? -1 : 1;
    const sorted = [...postsList].sort((a, b) => {
        let va, vb;
        switch (liPostsSort.col) {
            case 'impressions': va = a.insights?.impressionCount || a.impressionCount || 0; vb = b.insights?.impressionCount || b.impressionCount || 0; break;
            case 'clicks':      va = a.insights?.clickCount || a.clicks || 0;               vb = b.insights?.clickCount || b.clicks || 0;               break;
            case 'likes':       va = a.insights?.likeCount || a.likes || 0;                 vb = b.insights?.likeCount || b.likes || 0;                 break;
            case 'comments':    va = a.insights?.commentCount || a.comments || 0;           vb = b.insights?.commentCount || b.comments || 0;           break;
            case 'shares':      va = a.insights?.shareCount || a.shares || 0;               vb = b.insights?.shareCount || b.shares || 0;               break;
            case 'engagement':  va = a.insights?.engagement || a.engagementRate || 0;       vb = b.insights?.engagement || b.engagementRate || 0;       break;
            case 'date':        va = new Date(a.created?.time || a.firstPublishedAt || 0).getTime(); vb = new Date(b.created?.time || b.firstPublishedAt || 0).getTime(); break;
            default: va = 0; vb = 0;
        }
        return (va < vb ? -1 : va > vb ? 1 : 0) * d;
    });
    if (!_tablePage.liPosts) _tablePage.liPosts = 1;
    const page = _tablePage.liPosts;
    const paged = sorted.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
    _renderPagination('liPostsPagination', sorted.length, page, '_goLiPostsPage');
    tbody.innerHTML = paged.map(post => {
        const text      = (post.text || post.specificContent?.['com.linkedin.ugc.ShareContent']?.shareCommentary?.text || post.commentary || 'Post').substring(0, 50);
        const impressions = post.insights?.impressionCount || post.impressionCount || 0;
        const clicks    = post.insights?.clickCount || post.clicks || 0;
        const likes     = post.insights?.likeCount || post.likes || 0;
        const comments  = post.insights?.commentCount || post.comments || 0;
        const shares    = post.insights?.shareCount || post.shares || 0;
        const engRate   = impressions > 0 ? ((likes + comments + shares + clicks) / impressions * 100).toFixed(2) + '%' : '--';
        const ts        = post.created?.time || post.firstPublishedAt;
        const posted    = ts ? new Date(ts).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '--';
        const postUrl   = post.permalink || (post.id ? `https://www.linkedin.com/feed/update/${encodeURIComponent(post.id)}` : null);
        const viewBtn   = postUrl ? `<a href="${postUrl}" target="_blank" style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:#0A66C2;color:#fff;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;white-space:nowrap;">↗ View</a>` : '';
        return `<tr onmouseover="this.style.background='#f0f7ff'" onmouseout="this.style.background=''">
            <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${text.replace(/"/g,'&quot;')}">${text}${(post.text||'').length > 50 ? '…' : ''}</td>
            <td style="font-size:12px;color:#64748b;white-space:nowrap;">${posted}</td>
            <td>${formatNumber(impressions)}</td>
            <td>${formatNumber(clicks)}</td>
            <td>${formatNumber(likes)}</td>
            <td>${formatNumber(comments)}</td>
            <td>${formatNumber(shares)}</td>
            <td style="font-weight:600;color:#0A66C2;">${engRate}</td>
            <td>${viewBtn}</td>
        </tr>`;
    }).join('');
}

function updateLinkedInSection(data, demographics, postsData) {
    const prevLi = state.previous.linkedin || {};

    // ── Company Identity Card ──────────────────────────────────────────────────
    const org = data?.organization;
    if (org) {
        const card = document.getElementById('liCompanyCard');
        if (card) card.style.display = 'block';
        const nameEl = document.getElementById('liCompanyName');
        if (nameEl) nameEl.textContent = org.localizedName || org.vanityName || 'Company';
        const handleEl = document.getElementById('liCompanyHandle');
        if (handleEl && org.vanityName) handleEl.textContent = `linkedin.com/company/${org.vanityName}`;
        const logo = document.getElementById('liCompanyLogo');
        if (logo && org.logoV2) { logo.src = org.logoV2; logo.style.display = 'block'; }
        const followersEl = document.getElementById('liTotalFollowers');
        if (followersEl) followersEl.textContent = formatNumber(data?.followers || 0);
    }

    // ── Metric Cards ───────────────────────────────────────────────────────────
    const liFollowers = data?.followers || 0;
    const liViews   = data?.pageViews?.total || 0;
    const liUniq    = (data?.pageViews?.desktop || 0) + (data?.pageViews?.mobile || 0);
    const liClicks  = data?.clicks || 0;
    const liEngRate = data?.engagementRate || 0;
    const setV = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setV('liFollowers',      formatNumber(liFollowers));
    setV('liPageViews',      formatNumber(liViews));
    setV('liUniqueVisitors', formatNumber(liUniq));
    setV('liClicks',         formatNumber(liClicks));
    setV('liEngagementRate', formatPercentage(liEngRate));
    setMetricTrend('liFollowers',      liFollowers, prevLi.followers);
    setMetricTrend('liPageViews',      liViews,     prevLi.pageViews?.total);
    setMetricTrend('liUniqueVisitors', liUniq,      null);
    setMetricTrend('liClicks',         liClicks,    prevLi.clicks);
    setMetricTrend('liEngagementRate', liEngRate,   prevLi.engagementRate);

    // ── Posts Tab ─────────────────────────────────────────────────────────────
    const posts = postsData?.shares || postsData?.posts || [];
    state.posts.linkedin = posts;
    _liPostsStore.data = posts;
    _tablePage.liPosts = 1;
    if (posts.length > 0) {
        _renderLiPostsRows(posts);
    } else {
        const tbody = document.querySelector('#liPostsTable tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:#64748b;padding:2rem;">No posts data available.</td></tr>';
    }
    // Bind sort on posts table
    const thead = document.querySelector('#liPostsTable thead tr');
    if (thead && !thead.dataset.sortBound) {
        thead.dataset.sortBound = '1';
        thead.querySelectorAll('th[data-sort]').forEach(th => {
            th.addEventListener('click', () => {
                const col = th.dataset.sort;
                if (liPostsSort.col === col) { liPostsSort.dir = liPostsSort.dir === 'desc' ? 'asc' : 'desc'; }
                else { liPostsSort.col = col; liPostsSort.dir = 'desc'; }
                _tablePage.liPosts = 1;
                thead.querySelectorAll('th[data-sort]').forEach(t => t.querySelector('.sort-ind')?.remove());
                const ind = document.createElement('span');
                ind.className = 'sort-ind'; ind.style.cssText = 'margin-left:4px;font-size:10px;';
                ind.textContent = liPostsSort.dir === 'desc' ? '▼' : '▲';
                th.appendChild(ind);
                _renderLiPostsRows(_liPostsStore.data);
            });
        });
    }

    // ── Followers Tab ─────────────────────────────────────────────────────────
    const followerStats = data?.followerStats || demographics?.followerStats || null;
    const organicFollowers = followerStats?.organicFollowerCount ?? (data?.followers || 0);
    const paidFollowers = followerStats?.paidFollowerCount ?? 0;
    const summaryEl = document.getElementById('liFollowersSummary');
    if (summaryEl) {
        const cards = [
            { label: 'Total Followers',   value: formatNumber(organicFollowers + paidFollowers || liFollowers), color: '#0A66C2' },
            { label: 'Organic Followers', value: formatNumber(organicFollowers), color: '#10B981' },
            { label: 'Paid Followers',    value: formatNumber(paidFollowers),    color: '#8B5CF6' },
        ];
        summaryEl.innerHTML = cards.map(c => `
            <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 20px;min-width:150px;flex:1;">
                <div style="font-size:22px;font-weight:800;color:${c.color};">${c.value}</div>
                <div style="font-size:11px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.4px;margin-top:3px;">${c.label}</div>
            </div>`).join('');
    }
    if ((organicFollowers || paidFollowers) && document.getElementById('liOrganicPaidChart')) {
        createDoughnutChart('liOrganicPaidChart', {
            labels: ['Organic', 'Paid'],
            values: [organicFollowers, paidFollowers],
            colors: ['#10B981', '#8B5CF6']
        });
    }

    // Industry chart in followers tab
    const industryData = demographics?.byIndustry || [];
    if (industryData.length > 0 && document.getElementById('liIndustryChart')) {
        createHorizontalBarChart('liIndustryChart', {
            labels: industryData.slice(0, 8).map(d => (d.industry?.split(':').pop() || d.industry || '').replace(/_/g,' ')),
            values: industryData.slice(0, 8).map(d => d.total || d.organicFollowers || 0),
            colors: '#0A66C2'
        });
    }

    // ── Demographics Tab ──────────────────────────────────────────────────────
    const functionData = demographics?.byFunction || [];
    if (functionData.length > 0 && document.getElementById('liFunctionChart')) {
        createHorizontalBarChart('liFunctionChart', {
            labels: functionData.slice(0, 8).map(d => (d.function?.split(':').pop() || d.function || '').replace(/_/g,' ')),
            values: functionData.slice(0, 8).map(d => d.total || d.organicFollowers || 0),
            colors: '#0A66C2'
        });
    }
    const seniorityData = demographics?.bySeniority || [];
    if (seniorityData.length > 0 && document.getElementById('liSeniorityChart')) {
        createDoughnutChart('liSeniorityChart', {
            labels: seniorityData.slice(0, 6).map(d => (d.seniority?.split(':').pop() || d.seniority || '').replace(/_/g,' ')),
            values: seniorityData.slice(0, 6).map(d => d.total || d.organicFollowers || 0)
        });
    }
    const companySizeData = demographics?.byCompanySize || [];
    if (companySizeData.length > 0 && document.getElementById('liCompanySizeChart')) {
        createHorizontalBarChart('liCompanySizeChart', {
            labels: companySizeData.slice(0, 6).map(d => (d.staffCountRange?.replace('SIZE_','').replace(/_/g,'–') || d.size || '')),
            values: companySizeData.slice(0, 6).map(d => d.total || d.organicFollowers || 0),
            colors: '#0A66C2'
        });
    }
    const countryData = demographics?.byCountry || [];
    if (countryData.length > 0 && document.getElementById('liCountryChart')) {
        createHorizontalBarChart('liCountryChart', {
            labels: countryData.slice(0, 8).map(d => d.geo?.split(':').pop() || d.country || d.geo || ''),
            values: countryData.slice(0, 8).map(d => d.total || d.organicFollowers || 0),
            colors: '#8B5CF6'
        });
    }

    // ── No-data messages for empty demographic charts ──────────────────────────
    ['liFunctionChart','liSeniorityChart','liCompanySizeChart','liCountryChart','liIndustryChart','liOrganicPaidChart'].forEach(id => {
        const canvas = document.getElementById(id);
        if (!canvas) return;
        const card = canvas.closest('.chart-card');
        if (!card) return;
        const hasData = [functionData, seniorityData, companySizeData, countryData, industryData, [organicFollowers||paidFollowers ? 1 : null]].find((arr, i) => {
            const ids = ['liFunctionChart','liSeniorityChart','liCompanySizeChart','liCountryChart','liIndustryChart','liOrganicPaidChart'];
            return ids[i] === id ? arr.length > 0 || arr[0] : false;
        });
    });

    // ── Tab Switching ─────────────────────────────────────────────────────────
    document.querySelectorAll('.li-tab').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.li-tab').forEach(b => {
                b.style.color = '#64748b'; b.style.borderBottomColor = 'transparent'; b.style.fontWeight = '500';
            });
            btn.style.color = '#0A66C2'; btn.style.borderBottomColor = '#0A66C2'; btn.style.fontWeight = '600';
            ['posts','followers','demographics'].forEach(t => {
                const el = document.getElementById('liTab-' + t);
                if (el) el.style.display = btn.dataset.tab === t ? 'block' : 'none';
            });
            ['liFunctionChart','liSeniorityChart','liCompanySizeChart','liCountryChart','liOrganicPaidChart','liIndustryChart'].forEach(id => {
                if (chartInstances[id]) chartInstances[id].resize();
            });
        };
    });

    // ── Period Buttons ────────────────────────────────────────────────────────
    document.querySelectorAll('.li-period-btn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.li-period-btn').forEach(b => {
                b.style.background = '#fff'; b.style.color = '#374151'; b.style.borderColor = '#e2e8f0'; b.style.fontWeight = '400';
            });
            btn.style.background = '#0A66C2'; btn.style.color = '#fff'; btn.style.borderColor = '#0A66C2'; btn.style.fontWeight = '600';
            const period = btn.dataset.period;
            const { startDate, endDate } = _getPeriodDates(period);
            platformPeriodState.linkedin = { period, startDate, endDate };
            _refreshPlatformData('linkedin', startDate, endDate);
        };
    });
}

function updateYouTubeSection(data, trafficSources, devices, videos, demographics, prevAnalyticsRaw, subscriberSources, cardsRevenue) {
    const prevYt = state.previous.youtube || {};

    // ── Channel Identity Card ──────────────────────────────────────────────────
    const ch = data?.channel;
    if (ch) {
        const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        const subs   = data?.statistics?.subscribers || 0;
        const tvs    = data?.statistics?.totalViews  || 0;
        const tvids  = data?.statistics?.totalVideos || 0;
        setEl('ytChannelName',       ch.title || '');
        setEl('ytChannelUrl',        ch.customUrl ? `youtube.com/${ch.customUrl}` : '');
        setEl('ytChannelSubs',       formatNumber(subs));
        setEl('ytChannelTotalViews', formatNumber(tvs));
        setEl('ytChannelVideos',     formatNumber(tvids));
        setEl('ytChannelViewsPerVideo', tvids > 0 ? formatNumber(Math.round(tvs / tvids)) : '--');

        // Joined date + country
        const metaEl = document.getElementById('ytChannelMeta');
        if (metaEl && (ch.publishedAt || ch.country)) {
            const parts = [];
            if (ch.publishedAt) parts.push(`Joined ${new Date(ch.publishedAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`);
            if (ch.country) parts.push(ch.country);
            metaEl.textContent = parts.join(' · ');
            metaEl.style.display = 'block';
        }

        // Description (truncated to 2 lines)
        const descEl = document.getElementById('ytChannelDesc');
        if (descEl && ch.description) {
            descEl.textContent = ch.description;
            descEl.style.display = 'block';
        }

        const avatar = document.getElementById('ytChannelAvatar');
        if (avatar && ch.thumbnail) { avatar.src = ch.thumbnail; avatar.style.display = 'block'; }
    }

    // ── Period Analytics Metrics ───────────────────────────────────────────────
    // analytics may be nested under .metrics (route wraps it) or directly on .analytics
    const an = data?.analytics?.metrics || data?.analytics || {};

    const ytViews    = an.views      || data?.statistics?.totalViews || 0;
    const ytWatch    = Math.round((an.estimatedMinutesWatched || 0) / 60);
    const ytAvgDur   = an.averageViewDuration  || 0;
    const ytRetPct   = an.averageViewPercentage || 0;
    const ytSubs     = an.subscribersGained    || 0;
    const ytSubsLost = an.subscribersLost      || 0;
    const ytNetSubs  = ytSubs - ytSubsLost;
    const ytLikes    = an.likes    || 0;
    const ytDislikes = an.dislikes || 0;
    const ytComments = an.comments || 0;
    const ytShares   = an.shares   || 0;

    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setV('ytTotalViews',     formatNumber(ytViews));
    setV('ytWatchTime',      formatNumber(ytWatch));
    setV('ytAvgDuration',    formatDuration(ytAvgDur));
    setV('ytAvgRetentionPct', ytRetPct ? formatPercentage(ytRetPct) : '--');
    setV('ytSubsGained',     formatNumber(ytSubs));
    setV('ytNetSubs',        (ytNetSubs >= 0 ? '+' : '') + formatNumber(ytNetSubs));
    setV('ytLikes',          formatNumber(ytLikes));
    setV('ytComments',       formatNumber(ytComments));
    setV('ytSubsLost',       formatNumber(ytSubsLost));

    // % change badges — prefer live prior-period fetch, fall back to cached previous
    const livePrev = prevAnalyticsRaw?.metrics || prevAnalyticsRaw || null;
    const prevAn   = livePrev || prevYt?.analytics?.metrics || prevYt?.analytics || {};
    const prevWatch = prevAn.estimatedMinutesWatched ? Math.round(prevAn.estimatedMinutesWatched / 60) : null;
    const prevNet   = ((prevAn.subscribersGained || 0) - (prevAn.subscribersLost || 0)) || null;
    setMetricTrend('ytTotalViews',     ytViews,    prevAn.views || prevYt?.statistics?.totalViews);
    setMetricTrend('ytWatchTime',      ytWatch,    prevWatch);
    setMetricTrend('ytAvgDuration',    ytAvgDur,   prevAn.averageViewDuration);
    setMetricTrend('ytAvgRetentionPct', ytRetPct,  prevAn.averageViewPercentage);
    setMetricTrend('ytSubsGained',     ytSubs,     prevAn.subscribersGained);
    setMetricTrend('ytNetSubs',        ytNetSubs,  prevNet);
    setMetricTrend('ytLikes',          ytLikes,    prevAn.likes);
    setMetricTrend('ytComments',       ytComments, prevAn.comments);
    setMetricTrend('ytSubsLost',       ytSubsLost, prevAn.subscribersLost);

    // Secondary pill metrics (shares, dislikes, subs lost)
    _renderYtExtraMetrics(ytShares, ytDislikes, ytSubsLost);

    // Computed performance insight pills
    _renderYtInsightPills({ ytViews, ytWatch, ytLikes, ytDislikes, ytComments, ytShares, ytSubs, ytSubsLost, ytNetSubs, data });

    // ── Channel-level Card CTR + End Screen CTR + Revenue ─────────────────────
    _renderYtCardsRevenue(cardsRevenue);

    // ── Top Videos Summary Cards ───────────────────────────────────────────────
    const topVideosList = videos?.videos || [];
    if (topVideosList.length > 0) {
        _renderYtTopVideosSummary(topVideosList);
    }

    // ── Time Series Charts ─────────────────────────────────────────────────────
    const ts = data?.timeSeries?.timeSeries || [];
    const tsSection = document.getElementById('ytTimeSeriesSection');
    if (ts.length > 0) {
        if (tsSection) tsSection.style.display = 'block';
        const tsLabels = ts.map(d => {
            const dt = new Date(d.date);
            return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
        });

        // Views over time
        createLineChart('ytViewsTrendChart', {
            labels: tsLabels,
            datasets: [{ label: 'Views', data: ts.map(d => d.views), color: '#EF4444', fill: true }]
        });

        // Watch time over time (in hours)
        createLineChart('ytWatchTimeTrendChart', {
            labels: tsLabels,
            datasets: [{ label: 'Watch Hours', data: ts.map(d => Math.round(d.watchMinutes / 60)), color: '#F97316', fill: true }]
        });

        // Subscriber flow: gained vs lost
        createBarChart('ytSubsTrendChart', {
            labels: tsLabels,
            datasets: [
                { label: 'Gained', data: ts.map(d => d.subscribersGained), colors: '#10B981' },
                { label: 'Lost',   data: ts.map(d => -d.subscribersLost),  colors: '#EF4444' },
            ]
        });

        // Engagement over time: likes + comments + shares
        createLineChart('ytEngagementTrendChart', {
            labels: tsLabels,
            datasets: [
                { label: 'Likes',    data: ts.map(d => d.likes),    color: '#3B82F6', fill: false },
                { label: 'Comments', data: ts.map(d => d.comments), color: '#8B5CF6', fill: false },
                { label: 'Shares',   data: ts.map(d => d.shares),   color: '#10B981', fill: false },
            ]
        });
    } else {
        if (tsSection) tsSection.style.display = 'none';
    }

    // ── Engagement Breakdown + Retention ──────────────────────────────────────
    const engSection = document.getElementById('ytEngagementSection');
    const hasEngagement = ytLikes || ytDislikes || ytComments || ytShares;
    if (hasEngagement) {
        if (engSection) engSection.style.display = 'block';
        // Engagement breakdown bar chart
        createBarChart('ytEngagementBreakdownChart', {
            labels: ['Likes', 'Dislikes', 'Comments', 'Shares'],
            datasets: [{
                label: 'Count',
                data: [ytLikes, ytDislikes, ytComments, ytShares],
                colors: ['#3B82F6', '#EF4444', '#8B5CF6', '#10B981']
            }]
        });
    } else {
        if (engSection) engSection.style.display = 'none';
    }

    // Retention curve (inside engagement section)
    const retentionArr = data?.analytics?.retention;
    if (Array.isArray(retentionArr) && retentionArr.length > 0) {
        if (engSection) engSection.style.display = 'block';
        const labels = retentionArr.map((_, i) => `${Math.round(i / retentionArr.length * 100)}%`);
        const values = retentionArr.map(r => typeof r === 'object' ? (r.audienceWatchRatio || 0) * 100 : r);
        createLineChart('ytRetentionChart', {
            labels,
            datasets: [{ label: 'Retention %', data: values, color: '#EF4444', fill: true }]
        });
    } else {
        const retCard = document.getElementById('ytRetentionChart')?.closest('.chart-card');
        if (retCard) retCard.style.display = 'none';
    }

    // ── Traffic Sources ────────────────────────────────────────────────────────
    const trafficData = trafficSources?.trafficSources || data?.trafficSources || [];
    const trafficSection = document.getElementById('ytTrafficSection');
    if (trafficData.length > 0) {
        if (trafficSection) trafficSection.style.display = 'block';
        const top6 = trafficData.slice(0, 6);
        const trafficLabels = top6.map(d => _fmtTrafficSource(d.trafficSource || d.source || d.name || 'Unknown'));
        createDoughnutChart('ytTrafficChart', {
            labels: trafficLabels,
            values: top6.map(d => d.views || 0)
        });
        createDoughnutChart('ytTrafficWatchChart', {
            labels: trafficLabels,
            values: top6.map(d => Math.round((d.watchTime || 0) / 60))
        });
    } else {
        if (trafficSection) trafficSection.style.display = 'none';
    }

    // ── Devices ────────────────────────────────────────────────────────────────
    const deviceData = devices?.devices || data?.devices || [];
    const devicesSection = document.getElementById('ytDevicesSection');
    if (deviceData.length > 0) {
        if (devicesSection) devicesSection.style.display = 'block';
        const devLabels = deviceData.map(d => d.device || d.deviceType || d.name || 'Unknown');
        createDoughnutChart('ytDevicesChart', {
            labels: devLabels,
            values: deviceData.map(d => d.views || 0)
        });
        createHorizontalBarChart('ytDevicesWatchChart', {
            labels: devLabels,
            values: deviceData.map(d => Math.round((d.watchTime || 0) / 60)),
            colors: '#F97316'
        });
    } else {
        if (devicesSection) devicesSection.style.display = 'none';
    }

    // ── Geography ──────────────────────────────────────────────────────────────
    const countryData = data?.geography?.countries || [];
    const geoSection = document.getElementById('ytGeoSection');
    if (countryData.length > 0) {
        if (geoSection) geoSection.style.display = 'block';
        const top10 = countryData.slice(0, 10);
        const geoLabels = top10.map(c => c.country || c.name);
        createHorizontalBarChart('ytCountriesChart', {
            labels: geoLabels,
            values: top10.map(c => c.views || 0),
            colors: '#EF4444'
        });
        createHorizontalBarChart('ytCountriesWatchChart', {
            labels: geoLabels,
            values: top10.map(c => Math.round((c.watchTime || 0) / 60)),
            colors: '#F59E0B'
        });
        _renderYtGeoTable(countryData);
    } else {
        if (geoSection) geoSection.style.display = 'none';
    }

    // ── Demographics ───────────────────────────────────────────────────────────
    if (demographics?.demographics) {
        _renderYtDemographics(demographics.demographics);
    }

    // ── Subscriber Sources ─────────────────────────────────────────────────────
    _renderYtSubscriberSources(subscriberSources);

    // ── Upload Cadence ──────────────────────────────────────────────────────────
    const cadenceVideoList = videos?.videos || data?.topVideos;
    if (cadenceVideoList !== undefined) {
        updateVideosTable(cadenceVideoList || []);
        _renderYtCadence(cadenceVideoList || []);
    }
}

// Render channel-level Card CTR, End Screen CTR, and Revenue pills
function _renderYtCardsRevenue(data) {
    const container = document.getElementById('ytCardsRevenuePills');
    if (!container) return;
    if (!data || (!data.cards?.clicks && !data.endscreen?.clicks && !data.revenue)) {
        container.style.display = 'none';
        return;
    }

    const pills = [];
    if (data.cards?.ctr != null) {
        pills.push({ label: 'Card CTR', value: data.cards.ctr + '%', color: '#3B82F6', desc: `${formatNumber(data.cards.clicks)} clicks / ${formatNumber(data.cards.impressions)} impressions` });
    }
    if (data.endscreen?.ctr != null) {
        pills.push({ label: 'End Screen CTR', value: data.endscreen.ctr + '%', color: '#10B981', desc: `${formatNumber(data.endscreen.clicks)} clicks / ${formatNumber(data.endscreen.impressions)} impressions` });
    }
    if (data.revenue?.estimated != null) {
        pills.push({ label: 'Est. Revenue', value: '$' + data.revenue.estimated.toFixed(2), color: '#F59E0B', desc: 'Estimated earnings this period' });
    }
    if (data.revenue?.cpm != null) {
        pills.push({ label: 'CPM', value: '$' + data.revenue.cpm.toFixed(2), color: '#8B5CF6', desc: 'Cost per 1,000 monetized playbacks' });
    }

    if (pills.length === 0) { container.style.display = 'none'; return; }
    container.style.display = 'flex';
    container.innerHTML = `
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;width:100%;margin-bottom:8px;">Cards &amp; Monetisation</div>
        ${pills.map(p => `
            <div title="${p.desc}" style="display:flex;flex-direction:column;min-width:120px;padding:8px 14px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;cursor:default;">
                <div style="font-size:17px;font-weight:800;color:${p.color};line-height:1.1;">${p.value}</div>
                <div style="font-size:11px;color:#64748b;font-weight:600;margin-top:3px;text-transform:uppercase;letter-spacing:0.3px;">${p.label}</div>
            </div>`).join('')}`;
}

// Render top 5 videos by views, watch time, and engagement as quick-glance summary cards
function _renderYtTopVideosSummary(videos) {
    const container = document.getElementById('ytTopVideosSummary');
    if (!container) return;
    if (!videos || videos.length === 0) { container.style.display = 'none'; return; }

    const byViews = [...videos].sort((a, b) => {
        const av = a.statistics?.views || 0, bv = b.statistics?.views || 0;
        return bv - av;
    }).slice(0, 5);

    const byWatchTime = [...videos].sort((a, b) => {
        const aw = a.statistics?.estimatedMinutesWatched || 0;
        const bw = b.statistics?.estimatedMinutesWatched || 0;
        return bw - aw;
    }).slice(0, 5);

    const byEngagement = [...videos].sort((a, b) => {
        const ae = a.statistics?.views > 0 ? ((a.statistics.likes + a.statistics.comments) / a.statistics.views) : 0;
        const be = b.statistics?.views > 0 ? ((b.statistics.likes + b.statistics.comments) / b.statistics.views) : 0;
        return be - ae;
    }).slice(0, 5);

    const renderList = (title, icon, list, valueKey, valueFmt) => `
        <div style="flex:1;min-width:220px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;">
            <div style="font-size:12px;font-weight:700;color:#374151;margin-bottom:10px;">${icon} ${title}</div>
            ${list.map((v, i) => {
                const val = typeof valueKey === 'function' ? valueKey(v) : v.statistics?.[valueKey] || 0;
                return `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;${i < list.length - 1 ? 'border-bottom:1px solid #f8fafc;' : ''}">
                    <span style="font-size:11px;font-weight:700;color:#94a3b8;min-width:14px;">${i + 1}</span>
                    <span style="font-size:12px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${(v.title || '').replace(/"/g, '&quot;')}">${v.title || 'Untitled'}</span>
                    <span style="font-size:12px;font-weight:700;color:#EF4444;flex-shrink:0;">${valueFmt(val)}</span>
                </div>`;
            }).join('')}
        </div>`;

    container.style.display = 'flex';
    container.style.gap = '12px';
    container.style.flexWrap = 'wrap';
    container.style.marginBottom = '16px';
    container.innerHTML =
        renderList('Top by Views', '👁', byViews, 'views', v => formatNumber(v)) +
        (byWatchTime[0]?.statistics?.estimatedMinutesWatched > 0
            ? renderList('Top by Watch Time', '⏱', byWatchTime, 'estimatedMinutesWatched', v => formatNumber(Math.round(v / 60)) + ' hrs')
            : '') +
        renderList('Top by Engagement', '🔥', byEngagement, v => {
            const s = v.statistics || {};
            return s.views > 0 ? ((s.likes + s.comments) / s.views * 100) : 0;
        }, v => v.toFixed(2) + '%');
}

// Format raw YouTube traffic source enum values into human-readable labels
function _fmtTrafficSource(raw) {
    const map = {
        'YT_SEARCH':              'YouTube Search',
        'EXT_URL':                'External',
        'NO_LINK_EMBEDDED':       'Embedded',
        'NO_LINK_OTHER':          'Direct / Other',
        'SUBSCRIBER':             'Subscribers',
        'YT_CHANNEL':             'Channel Page',
        'YT_OTHER_PAGE':          'Other YT Page',
        'PLAYLIST':               'Playlist',
        'YT_PLAYLIST_PAGE':       'Playlist Page',
        'NOTIFICATION':           'Notifications',
        'END_SCREEN':             'End Screen',
        'CAMPAIGN_CARD':          'Cards',
        'VIDEO_REMIXES':          'Remixes',
        'SHORTS':                 'Shorts Feed',
    };
    return map[raw] || raw?.replace(/_/g, ' ')?.replace(/\b\w/g, c => c.toUpperCase()) || 'Unknown';
}

// Render secondary pill metrics below the 8 main cards: shares, dislikes, subs lost
function _renderYtExtraMetrics(shares, dislikes, subsLost) {
    const container = document.getElementById('ytExtraMetrics');
    if (!container) return;
    const items = [];
    if (shares > 0)   items.push({ label: 'Shares',    value: formatNumber(shares),   color: '#8B5CF6', icon: '↗' });
    if (dislikes > 0) items.push({ label: 'Dislikes',  value: formatNumber(dislikes), color: '#F97316', icon: '👎' });
    if (subsLost > 0) items.push({ label: 'Subs Lost', value: formatNumber(subsLost), color: '#EF4444', icon: '↓' });

    container.style.display = items.length > 0 ? 'flex' : 'none';
    container.innerHTML = items.map(({ label, value, color, icon }) => `
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:10px 18px;display:flex;align-items:center;gap:10px;min-width:140px;">
            <span style="font-size:20px;line-height:1;">${icon}</span>
            <div>
                <div style="font-size:18px;font-weight:800;color:${color};line-height:1.1;">${value}</div>
                <div style="font-size:11px;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:0.4px;margin-top:2px;">${label}</div>
            </div>
        </div>`).join('');
}

// Render computed performance insight pills
function _renderYtInsightPills({ ytViews, ytWatch, ytLikes, ytDislikes, ytComments, ytShares, ytSubs, ytSubsLost, ytNetSubs, data }) {
    const container = document.getElementById('ytInsightPills');
    if (!container) return;

    const pills = [];

    // Engagement rate: (likes + comments + shares) / views
    if (ytViews > 0 && (ytLikes || ytComments || ytShares)) {
        const engRate = ((ytLikes + ytComments + ytShares) / ytViews * 100).toFixed(2);
        const color = parseFloat(engRate) >= 5 ? '#10B981' : parseFloat(engRate) >= 2 ? '#F59E0B' : '#EF4444';
        pills.push({ label: 'Engagement Rate', value: engRate + '%', color, desc: '(Likes+Comments+Shares)/Views' });
    }

    // Like rate
    if (ytViews > 0 && ytLikes > 0) {
        const lr = (ytLikes / ytViews * 100).toFixed(2);
        pills.push({ label: 'Like Rate', value: lr + '%', color: '#3B82F6', desc: 'Likes per 100 views' });
    }

    // Comment rate
    if (ytViews > 0 && ytComments > 0) {
        const cr = (ytComments / ytViews * 100).toFixed(3);
        pills.push({ label: 'Comment Rate', value: cr + '%', color: '#8B5CF6', desc: 'Comments per 100 views' });
    }

    // Like/Dislike ratio
    if (ytLikes > 0 && ytDislikes > 0) {
        const ratio = (ytLikes / ytDislikes).toFixed(1);
        const rColor = parseFloat(ratio) >= 10 ? '#10B981' : parseFloat(ratio) >= 5 ? '#F59E0B' : '#EF4444';
        pills.push({ label: 'Like/Dislike Ratio', value: ratio + ':1', color: rColor, desc: 'Likes per dislike' });
    } else if (ytLikes > 0 && ytDislikes === 0) {
        pills.push({ label: 'Like/Dislike Ratio', value: '∞', color: '#10B981', desc: 'No dislikes recorded' });
    }

    // Avg views per day (period)
    const ts = data?.timeSeries?.timeSeries || [];
    if (ts.length > 0 && ytViews > 0) {
        const avgPerDay = Math.round(ytViews / ts.length);
        pills.push({ label: 'Avg Views / Day', value: formatNumber(avgPerDay), color: '#EF4444', desc: 'Average daily views this period' });
    }

    // Avg subs per day
    if (ts.length > 0 && ytSubs > 0) {
        const avgSubsPerDay = (ytSubs / ts.length).toFixed(1);
        pills.push({ label: 'Avg Subs / Day', value: avgSubsPerDay, color: '#10B981', desc: 'Subscribers gained per day' });
    }

    // Subscriber retention rate: net / gained
    if (ytSubs > 0) {
        const retentionRate = (ytNetSubs / ytSubs * 100).toFixed(0);
        const rColor = parseInt(retentionRate) >= 80 ? '#10B981' : parseInt(retentionRate) >= 50 ? '#F59E0B' : '#EF4444';
        pills.push({ label: 'Sub Retention', value: retentionRate + '%', color: rColor, desc: 'Net subs / subs gained' });
    }

    if (pills.length === 0) { container.style.display = 'none'; return; }
    container.style.display = 'flex';

    const header = container.querySelector('div');
    const pillsHtml = pills.map(({ label, value, color, desc }) => `
        <div title="${desc}" style="display:flex;flex-direction:column;min-width:120px;padding:8px 14px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;cursor:default;">
            <div style="font-size:17px;font-weight:800;color:${color};line-height:1.1;">${value}</div>
            <div style="font-size:11px;color:#64748b;font-weight:600;margin-top:3px;text-transform:uppercase;letter-spacing:0.3px;">${label}</div>
        </div>`).join('');
    container.innerHTML = `<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;width:100%;margin-bottom:8px;">Performance Insights</div>${pillsHtml}`;
}

// Render upload cadence: avg views by day-of-week + upload count by day-of-week
function _renderYtCadence(videos) {
    const section = document.getElementById('ytCadenceSection');
    if (!section || !videos || videos.length === 0) {
        if (section) section.style.display = 'none';
        return;
    }

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const viewsByDay   = [0, 0, 0, 0, 0, 0, 0];
    const countByDay   = [0, 0, 0, 0, 0, 0, 0];

    videos.forEach(v => {
        const pub = v.publishedAt || v.snippet?.publishedAt;
        if (!pub) return;
        const dow = new Date(pub).getDay();
        const views = v.statistics?.viewCount || v.views || 0;
        viewsByDay[dow] += views;
        countByDay[dow]++;
    });

    // Avg views per day of week
    const avgViewsByDay = viewsByDay.map((total, i) => countByDay[i] > 0 ? Math.round(total / countByDay[i]) : 0);
    const maxAvg = Math.max(...avgViewsByDay);

    if (maxAvg === 0) { section.style.display = 'none'; return; }
    section.style.display = 'block';

    // Find best day
    const bestDayIdx = avgViewsByDay.indexOf(maxAvg);
    const bestDayEl = document.getElementById('ytBestDayCallout');
    if (bestDayEl) {
        bestDayEl.style.display = 'block';
        bestDayEl.innerHTML = `🏆 <strong>${days[bestDayIdx]}</strong> is your best performing day — videos published on ${days[bestDayIdx]} average <strong>${formatNumber(maxAvg)}</strong> views`;
    }

    // Avg views by day of week bar chart
    const barColors = avgViewsByDay.map((v, i) => i === bestDayIdx ? '#EF4444' : '#fca5a5');
    createBarChart('ytCadenceChart', {
        labels: days,
        datasets: [{ label: 'Avg Views', data: avgViewsByDay, colors: barColors }]
    });

    // Upload frequency (count) bar chart
    const freqColors = countByDay.map((v, i) => i === bestDayIdx ? '#B91C1C' : '#e2e8f0');
    createBarChart('ytUploadFreqChart', {
        labels: days,
        datasets: [{ label: 'Videos Published', data: countByDay, colors: freqColors }]
    });
}

// Render ranked country table below the geo charts
function _renderYtGeoTable(countries) {
    const container = document.getElementById('ytGeoTable');
    if (!container) return;
    if (!countries || countries.length === 0) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';
    const top = countries.slice(0, 20);
    const total = top.reduce((s, c) => s + (c.views || 0), 0);

    // Country code to flag emoji helper
    const countryFlag = (code) => {
        if (!code || code.length !== 2) return '';
        try {
            return String.fromCodePoint(...[...code.toUpperCase()].map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
        } catch (e) { return ''; }
    };

    container.innerHTML = `
        <div class="chart-card" style="margin-top:0;">
            <div class="chart-header"><h3>Top Countries — Ranked</h3></div>
            <div style="padding:12px 20px;">
                ${top.map((c, i) => {
                    const pct  = total > 0 ? Math.round((c.views / total) * 100) : (c.percentage || 0);
                    const code = c.countryCode || c.country_code || (c.country?.length === 2 ? c.country : '');
                    const flag = countryFlag(code);
                    const name = c.country || c.name || code || 'Unknown';
                    const rank = i < 3
                        ? ['🥇','🥈','🥉'][i]
                        : `<span style="font-weight:700;color:#94a3b8;font-size:12px;">#${i+1}</span>`;
                    return `<div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid #f1f5f9;">
                        <div style="width:28px;text-align:center;flex-shrink:0;">${rank}</div>
                        <div style="flex:1;min-width:0;">
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                                <span style="font-size:13px;font-weight:500;color:#374151;">${flag ? flag + ' ' : ''}${name}</span>
                                <span style="font-size:12px;font-weight:700;color:#EF4444;white-space:nowrap;">${formatNumber(c.views || 0)} <span style="font-weight:400;color:#94a3b8;">(${pct}%)</span></span>
                            </div>
                            <div style="height:5px;background:#f1f5f9;border-radius:3px;overflow:hidden;">
                                <div style="height:100%;width:${Math.min(pct, 100)}%;background:linear-gradient(90deg,#EF4444,#F87171);border-radius:3px;transition:width 0.4s ease;"></div>
                            </div>
                        </div>
                    </div>`;
                }).join('')}
            </div>
        </div>`;
}

// Render subscriber sources doughnut + ranked list
function _renderYtSubscriberSources(data) {
    const section = document.getElementById('ytSubscriberSourcesSection');
    if (!section) return;
    const sources = data?.sources || [];
    if (sources.length === 0) { section.style.display = 'none'; return; }
    section.style.display = 'block';

    // Format the source field into human-readable labels
    const _fmtSubSource = (raw) => {
        const map = {
            'SUBSCRIBED':   'Subscribers',
            'UNSUBSCRIBED': 'Non-subscribers',
        };
        return map[raw] || _fmtTrafficSource(raw);
    };
    const sourceLabels = sources.map(s => _fmtSubSource(s.source));
    const sourceValues = sources.map(s => s.views || 0);
    const palette = ['#EF4444','#3B82F6','#10B981','#F59E0B','#8B5CF6','#EC4899','#06B6D4','#84CC16'];

    createDoughnutChart('ytSubscriberSourcesChart', {
        labels: sourceLabels,
        values: sourceValues,
        colors: palette.slice(0, sources.length)
    });

    const listEl = document.getElementById('ytSubscriberSourcesList');
    if (listEl) {
        const total = sourceValues.reduce((a, b) => a + b, 0);
        listEl.innerHTML = sources.map((s, i) => {
            const pct = s.percentage || (total > 0 ? ((s.views / total) * 100).toFixed(1) : 0);
            return `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f1f5f9;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:${palette[i % palette.length]};flex-shrink:0;display:inline-block;"></span>
                    <span style="font-size:13px;">${_fmtSubSource(s.source)}</span>
                </div>
                <div style="text-align:right;">
                    <span style="font-size:13px;font-weight:700;">${formatNumber(s.views)}</span>
                    <span style="font-size:11px;color:#94a3b8;margin-left:4px;">${pct}%</span>
                </div>
            </div>`;
        }).join('');
    }
}

// Render age group bar chart + gender doughnut
function _renderYtDemographics(demographics) {
    const section = document.getElementById('ytDemographicsSection');
    if (!section) return;

    const ageGroups = demographics.ageGroups || [];
    const gender    = demographics.gender    || {};

    if (ageGroups.length === 0 && !gender.male) {
        section.style.display = 'block';
        section.innerHTML = `<div style="padding:24px;text-align:center;background:#fff;border:1px solid #e2e8f0;border-radius:12px;">
            <div style="font-size:32px;margin-bottom:8px;">📊</div>
            <div style="font-weight:700;color:#1e293b;margin-bottom:6px;">Demographics Not Yet Available</div>
            <div style="font-size:13px;color:#64748b;max-width:420px;margin:0 auto;line-height:1.6;">
                YouTube requires a minimum threshold of subscribers and watch time before demographic data (age, gender) is unlocked in the Analytics API. Keep growing your channel — this will populate automatically once the threshold is met.
            </div>
        </div>`;
        return;
    }
    section.style.display = 'block';

    // ── Primary Audience callout ──────────────────────────────────────────────
    const callout = document.getElementById('ytPrimaryAudienceCallout');
    if (callout) {
        const parts = [];

        // Top age group
        if (ageGroups.length > 0) {
            const topAge = [...ageGroups].sort((a, b) => parseFloat(b.percentage) - parseFloat(a.percentage))[0];
            if (topAge) {
                const label = (topAge.age || '').replace('age', '').replace('_', '–');
                parts.push(`<strong>Ages ${label}</strong> are your largest audience (${parseFloat(topAge.percentage).toFixed(1)}%)`);
            }
        }

        // Dominant gender
        const gEntries = Object.entries(gender).filter(([, v]) => v > 0);
        if (gEntries.length > 0) {
            const topGender = gEntries.sort((a, b) => b[1] - a[1])[0];
            const gLabel = topGender[0].charAt(0).toUpperCase() + topGender[0].slice(1);
            parts.push(`<strong>${gLabel}</strong> viewers make up ${parseFloat(topGender[1]).toFixed(1)}%`);
        }

        if (parts.length > 0) {
            callout.innerHTML = `<span style="font-size:15px;margin-right:6px;">👥</span><strong>Primary Audience:</strong> ${parts.join(' · ')}`;
            callout.style.display = 'block';
        } else {
            callout.style.display = 'none';
        }
    }

    if (ageGroups.length > 0 && document.getElementById('ytAgeChart')) {
        createHorizontalBarChart('ytAgeChart', {
            labels: ageGroups.map(a => a.age?.replace('age', '').replace('_', '–') || a.age),
            values: ageGroups.map(a => parseFloat(a.percentage).toFixed(1)),
            colors: '#8B5CF6'
        });
    }
    if ((gender.male || gender.female) && document.getElementById('ytGenderChart')) {
        const gLabels = [], gValues = [], gColors = [];
        if (gender.male)   { gLabels.push('Male');   gValues.push(parseFloat(gender.male).toFixed(1));   gColors.push('#3B82F6'); }
        if (gender.female) { gLabels.push('Female'); gValues.push(parseFloat(gender.female).toFixed(1)); gColors.push('#EC4899'); }
        if (gender.other)  { gLabels.push('Other');  gValues.push(parseFloat(gender.other).toFixed(1));  gColors.push('#94a3b8'); }
        createDoughnutChart('ytGenderChart', { labels: gLabels, values: gValues, colors: gColors });
    }
}

const _postsTableSort = {};
const _postsTableStore = {};

function updatePostsTable(tableId, posts, platform = 'instagram') {
    const table = document.getElementById(tableId);
    if (!table) return;

    // Store posts for later reference
    const platformKey = tableId.includes('ig') ? 'instagram' :
        tableId.includes('fb') ? 'facebook' :
            tableId.includes('li') ? 'linkedin' : 'youtube';
    state.posts[platformKey] = posts;
    _postsTableStore[tableId] = posts;

    if (!_postsTableSort[tableId]) _postsTableSort[tableId] = { col: null, dir: 'desc' };
    const sortState = _postsTableSort[tableId];

    const pageKey = tableId.replace('Table','');
    _tablePage[pageKey] = 1;
    if (!_tablePage[pageKey]) _tablePage[pageKey] = 1;
    const paginationId = tableId.replace('Table', 'Pagination');

    function renderRows(list) {
        const sorted = sortState.col ? _sortList(list, sortState.col, sortState.dir) : list;
        const page = _tablePage[pageKey] || 1;
        const paged = sorted.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
        const tbody = table.querySelector('tbody');
        tbody.innerHTML = paged.map((post) => {
            const origIdx = state.posts[platformKey].indexOf(post);
            const idxRef = origIdx >= 0 ? origIdx : 0;
            return `
        <tr data-platform="${platformKey}" onclick="openPostDetail(state.posts['${platformKey}'][${idxRef}], '${platformKey}')" title="Click to view details">
          <td>${(post.caption || post.message || post.text || 'Post').substring(0, 40)}...</td>
          <td>${post.media_type || post.type || '-'}</td>
          <td>${formatNumber(post.like_count || post.likes || (typeof post.reactions === 'number' ? post.reactions : post.reactions?.summary?.total_count) || 0)}</td>
          <td>${formatNumber(post.comments_count || post.comments?.summary?.total_count || (typeof post.comments === 'number' ? post.comments : 0))}</td>
          <td>${formatNumber(post.insights?.saved || post.saves || 0)}</td>
          <td>${formatNumber(post.shares?.count || (typeof post.shares === 'number' ? post.shares : 0))}</td>
          <td>${formatNumber(post.insights?.reach || post.reach || 0)}</td>
        </tr>`;
        }).join('');
        window[`_page_${pageKey}`] = (p) => { _tablePage[pageKey] = p; renderRows(_postsTableStore[tableId] || []); };
        _renderPagination(paginationId, sorted.length, page, `_page_${pageKey}`);
    }

    renderRows(posts);

    const thead = table.querySelector('thead tr');
    if (thead && !thead.dataset.sortBound) {
        thead.dataset.sortBound = '1';
        thead.querySelectorAll('th[data-sort]').forEach(th => {
            th.addEventListener('click', () => {
                const col = th.dataset.sort;
                if (sortState.col === col) {
                    sortState.dir = sortState.dir === 'desc' ? 'asc' : 'desc';
                } else {
                    sortState.col = col;
                    sortState.dir = 'desc';
                }
                _tablePage[pageKey] = 1;
                thead.querySelectorAll('th[data-sort]').forEach(t => t.querySelector('.sort-ind')?.remove());
                const ind = document.createElement('span');
                ind.className = 'sort-ind';
                ind.style.cssText = 'margin-left:4px;font-size:10px;';
                ind.textContent = sortState.dir === 'desc' ? '▼' : '▲';
                th.appendChild(ind);
                renderRows(_postsTableStore[tableId] || []);
            });
        });
    }
}

// Sort + pagination state for videos table
const ytTableSort = { col: 'views', dir: 'desc' };
const ytTablePage = { current: 1, size: 25, filtered: [] };

function updateVideosTable(videos) {
    const table = document.getElementById('ytVideosTable');
    if (!table) return;

    state.posts.youtube = videos;

    // Clear search + reset to page 1 when new data arrives
    const searchInput = document.getElementById('ytVideoSearch');
    if (searchInput) { searchInput.value = ''; searchInput.style.borderColor = '#e2e8f0'; }
    ytTablePage.current = 1;
    ytTablePage.filtered = videos || [];

    // Update count badge
    const countEl = document.getElementById('ytVideoCount');
    if (countEl) countEl.textContent = videos?.length ? `${videos.length} videos` : '';

    const tbody = table.querySelector('tbody');
    if (!videos || videos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#64748b;padding:2rem;">No video data available.</td></tr>';
        const pg = document.getElementById('ytVideosPagination');
        if (pg) pg.style.display = 'none';
        return;
    }

    // Attach sort listeners to thead once
    const thead = table.querySelector('thead tr');
    if (thead && !thead.dataset.sortBound) {
        thead.dataset.sortBound = '1';
        thead.querySelectorAll('th[data-sort]').forEach(th => {
            th.style.cursor = 'pointer';
            th.style.userSelect = 'none';
            th.addEventListener('click', () => {
                const col = th.dataset.sort;
                if (ytTableSort.col === col) {
                    ytTableSort.dir = ytTableSort.dir === 'desc' ? 'asc' : 'desc';
                } else {
                    ytTableSort.col = col;
                    ytTableSort.dir = 'desc';
                }
                ytTablePage.current = 1;
                _renderYtVideosRows(ytTablePage.filtered);
                thead.querySelectorAll('th[data-sort]').forEach(t => t.querySelector('.sort-ind')?.remove());
                const ind = document.createElement('span');
                ind.className = 'sort-ind';
                ind.style.cssText = 'margin-left:4px;font-size:10px;';
                ind.textContent = ytTableSort.dir === 'desc' ? '▼' : '▲';
                th.appendChild(ind);
            });
        });
    }

    _renderYtVideosRows(videos);
}

function _renderYtVideosRows(videos) {
    const table = document.getElementById('ytVideosTable');
    if (!table) return;
    const tbody = table.querySelector('tbody');

    // Sort
    const col = ytTableSort.col;
    const dir = ytTableSort.dir === 'desc' ? -1 : 1;
    const sorted = [...videos].sort((a, b) => {
        const getVal = v => {
            const views    = v.statistics?.views    || v.statistics?.viewCount    || v.views    || 0;
            const likes    = v.statistics?.likes    || v.statistics?.likeCount    || v.likes    || 0;
            const comments = v.statistics?.comments || v.statistics?.commentCount || v.comments || 0;
            if (col === 'views')     return views;
            if (col === 'likes')     return likes;
            if (col === 'comments')  return comments;
            if (col === 'engScore')  return views > 0 ? ((likes + comments) / views) * 100 : 0;
            if (col === 'watchTime') return v.statistics?.estimatedMinutesWatched || 0;
            if (col === 'date')      return new Date(v.publishedAt || 0).getTime();
            return 0;
        };
        return dir * (getVal(b) - getVal(a));
    });

    // Paginate
    const pageSize = ytTablePage.size;
    const totalPages = Math.ceil(sorted.length / pageSize);
    const page = Math.max(1, Math.min(ytTablePage.current, totalPages));
    ytTablePage.current = page;
    const start = (page - 1) * pageSize;
    const paginated = sorted.slice(start, start + pageSize);

    tbody.innerHTML = paginated.map((video) => {
        const videoId  = video.id || video.videoId;
        const title    = video.title || video.snippet?.title || 'Untitled';
        const thumb    = video.thumbnail || video.snippet?.thumbnails?.default?.url || '';
        const views    = video.statistics?.views    || video.statistics?.viewCount    || video.views    || 0;
        const likes    = video.statistics?.likes    || video.statistics?.likeCount    || video.likes    || 0;
        const comments = video.statistics?.comments || video.statistics?.commentCount || video.comments || 0;
        const watchMins = video.statistics?.estimatedMinutesWatched || 0;
        const watchHrs = watchMins > 0 ? formatNumber(Math.round(watchMins / 60)) : '--';
        const dur = formatIsoDuration(video.duration || video.contentDetails?.duration);
        const engScore = views > 0 ? ((likes + comments) / views * 100).toFixed(2) : '--';
        const engColor = engScore !== '--'
            ? (parseFloat(engScore) >= 5 ? '#10B981' : parseFloat(engScore) >= 2 ? '#F59E0B' : '#94a3b8')
            : '#94a3b8';
        const posted   = video.publishedAt ? new Date(video.publishedAt).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '--';
        const ytUrl    = videoId ? `https://www.youtube.com/watch?v=${videoId}` : '';
        const origIdx = state.posts.youtube.indexOf(video);
        return `
        <tr onclick="openYouTubeModal('${videoId}', ${origIdx})"
            style="cursor:pointer;"
            onmouseover="this.style.background='#fef2f2'"
            onmouseout="this.style.background=''">
          <td>
            <div style="display:flex;align-items:center;gap:8px;">
              ${thumb ? `<img src="${thumb}" style="width:48px;height:28px;border-radius:4px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">` : ''}
              <div style="min-width:0;">
                <div style="font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px;" title="${title.replace(/"/g,'&quot;')}">${title}</div>
              </div>
            </div>
          </td>
          <td style="font-size:12px;color:#64748b;white-space:nowrap;">${posted}</td>
          <td>${formatNumber(views)}</td>
          <td>${watchHrs}</td>
          <td>${formatNumber(likes)}</td>
          <td>${formatNumber(comments)}</td>
          <td style="font-weight:600;color:${engColor};">${engScore !== '--' ? engScore + '%' : '--'}</td>
          <td>${dur}</td>
          <td><a href="${ytUrl}" target="_blank" onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:#EF4444;color:#fff;border-radius:6px;font-size:11px;font-weight:600;text-decoration:none;white-space:nowrap;">▶ View</a></td>
        </tr>`;
    }).join('');

    // Update pagination controls
    _renderYtPagination(sorted.length, page, totalPages);
}

function _renderYtPagination(total, page, totalPages) {
    const pg = document.getElementById('ytVideosPagination');
    if (!pg) return;

    if (totalPages <= 1) { pg.style.display = 'none'; return; }
    pg.style.display = 'flex';

    const pageSize = ytTablePage.size;
    const start = (page - 1) * pageSize + 1;
    const end = Math.min(page * pageSize, total);

    const info = document.getElementById('ytPageInfo');
    if (info) info.textContent = `Showing ${start}–${end} of ${total} videos`;

    // Disable/enable nav buttons
    const btnFirst = document.getElementById('ytPageFirst');
    const btnPrev  = document.getElementById('ytPagePrev');
    const btnNext  = document.getElementById('ytPageNext');
    const btnLast  = document.getElementById('ytPageLast');
    const disabled = 'opacity:0.4;cursor:not-allowed;';
    const enabled  = 'opacity:1;cursor:pointer;';
    if (btnFirst) btnFirst.style.cssText += page === 1 ? disabled : enabled;
    if (btnPrev)  btnPrev.style.cssText  += page === 1 ? disabled : enabled;
    if (btnNext)  btnNext.style.cssText  += page === totalPages ? disabled : enabled;
    if (btnLast)  btnLast.style.cssText  += page === totalPages ? disabled : enabled;

    // Page number buttons (show up to 5 around current)
    const numContainer = document.getElementById('ytPageNumbers');
    if (numContainer) {
        const range = [];
        const delta = 2;
        for (let i = Math.max(1, page - delta); i <= Math.min(totalPages, page + delta); i++) {
            range.push(i);
        }
        numContainer.innerHTML = range.map(p => `
            <button onclick="_ytPageNav(${p})"
                style="padding:5px 10px;border:1px solid ${p === page ? '#EF4444' : '#e2e8f0'};
                border-radius:6px;background:${p === page ? '#EF4444' : '#fff'};
                color:${p === page ? '#fff' : '#374151'};cursor:pointer;font-size:12px;font-weight:${p === page ? '700' : '400'};">
                ${p}
            </button>`).join('');
    }

    // Sync page size selector
    const sizeEl = document.getElementById('ytPageSize');
    if (sizeEl) sizeEl.value = String(pageSize);
}

function _ytPageNav(target) {
    const total = ytTablePage.filtered.length;
    const totalPages = Math.ceil(total / ytTablePage.size);
    if (target === 'first') ytTablePage.current = 1;
    else if (target === 'prev')  ytTablePage.current = Math.max(1, ytTablePage.current - 1);
    else if (target === 'next')  ytTablePage.current = Math.min(totalPages, ytTablePage.current + 1);
    else if (target === 'last')  ytTablePage.current = totalPages;
    else ytTablePage.current = parseInt(target);
    _renderYtVideosRows(ytTablePage.filtered);
    // Scroll table into view smoothly
    document.getElementById('ytVideosTable')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function _ytChangePageSize(val) {
    ytTablePage.size = parseInt(val);
    ytTablePage.current = 1;
    _renderYtVideosRows(ytTablePage.filtered);
}

// Filter videos table by search term
function _filterYtVideos(query) {
    const all = state.posts.youtube || [];
    const q = (query || '').toLowerCase().trim();
    const filtered = q ? all.filter(v => {
        const title = (v.title || v.snippet?.title || '').toLowerCase();
        return title.includes(q);
    }) : all;
    ytTablePage.filtered = filtered;
    ytTablePage.current = 1;
    _renderYtVideosRows(filtered);

    const input = document.getElementById('ytVideoSearch');
    if (input) {
        input.style.borderColor = q && filtered.length === 0 ? '#EF4444' : q ? '#10B981' : '#e2e8f0';
        input.title = q ? `${filtered.length} of ${all.length} videos match` : '';
    }
}

// ========================================
// Comparison
// ========================================

async function loadPostsForComparison(column, platform) {
    const selectId = `comparePost${column}`;
    const select = document.getElementById(selectId);

    if (!platform) {
        select.innerHTML = '<option value="">Select Post</option>';
        return;
    }

    select.innerHTML = '<option value="">Loading...</option>';

    try {
        let posts = [];
        switch (platform) {
            case 'instagram':
                const igData = await api.getInstagramMedia(20);
                posts = (igData.media || []).map(p => ({ id: p.id, title: p.caption?.substring(0, 50) || 'Post' }));
                break;
            case 'facebook':
                const fbData = await api.getFacebookPosts(20);
                posts = (fbData.posts || []).map(p => ({ id: p.id, title: p.message?.substring(0, 50) || 'Post' }));
                break;
            case 'linkedin':
                const liData = await api.getLinkedInShares(20);
                posts = (liData.shares || []).map(p => ({ id: p.activity, title: p.text?.substring(0, 50) || 'Post' }));
                break;
            case 'youtube':
                const ytData = await api.getYouTubeVideos(20);
                posts = (ytData.videos || []).map(v => ({ id: v.id, title: v.title?.substring(0, 50) || 'Video' }));
                break;
            case 'twitter':
                const twData = await api.getTwitterTweets(20);
                posts = (twData.tweets || []).map(t => ({ id: t.id, title: t.text?.substring(0, 50) || 'Tweet' }));
                break;
        }

        select.innerHTML = '<option value="">Select Post</option>' +
            posts.map(p => `<option value="${p.id}">${p.title}</option>`).join('');
    } catch (error) {
        console.error('Error loading posts:', error);
        select.innerHTML = '<option value="">Error loading posts</option>';
    }
}

async function runComparison() {
    const platform1 = document.getElementById('comparePlatform1').value;
    const platform2 = document.getElementById('comparePlatform2').value;
    const postId1 = document.getElementById('comparePost1').value;
    const postId2 = document.getElementById('comparePost2').value;

    if (!platform1 || !postId1 || !platform2 || !postId2) {
        showToast('Please select both platforms and posts to compare', 'warning');
        return;
    }

    showLoading(true);

    try {
        const result = await api.compareMetrics(platform1, postId1, postId2);
        displayComparisonResults(result);
    } catch (error) {
        console.error('Comparison error:', error);
        showToast('Failed to compare posts', 'error');
    } finally {
        showLoading(false);
    }
}

function displayComparisonResults(result) {
    const container = document.getElementById('compareResults');
    if (!container) return;

    const { comparison, differences } = result;
    const m1 = comparison?.video1?.metrics || comparison?.post1?.metrics || {};
    const m2 = comparison?.video2?.metrics || comparison?.post2?.metrics || {};

    // Friendly metric labels
    const METRIC_LABELS = {
        views: 'Views', estimatedMinutesWatched: 'Watch Time (mins)', averageViewDuration: 'Avg View Duration (s)',
        averageViewPercentage: 'Avg Retention %', likes: 'Likes', dislikes: 'Dislikes',
        comments: 'Comments', shares: 'Shares', subscribersGained: 'Subs Gained',
        subscribersLost: 'Subs Lost', cardClicks: 'Card Clicks', cardImpressions: 'Card Impressions',
        endscreenClicks: 'End Screen Clicks', endscreenImpressions: 'End Screen Impressions',
    };

    const allKeys = [...new Set([...Object.keys(m1), ...Object.keys(m2)])];

    const fmtVal = (v, key) => {
        if (v == null || v === undefined) return '--';
        if (key === 'estimatedMinutesWatched') return formatNumber(Math.round(v / 60)) + ' hrs';
        if (key === 'averageViewDuration') return formatDuration(v);
        if (key === 'averageViewPercentage') return formatPercentage(v);
        return typeof v === 'number' ? formatNumber(Math.round(v * 100) / 100) : v;
    };

    const rows = allKeys.map(key => {
        const v1 = m1[key] ?? null;
        const v2 = m2[key] ?? null;
        const diff = differences?.[key];
        const winner = (v1 != null && v2 != null)
            ? (v1 > v2 ? 1 : v1 < v2 ? 2 : 0)
            : 0;
        const diffText = diff
            ? `<span style="font-size:11px;color:${diff.absolute >= 0 ? '#10B981' : '#EF4444'};">${diff.absolute >= 0 ? '+' : ''}${typeof diff.absolute === 'number' ? formatNumber(Math.round(diff.absolute * 100) / 100) : diff.absolute} (${diff.percentage}%)</span>`
            : '';
        return `<tr>
            <td style="font-weight:600;color:#374151;font-size:13px;">${METRIC_LABELS[key] || key}</td>
            <td style="text-align:center;font-weight:${winner === 1 ? '800' : '400'};color:${winner === 1 ? '#10B981' : '#374151'};font-size:13px;">${fmtVal(v1, key)}${winner === 1 ? ' 🏆' : ''}</td>
            <td style="text-align:center;font-weight:${winner === 2 ? '800' : '400'};color:${winner === 2 ? '#10B981' : '#374151'};font-size:13px;">${fmtVal(v2, key)}${winner === 2 ? ' 🏆' : ''}</td>
            <td style="text-align:center;">${diffText}</td>
        </tr>`;
    }).join('');

    container.innerHTML = `
        <div style="margin-top:16px;">
            <h3 style="font-size:16px;font-weight:700;color:#1e293b;margin-bottom:12px;">Comparison Results</h3>
            <table class="data-table" style="width:100%;">
                <thead>
                    <tr>
                        <th style="text-align:left;">Metric</th>
                        <th style="text-align:center;">Video 1</th>
                        <th style="text-align:center;">Video 2</th>
                        <th style="text-align:center;">Difference</th>
                    </tr>
                </thead>
                <tbody>${rows || '<tr><td colspan="4" style="text-align:center;color:#64748b;padding:2rem;">No metrics available to compare.</td></tr>'}</tbody>
            </table>
        </div>`;
}

// ========================================
// PDF Export
// ========================================

async function exportToPDF() {
    showLoading(true);
    showToast('Generating PDF report...', 'info');

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');

        // Add title
        doc.setFontSize(24);
        doc.setTextColor(139, 92, 246);
        doc.text('Social Media Analytics Report', 20, 20);

        doc.setFontSize(12);
        doc.setTextColor(100);
        doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 30);

        // Add metrics summary
        doc.setFontSize(16);
        doc.setTextColor(26, 26, 26);
        doc.text('Summary', 20, 45);

        doc.setFontSize(11);
        let y = 55;

        const metrics = [
            `Instagram Followers: ${formatNumber(state.data.instagram?.followers || 0)}`,
            `Facebook Page Likes: ${formatNumber(state.data.facebook?.page?.fan_count || state.data.facebook?.followers || 0)}`,
            `LinkedIn Followers: ${formatNumber(state.data.linkedin?.followers || 0)}`,
            `YouTube Subscribers: ${formatNumber(state.data.youtube?.statistics?.subscribers || 0)}`
        ];

        metrics.forEach(metric => {
            doc.text(metric, 25, y);
            y += 8;
        });

        // Capture current section charts
        const activeSection = document.querySelector('.section.active');
        if (activeSection) {
            try {
                const canvas = await html2canvas(activeSection, { scale: 1.5 });
                const imgData = canvas.toDataURL('image/png');

                // Add to PDF (scaled to fit)
                const imgWidth = 170;
                const imgHeight = (canvas.height * imgWidth) / canvas.width;

                if (y + imgHeight > 280) {
                    doc.addPage();
                    y = 20;
                }

                doc.addImage(imgData, 'PNG', 20, y + 10, imgWidth, Math.min(imgHeight, 200));
            } catch (e) {
                console.log('Could not capture charts:', e);
            }
        }

        // Save PDF
        doc.save('social-media-analytics-report.pdf');
        showToast('PDF report downloaded!', 'success');

    } catch (error) {
        console.error('PDF export error:', error);
        showToast('Failed to generate PDF', 'error');
    } finally {
        showLoading(false);
    }
}

// ========================================
// UI Helpers
// ========================================

function showLoading(show) {
    state.loading = show;
    if (elements.loadingOverlay) {
        elements.loadingOverlay.classList.toggle('active', show);
    }
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    toast.innerHTML = `<span>${icons[type] || ''}</span> ${message}`;
    elements.toastContainer?.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideIn 0.25s ease reverse';
        setTimeout(() => toast.remove(), 250);
    }, 3000);
}
