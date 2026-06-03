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
    // Auto-navigate to a section if URL hash specifies one (e.g. #reports)
    const hashSection = (location.hash || '').replace(/^#/, '').trim();
    if (hashSection && document.getElementById(hashSection + 'Section')) {
        setTimeout(() => navigateToSection(hashSection), 50);
    }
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
    state.data.instagram = merged;
    updateInstagramSection(merged, null, media, reels, stories);
    updateOverviewSection();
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
    state.data.facebook = merged;
    updateFacebookSection(merged, reactions, posts, videos);
    updateOverviewSection();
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
        state.data.youtube = c.merged;
        updateYouTubeSection(c.merged, c.trafficSources, c.devices, c.videos, c.demographics, c.prevAnalytics, c.subscriberSources, c.cardsRevenue);
        updateOverviewSection();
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

    state.data.youtube = merged;
    updateYouTubeSection(merged, trafficSources, devices, videos, demographics, prevAnalytics, subscriberSources, cardsRevenue);
    updateOverviewSection();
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
        compare: '⚖️ Compare',
        reports: '📊 Monthly Report'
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
        case 'reports':
            initReportsPage();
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
    const igViews = instagram?.insights?.views || instagram?.insights?.impressions || 0;
    document.getElementById('igFollowers').textContent = formatNumber(igFollowers);
    document.getElementById('igEngagement').textContent = formatNumber(igViews) + ' views';
    setTrend('igEngagement', igFollowers,
        prev.instagram?.followers || prev.instagram?.account?.followers_count);

    // ── Facebook card ──
    const fbFollowers = facebook?.followers || facebook?.page?.fan_count || 0;
    const fbDashViews = facebook?.insights?.page_views_total || facebook?.insights?.page_impressions || 0;
    document.getElementById('fbFollowers').textContent = formatNumber(fbFollowers);
    document.getElementById('fbReach').textContent = formatNumber(fbDashViews) + ' views';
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

    // Wire up Instagram tab switching
    document.querySelectorAll('.ig-tab').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.ig-tab').forEach(b => {
                b.style.color = '#64748b'; b.style.borderBottomColor = 'transparent'; b.style.fontWeight = '500';
            });
            btn.style.color = '#E4405F'; btn.style.borderBottomColor = '#E4405F'; btn.style.fontWeight = '600';
            ['posts', 'reels', 'stories'].forEach(t => {
                const el = document.getElementById('igTab-' + t);
                if (el) el.style.display = btn.dataset.tab === t ? 'block' : 'none';
            });
            // Resize charts that may have been rendered while hidden
            ['igPostsChart','igStoryNavChart'].forEach(id => {
                if (chartInstances[id]) chartInstances[id].resize();
            });
        };
    });

    // Render Instagram posts carousel from the posts data
    _renderIgPostsCarousel(posts);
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
    const fbFoll   = data?.followers || data?.page?.followers_count || data?.page?.fan_count || 0;
    const fbFollEl = document.getElementById('fbSectionFollowers');
    if (fbFollEl) fbFollEl.textContent = formatNumber(fbFoll);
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

    // Render Facebook-specific posts table and carousel
    const fbPostsList = posts?.posts || data?.recentPosts || [];
    _renderFbPostsTable(fbPostsList);
    _renderFbPostsCarousel(fbPostsList);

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

// ── Instagram Posts View Toggle ────────────────────────────────────────────
function _igPostsSetView(view) {
    const tableBtn = document.getElementById('igPostsViewTable');
    const cardBtn  = document.getElementById('igPostsViewCarousel');
    const tableDiv = document.getElementById('igPostsTableView');
    const cardDiv  = document.getElementById('igPostsCarouselView');
    if (!tableBtn || !cardBtn || !tableDiv || !cardDiv) return;
    if (view === 'carousel') {
        tableDiv.style.display = 'none'; cardDiv.style.display = 'block';
        tableBtn.style.cssText = 'padding:5px 12px;border:1.5px solid #e2e8f0;border-radius:7px;background:#fff;color:#64748b;font-size:12px;font-weight:600;cursor:pointer;';
        cardBtn.style.cssText  = 'padding:5px 12px;border:1.5px solid #E4405F;border-radius:7px;background:#E4405F;color:#fff;font-size:12px;font-weight:600;cursor:pointer;';
    } else {
        tableDiv.style.display = 'block'; cardDiv.style.display = 'none';
        tableBtn.style.cssText = 'padding:5px 12px;border:1.5px solid #E4405F;border-radius:7px;background:#E4405F;color:#fff;font-size:12px;font-weight:600;cursor:pointer;';
        cardBtn.style.cssText  = 'padding:5px 12px;border:1.5px solid #e2e8f0;border-radius:7px;background:#fff;color:#64748b;font-size:12px;font-weight:600;cursor:pointer;';
    }
}

function _renderIgPostsCarousel(postArr) {
    const container = document.getElementById('igPostsCarousel');
    if (!container) return;
    const posts = Array.isArray(postArr) ? postArr : (postArr?.media || []);
    if (posts.length === 0) { container.innerHTML = '<p style="color:#64748b;font-size:13px;">No posts available.</p>'; return; }
    container.innerHTML = posts.slice(0, 20).map(p => {
        const caption = (p.caption || p.text || 'Post').substring(0, 80);
        const likes    = formatNumber(p.like_count    || p.insights?.likes    || 0);
        const comments = formatNumber(p.comments_count || p.insights?.comments || 0);
        const reach    = formatNumber(p.reach          || p.insights?.reach    || 0);
        const mediaUrl = p.media_url || p.thumbnail_url || '';
        const imgHtml  = mediaUrl ? `<img src="${mediaUrl}" alt="" style="width:100%;height:140px;object-fit:cover;border-radius:8px 8px 0 0;" onerror="this.style.display='none'">` : '<div style="width:100%;height:80px;background:#f1f5f9;border-radius:8px 8px 0 0;display:flex;align-items:center;justify-content:center;font-size:24px;">📷</div>';
        return `<div style="width:200px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.06);">
            ${imgHtml}
            <div style="padding:10px;">
                <div style="font-size:12px;color:#374151;margin-bottom:8px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${caption}</div>
                <div style="display:flex;gap:10px;font-size:11px;font-weight:600;color:#64748b;">
                    <span>❤️ ${likes}</span><span>💬 ${comments}</span><span>👥 ${reach}</span>
                </div>
            </div>
        </div>`;
    }).join('');
}

// ── Facebook Posts View Toggle ─────────────────────────────────────────────
function _fbPostsSetView(view) {
    const tableBtn = document.getElementById('fbPostsViewTable');
    const cardBtn  = document.getElementById('fbPostsViewCarousel');
    const tableDiv = document.getElementById('fbPostsTableView');
    const cardDiv  = document.getElementById('fbPostsCarouselView');
    if (!tableBtn || !cardBtn || !tableDiv || !cardDiv) return;
    if (view === 'carousel') {
        tableDiv.style.display = 'none'; cardDiv.style.display = 'block';
        tableBtn.style.cssText = 'padding:5px 12px;border:1.5px solid #e2e8f0;border-radius:7px;background:#fff;color:#64748b;font-size:12px;font-weight:600;cursor:pointer;';
        cardBtn.style.cssText  = 'padding:5px 12px;border:1.5px solid #1877F2;border-radius:7px;background:#1877F2;color:#fff;font-size:12px;font-weight:600;cursor:pointer;';
    } else {
        tableDiv.style.display = 'block'; cardDiv.style.display = 'none';
        tableBtn.style.cssText = 'padding:5px 12px;border:1.5px solid #1877F2;border-radius:7px;background:#1877F2;color:#fff;font-size:12px;font-weight:600;cursor:pointer;';
        cardBtn.style.cssText  = 'padding:5px 12px;border:1.5px solid #e2e8f0;border-radius:7px;background:#fff;color:#64748b;font-size:12px;font-weight:600;cursor:pointer;';
    }
}

function _renderFbPostsCarousel(postsList) {
    const container = document.getElementById('fbPostsCarousel');
    if (!container) return;
    const posts = Array.isArray(postsList) ? postsList : [];
    if (posts.length === 0) { container.innerHTML = '<p style="color:#64748b;font-size:13px;">No posts available.</p>'; return; }
    container.innerHTML = posts.slice(0, 20).map(p => {
        const message = (p.message || p.caption || p.text || 'Post').substring(0, 80);
        const totalReact = p.reactions?.summary?.total_count ?? (typeof p.reactions === 'number' ? p.reactions : 0);
        const comments   = p.comments?.summary?.total_count ?? (typeof p.comments === 'number' ? p.comments : 0);
        const reach      = formatNumber(p.reach || 0);
        const imgUrl     = p.full_picture || p.picture || '';
        const imgHtml    = imgUrl ? `<img src="${imgUrl}" alt="" style="width:100%;height:140px;object-fit:cover;border-radius:8px 8px 0 0;" onerror="this.style.display='none'">` : '<div style="width:100%;height:80px;background:#f1f5f9;border-radius:8px 8px 0 0;display:flex;align-items:center;justify-content:center;font-size:24px;">📘</div>';
        return `<div style="width:200px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.06);">
            ${imgHtml}
            <div style="padding:10px;">
                <div style="font-size:12px;color:#374151;margin-bottom:8px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${message}</div>
                <div style="display:flex;gap:10px;font-size:11px;font-weight:600;color:#64748b;">
                    <span>👍 ${formatNumber(totalReact)}</span><span>💬 ${formatNumber(comments)}</span><span>👥 ${reach}</span>
                </div>
            </div>
        </div>`;
    }).join('');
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

    // ── Audience Retention (standalone, Engagement Breakdown removed) ──────────
    const retSection = document.getElementById('ytRetentionSection');
    const retentionArr = data?.analytics?.retention;
    if (Array.isArray(retentionArr) && retentionArr.length > 0) {
        if (retSection) retSection.style.display = 'block';
        const labels = retentionArr.map((_, i) => `${Math.round(i / retentionArr.length * 100)}%`);
        const values = retentionArr.map(r => typeof r === 'object' ? (r.audienceWatchRatio || 0) * 100 : r);
        createLineChart('ytRetentionChart', {
            labels,
            datasets: [{ label: 'Retention %', data: values, color: '#EF4444', fill: true }]
        });
    } else {
        if (retSection) retSection.style.display = 'none';
    }

    // ── Views & Watch Time by Video Name ──────────────────────────────────────
    const videoNameSection = document.getElementById('ytVideoNameChartsSection');
    const topVidList = videos?.videos || [];
    if (topVidList.length > 0) {
        const sorted = [...topVidList].sort((a, b) => (b.statistics?.views || 0) - (a.statistics?.views || 0)).slice(0, 15);
        const vidLabels = sorted.map(v => {
            const t = v.title || 'Untitled';
            return t.length > 30 ? t.substring(0, 28) + '…' : t;
        });
        if (videoNameSection) videoNameSection.style.display = 'block';
        createHorizontalBarChart('ytVideoViewsChart', {
            labels: vidLabels,
            values: sorted.map(v => v.statistics?.views || 0),
            colors: '#EF4444'
        });
        const sortedWatch = [...topVidList].sort((a, b) => (b.statistics?.estimatedMinutesWatched || 0) - (a.statistics?.estimatedMinutesWatched || 0)).slice(0, 15);
        const watchLabels = sortedWatch.map(v => {
            const t = v.title || 'Untitled';
            return t.length > 30 ? t.substring(0, 28) + '…' : t;
        });
        createHorizontalBarChart('ytVideoWatchChart', {
            labels: watchLabels,
            values: sortedWatch.map(v => Math.round((v.statistics?.estimatedMinutesWatched || 0) / 60)),
            colors: '#F97316'
        });
    } else {
        if (videoNameSection) videoNameSection.style.display = 'none';
    }

    // ── Traffic by Video Type ─────────────────────────────────────────────────
    _renderYtVideoTypeSection(topVidList);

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
// Parse ISO 8601 duration to total seconds
function _parseYtDuration(iso) {
    if (!iso) return 0;
    const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!m) return 0;
    return ((+m[1] || 0) * 3600) + ((+m[2] || 0) * 60) + (+m[3] || 0);
}

// Render Traffic by Video Type section (Shorts vs Regular)
function _renderYtVideoTypeSection(videoList) {
    const section = document.getElementById('ytVideoTypeSection');
    if (!section) return;
    if (!videoList || videoList.length === 0) { section.style.display = 'none'; return; }

    let shortsViews = 0, shortsWatch = 0, regularViews = 0, regularWatch = 0;
    videoList.forEach(v => {
        const dur   = _parseYtDuration(v.duration);
        const title = (v.title || '').toLowerCase();
        const isShort = dur > 0 && dur <= 60 || title.includes('#shorts') || title.includes('#short');
        const views = v.statistics?.views || 0;
        const watch = v.statistics?.estimatedMinutesWatched || 0;
        if (isShort) { shortsViews += views; shortsWatch += watch; }
        else          { regularViews += views; regularWatch += watch; }
    });

    if (shortsViews + regularViews === 0 && shortsWatch + regularWatch === 0) {
        section.style.display = 'none'; return;
    }

    section.style.display = 'block';
    createDoughnutChart('ytVideoTypeViewsChart', {
        labels: ['Shorts', 'Regular Videos'],
        values: [shortsViews, regularViews]
    });
    createDoughnutChart('ytVideoTypeWatchChart', {
        labels: ['Shorts', 'Regular Videos'],
        values: [Math.round(shortsWatch / 60), Math.round(regularWatch / 60)]
    });
}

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

// ========================================
// Monthly Report Page
// ========================================

let _reportsInited = false;

function initReportsPage() {
    if (_reportsInited) return;
    _reportsInited = true;

    const monthSel = document.getElementById('rptMonth');
    const yearSel  = document.getElementById('rptYear');
    if (!monthSel || !yearSel) return;

    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    monthSel.innerHTML = monthNames.map((n, i) => `<option value="${i}">${n}</option>`).join('');

    const now = new Date();
    const curYear = now.getFullYear();
    let years = [];
    for (let y = curYear; y >= curYear - 4; y--) years.push(y);
    yearSel.innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('');

    // Default to last completed month
    const last = new Date(curYear, now.getMonth() - 1, 1);
    monthSel.value = last.getMonth();
    yearSel.value  = last.getFullYear();

    // Live-update the cover banner + header period whenever the picker changes,
    // even before Generate is clicked.
    const _updatePeriodLabels = () => {
        const p = _reportPeriod();
        const coverEl = document.getElementById('rptCoverPeriod');
        const monthLbl = document.getElementById('rptMonthLabel');
        const rangeLbl = document.getElementById('rptDateRangeLabel');
        const durLbl   = document.getElementById('rptDurationLabel');
        if (coverEl)  coverEl.textContent  = p.label;
        if (monthLbl) monthLbl.textContent = p.label;
        if (rangeLbl) rangeLbl.textContent = p.humanRange;
        if (durLbl)   durLbl.textContent   = p.days;
    };
    monthSel.addEventListener('change', _updatePeriodLabels);
    yearSel .addEventListener('change', _updatePeriodLabels);
    _updatePeriodLabels(); // initial paint

    document.getElementById('rptApplyBtn')?.addEventListener('click', async () => {
        await loadReportData();
        _rptReapplyAll();
    });
    document.getElementById('rptExportPdfBtn')?.addEventListener('click', exportReportToPDF);
    document.getElementById('rptExportDocxBtn')?.addEventListener('click', exportReportToDocx);
    document.getElementById('rptPagePreviewBtn')?.addEventListener('click', _rptTogglePagePreview);
    document.getElementById('rptResetBtn')?.addEventListener('click', _rptResetEdits);

    // Widget panel open/close + category filter
    document.getElementById('rptOpenWidgetsBtn')?.addEventListener('click', _rptOpenWidgets);
    document.getElementById('rptCloseWidgetsBtn')?.addEventListener('click', _rptCloseWidgets);
    document.getElementById('rptWidgetBackdrop')?.addEventListener('click', _rptCloseWidgets);
    document.querySelectorAll('.rpt-wcat').forEach(b => {
        b.addEventListener('click', () => {
            document.querySelectorAll('.rpt-wcat').forEach(x => {
                x.classList.remove('active');
                x.style.background = '#f1f5f9'; x.style.color = '#475569';
            });
            b.classList.add('active');
            b.style.background = '#0f172a'; b.style.color = '#fff';
            _rptRenderWidgetGrid(b.dataset.cat);
        });
    });

    // Add-section dropdown
    const addBtn  = document.getElementById('rptAddSectionBtn');
    const addMenu = document.getElementById('rptAddSectionMenu');
    addBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        addMenu.style.display = addMenu.style.display === 'block' ? 'none' : 'block';
    });
    document.addEventListener('click', () => { if (addMenu) addMenu.style.display = 'none'; });
    document.querySelectorAll('.rpt-add-opt').forEach(opt => {
        opt.addEventListener('click', () => {
            _rptAddSection(opt.dataset.tpl);
            addMenu.style.display = 'none';
        });
        opt.addEventListener('mouseenter', () => opt.style.background = '#f8fafc');
        opt.addEventListener('mouseleave', () => opt.style.background = '');
    });

    _rptInitBlocks();
    _rptInitFormatBar();

    _rptBindUndoShortcut();           // Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z)

    loadReportData().then(() => _rptReapplyAll());
}

// Re-apply all saved state to the freshly-rendered report DOM. Used on initial
// load, on Generate, and after an undo/redo restores a localStorage snapshot.
function _rptReapplyAll() {
    _rptApplyEditableMode();
    _rptApplySavedEdits();
    _rptRestoreBlocks();          // restore blocks at their anchor positions
    _rptInjectDeleteButtons();    // hover-× + ⎘ on every predefined section
    _rptApplyDeletedSections();   // remove sections the user previously deleted
    _rptInjectInsertAnchors();    // show "+ Insert block here" gaps everywhere
    _rptBindIgReelsSort();        // click-to-sort on Reels columns
    _rptAddCardBrandBadges();     // ensure every KPI card has its platform brand badge
    _rptBindCoverLogoUpload();    // click Whirlwind/PRIME logos to upload custom
    _rptApplyCustomLogos();       // restore previously uploaded logos
    _rptMakeCardsResizable();     // drag-resize handle on every card + table
    if (_rptPreviewOn) _rptRenderPageBreaks();
}

// ─── Undo / Redo ─────────────────────────────────────────────────────────────
// Snapshots of the per-month edits JSON. Every save goes through _rptStore(),
// which pushes the prior snapshot so Ctrl+Z can roll it back.
let _rptUndoStack = [];
let _rptRedoStack = [];
const _RPT_UNDO_MAX = 80;
const _RPT_NULL = ' null';
let _rptUndoBusy = false;

function _rptStore(data) {
    const key = _rptStorageKey();
    const next = JSON.stringify(data);
    const prev = localStorage.getItem(key);
    if (prev !== next && !_rptUndoBusy) {
        _rptUndoStack.push(prev == null ? _RPT_NULL : prev);
        if (_rptUndoStack.length > _RPT_UNDO_MAX) _rptUndoStack.shift();
        _rptRedoStack = [];
    }
    localStorage.setItem(key, next);
}

async function _rptApplySnapshot(snap) {
    const key = _rptStorageKey();
    if (snap === _RPT_NULL) localStorage.removeItem(key);
    else localStorage.setItem(key, snap);
    _rptUndoBusy = true;
    try {
        // Re-apply from the restored snapshot. A fresh data load guarantees any
        // deleted/duplicated sections are correctly rebuilt, not just edits.
        await loadReportData();
        _rptReapplyAll();
    } finally {
        _rptUndoBusy = false;
    }
}

async function _rptUndo() {
    if (_rptUndoBusy) return;
    if (!_rptUndoStack.length) { showToast('Nothing to undo', 'info'); return; }
    const key = _rptStorageKey();
    const current = localStorage.getItem(key);
    _rptRedoStack.push(current == null ? _RPT_NULL : current);
    await _rptApplySnapshot(_rptUndoStack.pop());
    showToast('Undo', 'info');
}

async function _rptRedo() {
    if (_rptUndoBusy) return;
    if (!_rptRedoStack.length) { showToast('Nothing to redo', 'info'); return; }
    const key = _rptStorageKey();
    const current = localStorage.getItem(key);
    _rptUndoStack.push(current == null ? _RPT_NULL : current);
    await _rptApplySnapshot(_rptRedoStack.pop());
    showToast('Redo', 'info');
}

function _rptBindUndoShortcut() {
    if (window._rptUndoBound) return;
    window._rptUndoBound = true;
    document.addEventListener('keydown', (e) => {
        // Only act while the Reports section is visible.
        const section = document.getElementById('reportsSection');
        if (!section || section.offsetParent === null) return;
        const mod = e.ctrlKey || e.metaKey;
        if (!mod) return;
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) { e.preventDefault(); _rptUndo(); }
        else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); _rptRedo(); }
    });
}

// ─── Card resize (drag the corner handle) ───────────────────────────────────
function _rptSectionTitleOf(el) {
    let node = el;
    while (node && node.id !== 'rptPage' && node.parentElement) {
        let sib = node.previousElementSibling;
        while (sib) {
            if (sib.classList?.contains('rpt-platform-title')) return sib.textContent.trim();
            sib = sib.previousElementSibling;
        }
        node = node.parentElement;
    }
    return '';
}

function _rptCardKey(card) {
    if (card.dataset.rkey) return card.dataset.rkey;
    const sec = _rptSectionTitleOf(card);
    let key;
    if (card.matches('.rpt-pcard')) {
        const d = card.querySelector('.pdate')?.textContent?.trim() || '';
        const m = (card.querySelector('.pmsg')?.textContent || '').trim().slice(0, 28);
        key = `pcard|${sec}|${d}|${m}`;
    } else if (card.matches('.rpt-mcard')) {
        key = `mcard|${sec}|${card.querySelector('.ct')?.textContent?.trim() || ''}`;
    } else if (card.matches('.rpt-yt-card')) {
        key = `ytcard|${sec}|${card.querySelector('.label')?.textContent?.trim() || ''}`;
    } else if (card.classList.contains('rpt-resize-wrap')) {
        const t = card.querySelector('table');
        key = `table|${sec}|${card.dataset.forTable || t?.className || ''}`;
    } else if (card.querySelector('canvas')) {
        key = `chart|${card.querySelector('canvas').id || ''}`;
    } else {
        key = `card|${sec}|${[...(card.parentNode?.children || [])].indexOf(card)}`;
    }
    card.dataset.rkey = key;
    return key;
}

// Uniformly scale a table inside its resize wrapper. offsetWidth/Height ignore
// the CSS transform, so they give the natural (unscaled) size every time.
function _rptApplyTableScale(wrap, table, s) {
    if (s && s !== 1) {
        // Freeze the table's natural pixel width ONCE so scaling is pure transform
        // (no reflow / text-rewrap that would change its height).
        if (!table.dataset.natW) {
            const w = table.offsetWidth;
            table.dataset.natW = w;
            table.style.width = w + 'px';
        }
        table.style.transformOrigin = 'top left';
        table.style.transform = `scale(${s})`;
        const nW = parseFloat(table.dataset.natW) || table.offsetWidth;
        const nH = table.offsetHeight; // stable now that width is fixed
        wrap.style.width  = Math.round(nW * s) + 'px';
        wrap.style.height = Math.round(nH * s) + 'px';
        wrap.classList.add('rpt-scaled');
    } else {
        // Reset to natural full-width flow.
        table.style.transform = '';
        table.style.transformOrigin = '';
        table.style.width = '';
        delete table.dataset.natW;
        wrap.style.width = ''; wrap.style.height = '';
        wrap.classList.remove('rpt-scaled');
    }
    wrap.dataset.scale = s || 1;
}

function _rptMakeCardsResizable() {
    const page = document.getElementById('rptPage');
    if (!page) return;
    const data = _rptLoadEdits();
    const sizes = data.cardSizes || {};
    // Tables can't host a resize handle (invalid HTML), so wrap each in a div.
    page.querySelectorAll('.rpt-yt-top, .rpt-reels, .rpt-kv, table.rpt-sortable').forEach(tbl => {
        if (tbl.parentElement?.classList.contains('rpt-resize-wrap')) return;
        const wrap = document.createElement('div');
        wrap.className = 'rpt-resize-wrap';
        if (tbl.id) wrap.dataset.forTable = tbl.id;
        tbl.parentNode.insertBefore(wrap, tbl);
        wrap.appendChild(tbl);
    });
    const sel = '.rpt-pcard, .rpt-mcard, .rpt-yt-card, .rpt-image-block, .rpt-chart, .rpt-chart-tall, .rpt-resize-wrap';
    page.querySelectorAll(sel).forEach(card => {
        const key = _rptCardKey(card);
        // Tables: width on the wrapper, height on the <table> itself so rows spread
        // to fill (content never clips). Cards/charts/images: width+height on the box.
        const isTable = card.classList.contains('rpt-resize-wrap');
        const innerTable = isTable ? card.querySelector('table') : null;
        const saved = sizes[key];
        if (saved) {
            if (isTable && innerTable) {
                // Tables persist a single uniform scale factor.
                _rptApplyTableScale(card, innerTable, saved.scale || 1);
            } else {
                if (saved.w) { card.style.flex = '0 0 auto'; card.style.width = saved.w + 'px'; }
                if (saved.h) { card.style.height = saved.h + 'px'; card.classList.add('rpt-sized'); }
            }
        }
        if (card.dataset.resizeBound) return;
        card.dataset.resizeBound = '1';
        card.classList.add('rpt-resizable');

        const handle = document.createElement('div');
        handle.className = 'rpt-resize-handle';
        handle.title = 'Drag to resize  (double-click to reset)';
        card.appendChild(handle);

        handle.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const startX = e.clientX, startY = e.clientY;
            const rect = card.getBoundingClientRect();
            const startW = rect.width, startH = rect.height;
            // Max width = how far the card can grow before hitting the page's right edge.
            const container = card.parentElement;
            const cs = container ? getComputedStyle(container) : null;
            const innerRight = container
                ? container.getBoundingClientRect().right - parseFloat(cs.paddingRight || 0)
                : window.innerWidth;
            const maxW = Math.max(110, Math.round(innerRight - rect.left));
            card.classList.add('is-resizing');
            try { handle.setPointerCapture(e.pointerId); } catch (_) {}

            // Table-specific: uniform scale of the whole table (offset* ignores transform).
            const natW = isTable && innerTable ? innerTable.offsetWidth  : 0;
            const natH = isTable && innerTable ? innerTable.offsetHeight : 0;
            const startScale = isTable ? parseFloat(card.dataset.scale || '1') : 1;

            const move = (ev) => {
                const dx = ev.clientX - startX, dy = ev.clientY - startY;
                if (isTable && innerTable && natW && natH) {
                    // Scale follows whichever axis the user dragged more.
                    const sW = (natW * startScale + dx) / natW;
                    const sH = (natH * startScale + dy) / natH;
                    let s = Math.abs(dx) > Math.abs(dy) ? sW : sH;
                    s = Math.max(0.3, Math.min(s, maxW / natW, 3));
                    _rptApplyTableScale(card, innerTable, s);
                    return;
                }
                let w = Math.max(110, Math.round(startW + dx));
                w = Math.min(w, maxW);
                const h = Math.max(60, Math.round(startH + dy));
                card.style.flex = '0 0 auto';
                card.style.width = w + 'px';
                card.style.height = h + 'px';
                card.classList.add('rpt-sized');
            };
            const up = () => {
                document.removeEventListener('pointermove', move);
                document.removeEventListener('pointerup', up);
                card.classList.remove('is-resizing');
                const d2 = _rptLoadEdits();
                d2.cardSizes = d2.cardSizes || {};
                if (isTable) {
                    d2.cardSizes[key] = { scale: parseFloat(card.dataset.scale || '1') };
                } else {
                    const r = card.getBoundingClientRect();
                    d2.cardSizes[key] = { w: Math.round(r.width), h: Math.round(r.height) };
                }
                _rptStore(d2);
                _rptResizeCanvasIn(card);
                if (_rptPreviewOn) _rptRenderPageBreaks();
            };
            document.addEventListener('pointermove', move);
            document.addEventListener('pointerup', up);
        });

        // Double-click handle to reset to the layout default
        handle.addEventListener('dblclick', (e) => {
            e.preventDefault(); e.stopPropagation();
            card.style.width = ''; card.style.height = ''; card.style.flex = '';
            card.classList.remove('rpt-sized');
            if (isTable && innerTable) _rptApplyTableScale(card, innerTable, 1);
            const d2 = _rptLoadEdits();
            if (d2.cardSizes) { delete d2.cardSizes[key]; _rptStore(d2); }
            _rptResizeCanvasIn(card);
        });
    });
}

// Charts need a manual resize() after their container changes size
function _rptResizeCanvasIn(card) {
    const cv = card.querySelector('canvas');
    if (!cv || typeof Chart === 'undefined') return;
    const inst = Chart.getChart ? Chart.getChart(cv) : null;
    if (inst) { try { inst.resize(); } catch (_) {} }
}

// ─── KPI card footers ───────────────────────────────────────────────────────
// (Brand badge logos removed per request — keep only the date-range footer.)
function _rptAddCardBrandBadges() {
    const page = document.getElementById('rptPage');
    if (!page) return;
    // Strip any previously-injected platform badge logos.
    page.querySelectorAll('.rpt-card-platform').forEach(b => b.remove());
    // Keep a consistent date-range footer on every KPI card.
    const range = document.getElementById('rptDateRangeLabel')?.textContent || '';
    page.querySelectorAll('.rpt-yt-card').forEach(card => {
        if (card.querySelector('.rpt-card-date')) return;
        const d = document.createElement('span');
        d.className = 'rpt-card-date';
        d.textContent = range;
        card.appendChild(d);
    });
}

// ─── Cover-logo upload (Whirlwind + PRIME positions) ────────────────────────
function _rptBindCoverLogoUpload() {
    const whirl = document.querySelector('#rptCover .rpt-cover-whirl img');
    const prime = document.querySelector('#rptCover .rpt-cover-prime-img');
    const bind = (img, key) => {
        if (!img || img.dataset.uploadBound) return;
        img.dataset.uploadBound = '1';
        img.style.cursor = 'pointer';
        img.title = 'Click to upload your own logo';
        img.addEventListener('click', (e) => {
            if (e.shiftKey) {
                // Shift-click = clear custom logo
                const data = _rptLoadEdits();
                if (data.customLogos) {
                    delete data.customLogos[key];
                    _rptStore(data);
                }
                location.reload();
                return;
            }
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.onchange = (ev) => {
                const file = ev.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (r) => {
                    img.src = r.target.result;
                    const data = _rptLoadEdits();
                    data.customLogos = data.customLogos || {};
                    data.customLogos[key] = r.target.result;
                    _rptStore(data);
                };
                reader.readAsDataURL(file);
            };
            input.click();
        });
    };
    bind(whirl, 'whirlwind');
    bind(prime, 'prime');
}

function _rptApplyCustomLogos() {
    const data = _rptLoadEdits();
    if (!data.customLogos) return;
    const whirl = document.querySelector('#rptCover .rpt-cover-whirl img');
    const prime = document.querySelector('#rptCover .rpt-cover-prime-img');
    if (data.customLogos.whirlwind && whirl) whirl.src = data.customLogos.whirlwind;
    if (data.customLogos.prime     && prime) prime.src = data.customLogos.prime;
}

// ── Editable mode ─────────────────────────────────────────────────────────
function _rptStorageKey() {
    const m = document.getElementById('rptMonth')?.value;
    const y = document.getElementById('rptYear')?.value;
    return `rptEdits_${y}_${m}`;
}

function _rptApplyEditableMode() {
    const root = document.getElementById('reportsSection');
    if (!root) return;

    _rptEnableReorder();

    // Make EVERYTHING that's text-bearing editable. Excludes form controls + chart canvas.
    const EDITABLE_SEL = [
        // Headings
        'h1', 'h2', 'h3', 'h4',
        // Section labels
        '.rpt-platform-title', '.rpt-blue-sub', '.rpt-highlight-title',
        '.rpt-sec-title', '.rpt-posts-title', '.rpt-blocks-title',
        // Cover bits
        '.rpt-cover-banner-text', '.rpt-cover-brand-name', '.rpt-cover-contact',
        // Metric/KPI cards (new mockup classes)
        '.metric-value', '.metric-label', '.card-title', '.card-desc',
        '.cs', '.cv', '.ct', '.cd', '.cdate',
        '.rpt-yt-card .label', '.rpt-yt-card .value',
        // KV tables
        '.rpt-kv .k', '.rpt-kv .v',
        // Top content / posts
        '.rpt-yt-top .title', '.rpt-yt-top .date', '.rpt-yt-top .num',
        '.rpt-pcard .pdate', '.rpt-pcard .pmsg', '.rpt-pcard .pmet td',
        '.rpt-reels td',
        // Chart titles + legends
        '.chart-header h3', '.rpt-chart-legend span',
        // Header period text
        '.rpt-top .sub', '.rpt-top .date-label', '.rpt-top .date-range',
        '.rpt-cover-period', '.rpt-cover-banner-text',
        // Explicit opt-ins
        '[data-rpt-edit]',
    ].join(', ');

    root.querySelectorAll(EDITABLE_SEL).forEach(el => {
        // Skip if inside a button, form control, modal, or already a top-level editable container
        if (el.closest('button, select, input, textarea, .rpt-block-modal, .rpt-toolbar, #rptStatusPanel')) return;
        if (el.querySelector('canvas, img, svg')) return; // skip elements that wrap charts/icons
        el.setAttribute('contenteditable', 'true');
        el.style.outline = 'none';
    });

    // Add hover highlight + persistence on every editable element
    root.querySelectorAll('[contenteditable="true"]').forEach(el => {
        if (el.dataset.editBound) return;
        el.dataset.editBound = '1';
        el.addEventListener('focus', () => {
            el.style.background = 'rgba(139,92,246,0.08)';
            el.style.borderRadius = '4px';
        });
        el.addEventListener('blur', () => {
            el.style.background = '';
            _rptSaveEdits();
        });
        // Debounced save on every keystroke / format change (so formatting persists immediately).
        let _saveTimer = null;
        el.addEventListener('input', () => {
            clearTimeout(_saveTimer);
            _saveTimer = setTimeout(_rptSaveEdits, 500);
        });
    });

    // Inject AI button into each Key Takeaway box
    root.querySelectorAll('[id$="Takeaway"]').forEach(box => {
        if (box.querySelector('.rpt-ai-btn')) return;
        const btn = document.createElement('button');
        btn.className = 'rpt-ai-btn';
        btn.innerHTML = '✨ Generate with AI';
        btn.style.cssText = 'float:right;margin-left:10px;padding:4px 10px;border:1.5px solid #8B5CF6;border-radius:6px;background:#fff;color:#8B5CF6;font-size:11px;font-weight:700;cursor:pointer;';
        btn.contentEditable = 'false';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            _rptGenerateAI(box);
        });
        // Insert before any text content
        box.insertBefore(btn, box.firstChild);
    });

    // Image drop zones on each platform card
    root.querySelectorAll('.rpt-platform').forEach(card => {
        if (card.dataset.dropBound) return;
        card.dataset.dropBound = '1';
        card.addEventListener('dragover', (e) => {
            if (!e.dataTransfer?.types?.includes('Files')) return;
            e.preventDefault();
            card.style.outline = '2px dashed #8B5CF6';
            card.style.outlineOffset = '-2px';
        });
        card.addEventListener('dragleave', () => {
            card.style.outline = '';
        });
        card.addEventListener('drop', (e) => {
            card.style.outline = '';
            if (!e.dataTransfer?.files?.length) return;
            e.preventDefault();
            [...e.dataTransfer.files].forEach(file => {
                if (!file.type.startsWith('image/')) return;
                const reader = new FileReader();
                reader.onload = ev => _rptInsertImage(card, ev.target.result);
                reader.readAsDataURL(file);
            });
        });
    });

    // Add a delete button + "+ Add Metric" button to each .rpt-platform card
    root.querySelectorAll('.rpt-platform').forEach(card => {
        // Inject "+ Add Metric" button below the section title
        if (!card.querySelector('.rpt-add-metric-btn')) {
            const titleEl = card.querySelector('h3');
            if (titleEl) {
                const addM = document.createElement('button');
                addM.className = 'rpt-add-metric-btn';
                addM.innerHTML = '+ Add Metric';
                addM.style.cssText = 'margin:6px 0 12px;padding:5px 12px;border:1.5px dashed #cbd5e1;border-radius:7px;background:#fff;color:#475569;font-size:11px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px;';
                addM.addEventListener('mouseenter', () => { addM.style.borderColor = '#8B5CF6'; addM.style.color = '#8B5CF6'; });
                addM.addEventListener('mouseleave', () => { addM.style.borderColor = '#cbd5e1'; addM.style.color = '#475569'; });
                addM.addEventListener('click', (e) => { e.stopPropagation(); _rptAddMetricTo(card); });
                titleEl.insertAdjacentElement('afterend', addM);
            }
        }
        if (card.querySelector('.rpt-del-btn')) return;
        // Ensure the card has an id for persistence
        if (!card.id) card.id = 'rptCustom_' + Math.random().toString(36).slice(2, 8);
        card.style.position = 'relative';
        const btn = document.createElement('button');
        btn.className = 'rpt-del-btn';
        btn.title = 'Delete this section';
        btn.innerHTML = '✕';
        btn.style.cssText = 'position:absolute;top:14px;right:14px;width:30px;height:30px;border-radius:50%;border:1px solid #fecaca;background:#fff;color:#ef4444;font-size:14px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,0.06);z-index:5;';
        btn.addEventListener('mouseenter', () => { btn.style.background = '#ef4444'; btn.style.color = '#fff'; });
        btn.addEventListener('mouseleave', () => { btn.style.background = '#fff'; btn.style.color = '#ef4444'; });
        btn.addEventListener('click', () => {
            if (!confirm('Delete this section?')) return;
            const removed = _rptLoadEdits();
            removed.deleted = removed.deleted || [];
            if (!removed.deleted.includes(card.id)) removed.deleted.push(card.id);
            _rptStore(removed);
            card.remove();
        });
        card.appendChild(btn);

        // Per-item delete (top posts cards, top content rows, reels rows)
        card.querySelectorAll('#rptYtTopContent > div, #rptFbTopPosts > div, #rptIgTopMedia > div').forEach(item => {
            if (item.querySelector('.rpt-del-item')) return;
            item.style.position = 'relative';
            const x = document.createElement('button');
            x.className = 'rpt-del-item';
            x.innerHTML = '×';
            x.style.cssText = 'position:absolute;top:4px;right:4px;width:22px;height:22px;border-radius:50%;border:none;background:rgba(0,0,0,0.55);color:#fff;font-size:13px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:3;';
            x.addEventListener('click', (e) => { e.stopPropagation(); item.remove(); _rptSaveEdits(); });
            item.appendChild(x);
        });
    });
}

function _rptLoadEdits() {
    try { return JSON.parse(localStorage.getItem(_rptStorageKey()) || '{}'); }
    catch { return {}; }
}

function _rptSaveEdits() {
    const root = document.getElementById('reportsSection');
    if (!root) return;
    const data = _rptLoadEdits();
    data.edits = {};
    root.querySelectorAll('[contenteditable="true"]').forEach(el => {
        const id = el.id || el.dataset.rptId;
        if (id) data.edits[id] = el.innerHTML;
    });
    // Save textareas too
    root.querySelectorAll('textarea[id]').forEach(t => { data.edits[t.id] = t.value; });
    // Save custom-added sections (full HTML)
    data.customSections = [...root.querySelectorAll('.rpt-platform[data-rpt-custom="1"]')].map(s => ({ id: s.id, html: s.outerHTML }));
    // Save inserted widgets (full HTML, plus their parent section so they reattach)
    data.customWidgets = [...root.querySelectorAll('[data-rpt-widget="1"]')].map(w => {
        const parentCard = w.closest('.rpt-platform');
        return { id: w.id, parentId: parentCard?.id || null, html: w.outerHTML };
    });
    // Save images (per platform card, base64)
    data.images = [];
    root.querySelectorAll('.rpt-platform').forEach(card => {
        if (!card.id) return;
        card.querySelectorAll('.rpt-image-block img').forEach(img => {
            data.images.push({ sectionId: card.id, src: img.getAttribute('src') });
        });
    });
    // Save custom metrics added to existing platform cards
    data.customMetrics = [];
    root.querySelectorAll('.rpt-platform').forEach(card => {
        if (card.dataset.rptCustom === '1') return; // those are saved as full sections above
        const sectionId = card.id;
        if (!sectionId) return;
        card.querySelectorAll('.metric-card[data-rpt-custom-metric="1"]').forEach(mc => {
            data.customMetrics.push({
                sectionId,
                value: mc.querySelector('.metric-value')?.textContent || '',
                label: mc.querySelector('.metric-label')?.textContent || '',
                id:    mc.querySelector('.metric-value')?.id || ''
            });
        });
    });
    _rptStore(data);
}

function _rptApplySavedEdits() {
    const data = _rptLoadEdits();
    const root = document.getElementById('reportsSection');
    if (!root) return;

    // Restore deleted sections
    (data.deleted || []).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.remove();
    });

    // Restore images
    (data.images || []).forEach(img => {
        const card = document.getElementById(img.sectionId);
        if (!card) return;
        // Avoid duplicates: skip if any existing image-block already has the same src
        if ([...card.querySelectorAll('.rpt-image-block img')].some(i => i.getAttribute('src') === img.src)) return;
        _rptInsertImage(card, img.src);
    });

    // Restore order
    _rptApplySavedOrder();

    // Restore custom metrics on existing platform cards
    (data.customMetrics || []).forEach(cm => {
        const card = document.getElementById(cm.sectionId);
        if (!card) return;
        if (cm.id && document.getElementById(cm.id)) return; // already present
        let grid = card.querySelector('.metrics-grid');
        if (!grid) {
            grid = document.createElement('div');
            grid.className = 'metrics-grid';
            grid.style.marginBottom = '10px';
            const addBtn = card.querySelector('.rpt-add-metric-btn');
            const after  = addBtn || card.querySelector('h3');
            if (after) after.insertAdjacentElement('afterend', grid);
            else       card.appendChild(grid);
        }
        const cell = document.createElement('div');
        cell.className = 'metric-card';
        cell.dataset.rptCustomMetric = '1';
        cell.style.position = 'relative';
        cell.innerHTML = `
            <div class="metric-body">
                <div class="metric-value"${cm.id ? ` id="${cm.id}"` : ''}>${cm.value || '0'}</div>
                <div class="metric-label">${cm.label || 'Metric'}</div>
            </div>
            <button class="rpt-del-metric" title="Delete this metric" style="position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;border:none;background:rgba(239,68,68,0.15);color:#dc2626;font-size:12px;font-weight:700;cursor:pointer;display:none;align-items:center;justify-content:center;">×</button>
        `;
        cell.addEventListener('mouseenter', () => { cell.querySelector('.rpt-del-metric').style.display = 'flex'; });
        cell.addEventListener('mouseleave', () => { cell.querySelector('.rpt-del-metric').style.display = 'none'; });
        cell.querySelector('.rpt-del-metric').addEventListener('click', (e) => {
            e.stopPropagation();
            cell.remove();
            _rptSaveEdits();
        });
        grid.appendChild(cell);
    });

    // Restore inserted widgets
    (data.customWidgets || []).forEach(w => {
        if (document.getElementById(w.id)) return;
        const tmp = document.createElement('div');
        tmp.innerHTML = w.html;
        const newEl = tmp.firstElementChild;
        const parent = w.parentId ? document.getElementById(w.parentId) : null;
        if (parent) parent.appendChild(newEl);
        else        root.appendChild(newEl);
        // Re-bind delete
        const del = newEl.querySelector('button[title="Delete this widget"]');
        if (del) del.addEventListener('click', (e) => { e.stopPropagation(); newEl.remove(); _rptSaveEdits(); });
    });

    // Restore custom sections (re-insert before Work Highlights or at end)
    (data.customSections || []).forEach(c => {
        if (document.getElementById(c.id)) return;
        const tmp = document.createElement('div');
        tmp.innerHTML = c.html;
        const newEl = tmp.firstElementChild;
        // Insert before Work Highlights anchor if available
        const anchor = root.querySelector('.rpt-platform') || null;
        root.appendChild(newEl);
        // Re-bind delete button + editable on this newly inserted node
        _rptApplyEditableMode();
    });

    // Restore field edits (overwrite live values with user-saved text)
    Object.entries(data.edits || {}).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (el.tagName === 'TEXTAREA') el.value = val;
        else el.innerHTML = val;
    });
}

function _rptResetEdits() {
    if (!confirm('Reset all edits and reload live data for this month?')) return;
    localStorage.removeItem(_rptStorageKey());
    // Clear any custom-added sections from DOM
    document.querySelectorAll('#reportsSection .rpt-platform[data-rpt-custom="1"]').forEach(s => s.remove());
    loadReportData().then(() => _rptApplyEditableMode());
}

const _rptTemplates = {
    custom:    { color: '#475569', title: 'New Section' },
    youtube:   { color: '#FF0000', title: 'YouTube'     },
    twitter:   { color: '#0f172a', title: 'X (Twitter)' },
    linkedin:  { color: '#0A66C2', title: 'LinkedIn'    },
    facebook:  { color: '#1877F2', title: 'Facebook'    },
    instagram: { color: '#E4405F', title: 'Instagram'   },
    podcast:   { color: '#8B5CF6', title: 'Podcast'     },
};

// ── AI Insight ─────────────────────────────────────────────────────────────
async function _rptGenerateAI(takeawayBox) {
    const card = takeawayBox.closest('.rpt-platform');
    if (!card) return;
    const platform = (card.querySelector('h3')?.textContent || 'Section').trim();

    // Gather all metric label/value pairs in this card
    const metrics = {};
    card.querySelectorAll('.metric-card').forEach(mc => {
        const label = mc.querySelector('.metric-label')?.textContent?.trim();
        const valEl = mc.querySelector('.metric-value');
        if (!label || !valEl) return;
        const valText = valEl.cloneNode(true);
        valText.querySelectorAll('.rpt-delta').forEach(n => n.remove());
        const value = valText.textContent.trim();
        metrics[label] = value;
        const delta = valEl.querySelector('.rpt-delta');
        if (delta) metrics[`${label}_change`] = delta.textContent.trim();
    });

    const period = {
        label:     document.getElementById('rptMonthLabel')?.textContent     || '',
        startDate: (document.getElementById('rptDateRangeLabel')?.textContent || '').split(' - ')[0]?.trim().replace(/\//g, '-'),
        endDate:   (document.getElementById('rptDateRangeLabel')?.textContent || '').split(' - ')[1]?.trim().replace(/\//g, '-'),
    };

    const btn = takeawayBox.querySelector('.rpt-ai-btn');
    const orig = btn?.innerHTML;
    if (btn) { btn.innerHTML = '⏳ Thinking…'; btn.disabled = true; }

    try {
        const res = await api.getAIInsight({ platform, period, currentMetrics: metrics });
        if (!res.success) throw new Error(res.error || 'AI request failed');
        // Replace text content but keep the AI button
        takeawayBox.innerHTML = '';
        if (btn) takeawayBox.appendChild(btn);
        const label = document.createElement('strong');
        label.style.cssText = 'color:#92400E;font-size:11px;letter-spacing:0.5px;display:block;margin-bottom:6px;';
        label.textContent = 'KEY TAKEAWAY:';
        takeawayBox.appendChild(label);
        takeawayBox.appendChild(document.createTextNode(res.text));
        _rptSaveEdits();
        showToast('AI takeaway generated', 'success');
    } catch (e) {
        console.error(e);
        showToast('AI generation failed: ' + e.message, 'error');
    } finally {
        if (btn) { btn.innerHTML = orig; btn.disabled = false; }
    }
}

// ── Image insertion (drag-drop) ────────────────────────────────────────────
function _rptInsertImage(card, dataUrl) {
    const wrap = document.createElement('div');
    wrap.className = 'rpt-image-block';
    wrap.style.cssText = 'position:relative;margin:14px 0;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#fff;';
    wrap.innerHTML = `
        <img src="${dataUrl}" style="width:100%;display:block;">
        <button class="rpt-img-del" style="position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;border:none;background:rgba(0,0,0,0.65);color:#fff;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;">×</button>
    `;
    wrap.querySelector('.rpt-img-del').addEventListener('click', (e) => {
        e.stopPropagation();
        wrap.remove();
        _rptSaveEdits();
    });
    card.appendChild(wrap);
    _rptSaveEdits();
}

// ── Drag-to-rearrange ─────────────────────────────────────────────────────
function _rptEnableReorder() {
    const root = document.getElementById('reportsSection');
    if (!root) return;
    root.querySelectorAll('.rpt-platform').forEach(card => {
        if (card.dataset.reorderBound) return;
        card.dataset.reorderBound = '1';
        if (!card.id) card.id = 'rptReorder_' + Math.random().toString(36).slice(2, 8);

        // Add drag handle
        const handle = document.createElement('div');
        handle.className = 'rpt-drag-handle';
        handle.title = 'Drag to reorder';
        handle.innerHTML = '⋮⋮';
        handle.style.cssText = 'position:absolute;top:14px;left:14px;width:24px;height:24px;border-radius:6px;background:#f1f5f9;color:#64748b;font-size:12px;font-weight:900;cursor:grab;display:flex;align-items:center;justify-content:center;letter-spacing:-2px;user-select:none;z-index:5;';
        handle.draggable = true;
        card.style.position = 'relative';
        card.insertBefore(handle, card.firstChild);

        handle.addEventListener('dragstart', (e) => {
            card.dataset.dragging = '1';
            card.style.opacity = '0.5';
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', card.id);
        });
        handle.addEventListener('dragend', () => {
            card.dataset.dragging = '';
            card.style.opacity = '';
            _rptSaveOrder();
        });
        card.addEventListener('dragover', (e) => {
            const dragging = root.querySelector('.rpt-platform[data-dragging="1"]');
            if (!dragging || dragging === card) return;
            e.preventDefault();
            const rect = card.getBoundingClientRect();
            const before = e.clientY < rect.top + rect.height / 2;
            card.parentNode.insertBefore(dragging, before ? card : card.nextSibling);
        });
    });
}

function _rptSaveOrder() {
    const root = document.getElementById('reportsSection');
    const order = [...root.querySelectorAll('.rpt-platform')].map(c => c.id).filter(Boolean);
    const data = _rptLoadEdits();
    data.order = order;
    _rptStore(data);
}

function _rptApplySavedOrder() {
    const data = _rptLoadEdits();
    const root = document.getElementById('reportsSection');
    if (!root || !Array.isArray(data.order)) return;
    const cardsById = {};
    root.querySelectorAll('.rpt-platform').forEach(c => { if (c.id) cardsById[c.id] = c; });
    data.order.forEach(id => { if (cardsById[id]) root.appendChild(cardsById[id]); });
}

// ─── Custom Blocks (grid widget zone) ───────────────────────────────────────
let _rptBlockChoice = { size: null, type: null };
let _rptInsertTarget = null; // anchor element to insert before (null = append to default grid)

// Hover-× delete for every predefined section
function _rptInjectDeleteButtons() {
    const page = document.getElementById('rptPage');
    if (!page) return;

    const DELETABLE = [
        '.rpt-cover', '.rpt-top',
        '.rpt-platform-title', '.rpt-blue-sub',
        '.rpt-yt-block', '.rpt-row', '.rpt-row4', '.rpt-row5',
        '.rpt-takeaway', '.rpt-highlight', '.rpt-blocks-section',
        '.rpt-posts-title', '.rpt-post-grid', '.rpt-reels', '.rpt-yt-top',
        '.rpt-banner', '.rpt-placeholder', '#rptTwTopTweets',
    ].join(', ');

    page.querySelectorAll(DELETABLE).forEach((el, i) => {
        if (el.dataset.delBound) return;
        el.dataset.delBound = '1';
        if (!el.id) {
            const cls = (el.className || '').split(' ')[0].replace(/[^a-z0-9_-]/gi, '');
            el.id = `rptSec_${cls}_${i}`;
        }
        el.classList.add('rpt-deletable');

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'rpt-section-del';
        del.textContent = '×';
        del.title = 'Delete this section';
        del.setAttribute('contenteditable', 'false');
        del.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            if (!confirm('Delete this section?')) return;
            const data = _rptLoadEdits();
            data.deletedSections = data.deletedSections || [];
            if (!data.deletedSections.includes(el.id)) data.deletedSections.push(el.id);
            _rptStore(data);
            el.remove();
            _rptInjectInsertAnchors();
        });
        el.appendChild(del);

        // Duplicate button
        const dup = document.createElement('button');
        dup.type = 'button';
        dup.className = 'rpt-section-dup';
        dup.textContent = '⎘';
        dup.title = 'Duplicate this section';
        dup.setAttribute('contenteditable', 'false');
        dup.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            _rptDuplicateSection(el);
        });
        el.appendChild(dup);
    });
}

function _rptApplyDeletedSections() {
    const data = _rptLoadEdits();
    (data.deletedSections || []).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.remove();
    });
}

// ─── Duplicate a custom block (preserve content + size, new unique ID) ──────
function _rptDuplicateBlock(block) {
    if (!block) return;
    const data = {
        size: block.dataset.size || 'large',
        type: block.dataset.type || 'notes',
        id:   'rptBlock_' + Date.now().toString(36),
    };
    // Snapshot content per type from the LIVE element so user edits are copied
    if (data.type === 'image') {
        const img = block.querySelector('img');
        if (img) data.imageSrc = img.getAttribute('src');
    } else if (data.type === 'notes' || data.type === 'highlight') {
        data.html = block.querySelector('.rpt-block-notes-text, .rpt-bh-text')?.innerHTML || '';
    } else if (data.type === 'heading') {
        data.html = block.querySelector('h3')?.innerHTML || '';
    } else if (data.type === 'metric') {
        data.value = block.querySelector('.rpt-bm-value')?.textContent || '';
        data.label = block.querySelector('.rpt-bm-label')?.textContent || '';
    }
    // Inject ahead of position so duplicate sits right after original
    _rptInsertTarget = block.nextElementSibling || null;
    _rptCreateBlock({ ...data, saved: data });
    _rptInsertTarget = null;
    _rptSaveBlocks();
}

// Duplicate a predefined section (deep clone, new ID, insert after)
function _rptDuplicateSection(el) {
    if (!el?.parentNode) return;
    const clone = el.cloneNode(true);
    // Strip dataset markers and IDs so the new element rebinds cleanly
    clone.removeAttribute('id');
    clone.removeAttribute('data-del-bound');
    clone.removeAttribute('data-edit-bound');
    clone.classList.remove('rpt-deletable');
    // Recursively scrub IDs that would collide
    clone.querySelectorAll('[id]').forEach(child => {
        const oldId = child.id;
        child.id = oldId + '_dup_' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    });
    clone.querySelectorAll('[data-edit-bound]').forEach(c => c.removeAttribute('data-edit-bound'));
    clone.querySelectorAll('[data-del-bound]').forEach(c => c.removeAttribute('data-del-bound'));
    // Remove inline controls that were copied so they're freshly re-injected
    clone.querySelectorAll('.rpt-section-del, .rpt-section-dup, .rpt-insert-anchor').forEach(c => c.remove());
    el.parentNode.insertBefore(clone, el.nextSibling);
    // Re-run injectors so the new clone gets controls/anchors
    _rptInjectDeleteButtons();
    _rptInjectInsertAnchors();
    _rptApplyEditableMode();
}

// ─── Floating rich-text toolbar ─────────────────────────────────────────────
let _rptFmtBound = false;
function _rptInitFormatBar() {
    if (_rptFmtBound) return;
    _rptFmtBound = true;

    const bar = document.getElementById('rptFormatBar');
    if (!bar) return;
    const colorPop = document.getElementById('rptFormatColorPop');
    let lastEditable = null;

    // Click on a toolbar button → apply formatting
    bar.addEventListener('mousedown', (e) => {
        // Prevent stealing focus from the editable element so the selection survives
        e.preventDefault();
    });
    bar.querySelectorAll('button[data-cmd]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const cmd = btn.dataset.cmd;
            if (cmd === 'color') {
                colorPop.style.display = colorPop.style.display === 'grid' ? 'none' : 'grid';
                return;
            }
            // Re-focus the previously editable element so selection-based commands work
            if (lastEditable && !lastEditable.contains(document.activeElement)) lastEditable.focus();
            try {
                if (cmd === 'increaseFontSize' || cmd === 'decreaseFontSize') {
                    _rptStepFontSize(cmd === 'increaseFontSize' ? +2 : -2);
                } else {
                    document.execCommand(cmd, false, null);
                }
            } catch (err) { /* execCommand is deprecated but supported */ }
            // Notify the host editable that content changed → save
            if (lastEditable) lastEditable.dispatchEvent(new Event('input', { bubbles: true }));
        });
    });

    // Color picker buttons
    colorPop.querySelectorAll('button[data-color]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const c = btn.dataset.color;
            if (lastEditable && !lastEditable.contains(document.activeElement)) lastEditable.focus();
            try { document.execCommand('foreColor', false, c); } catch (err) {}
            // Update swatch + close popover
            bar.querySelector('.rpt-fmt-color-swatch').style.background = c;
            colorPop.style.display = 'none';
            if (lastEditable) lastEditable.dispatchEvent(new Event('input', { bubbles: true }));
        });
    });

    // Show/hide based on selection
    document.addEventListener('selectionchange', () => {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
            bar.style.display = 'none';
            colorPop.style.display = 'none';
            return;
        }
        // Find a contenteditable ancestor inside reportsSection
        let node = sel.anchorNode;
        if (node && node.nodeType === Node.TEXT_NODE) node = node.parentElement;
        if (!node) { bar.style.display = 'none'; return; }
        const editable = node.closest('[contenteditable="true"]');
        if (!editable || !editable.closest('#reportsSection')) {
            bar.style.display = 'none';
            return;
        }
        lastEditable = editable;
        // Position above selection bounding box
        const range = sel.getRangeAt(0);
        const rect  = range.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) { bar.style.display = 'none'; return; }
        bar.style.display = 'flex';
        // Position relative to viewport using fixed positioning
        bar.style.position = 'fixed';
        const barW = bar.offsetWidth || 320;
        const barH = bar.offsetHeight || 36;
        let left = rect.left + (rect.width / 2) - (barW / 2);
        let top  = rect.top - barH - 8;
        // Keep within viewport
        left = Math.max(8, Math.min(left, window.innerWidth - barW - 8));
        if (top < 8) top = rect.bottom + 8;
        bar.style.left = left + 'px';
        bar.style.top  = top  + 'px';
    });

    // Hide when clicking outside the bar / editable
    document.addEventListener('mousedown', (e) => {
        if (e.target.closest('#rptFormatBar')) return;
        if (e.target.closest('[contenteditable="true"]')) return;
        bar.style.display = 'none';
        colorPop.style.display = 'none';
    });

    // Keyboard shortcuts inside editable
    document.addEventListener('keydown', (e) => {
        const target = e.target;
        if (!target?.closest?.('#reportsSection [contenteditable="true"]')) return;
        const ctrl = e.ctrlKey || e.metaKey;
        if (!ctrl) return;
        const k = e.key.toLowerCase();
        const cmds = { 'b': 'bold', 'i': 'italic', 'u': 'underline' };
        if (cmds[k]) {
            e.preventDefault();
            try { document.execCommand(cmds[k], false, null); } catch {}
            target.dispatchEvent(new Event('input', { bubbles: true }));
        }
    });
}

// Step current selection font size by N px (or apply if no existing size)
function _rptStepFontSize(delta) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    // Compute current effective font-size from the anchor element
    let node = sel.anchorNode;
    if (node?.nodeType === Node.TEXT_NODE) node = node.parentElement;
    const computed = node ? parseFloat(getComputedStyle(node).fontSize) : 13;
    const newSize = Math.max(8, Math.min(48, Math.round(computed + delta)));
    // Wrap selection in a span with explicit font-size
    const span = document.createElement('span');
    span.style.fontSize = newSize + 'px';
    try {
        const contents = range.extractContents();
        span.appendChild(contents);
        range.insertNode(span);
        // Reselect the new span content
        sel.removeAllRanges();
        const r = document.createRange();
        r.selectNodeContents(span);
        sel.addRange(r);
    } catch (e) { /* ignore */ }
}

function _rptInjectInsertAnchors() {
    const page = document.getElementById('rptPage');
    if (!page) return;

    // Remove any existing anchors so we can re-inject after layout changes
    page.querySelectorAll('.rpt-insert-anchor').forEach(a => a.remove());

    // Insert an anchor BEFORE every direct child of the page (except the cover)
    const children = [...page.children];
    children.forEach((child, idx) => {
        if (child.classList.contains('rpt-cover')) return;       // not before the cover
        if (child.classList.contains('rpt-insert-anchor')) return;
        const anchor = _rptMakeAnchor(child);
        page.insertBefore(anchor, child);
    });
    // Plus one at the very end
    const endAnchor = _rptMakeAnchor(null);
    page.appendChild(endAnchor);

    // Insert anchors at sub-level inside each platform section so users can drop blocks
    // BETWEEN takeaway boxes, sub-blocks, rows, etc.
    page.querySelectorAll('.rpt-platform-title, .rpt-blue-sub, .rpt-yt-block, .rpt-row, .rpt-row5, .rpt-row4, .rpt-highlight, .rpt-takeaway, .rpt-posts-title, .rpt-banner, .rpt-placeholder').forEach(el => {
        // Skip if previous sibling is already an anchor
        if (el.previousElementSibling?.classList?.contains('rpt-insert-anchor')) return;
        const a = _rptMakeAnchor(el);
        el.parentNode.insertBefore(a, el);
    });
}

function _rptMakeAnchor(beforeEl) {
    const a = document.createElement('div');
    a.className = 'rpt-insert-anchor';
    a.innerHTML = '<button type="button" class="rpt-insert-btn">+ Insert block here</button>';
    a.addEventListener('click', (e) => {
        e.stopPropagation();
        _rptInsertTarget = beforeEl; // may be null → append to Custom Blocks grid
        _rptOpenBlockModal();
    });
    return a;
}

function _rptOpenBlockModal() {
    const modal = document.getElementById('rptAddBlockModal');
    if (!modal) return;
    _rptBlockChoice = { size: null, type: null };
    modal.querySelectorAll('.rpt-block-size, .rpt-block-type').forEach(el => el.classList.remove('selected'));
    const conf = document.getElementById('rptAddBlockConfirm');
    if (conf) conf.disabled = true;
    modal.style.display = 'block';
}

function _rptInitBlocks() {
    const addBtn = document.getElementById('rptAddBlockBtn');
    const modal  = document.getElementById('rptAddBlockModal');
    if (!addBtn || !modal || addBtn.dataset.bound) return;
    addBtn.dataset.bound = '1';

    const closeModal = () => { modal.style.display = 'none'; _rptInsertTarget = null; };

    addBtn.addEventListener('click', () => { _rptInsertTarget = null; _rptOpenBlockModal(); });
    document.getElementById('rptAddBlockCancel').addEventListener('click', closeModal);
    modal.querySelector('.rpt-block-modal-backdrop').addEventListener('click', closeModal);

    modal.querySelectorAll('.rpt-block-size').forEach(btn => {
        btn.addEventListener('click', () => {
            modal.querySelectorAll('.rpt-block-size').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            _rptBlockChoice.size = btn.dataset.size;
            _rptUpdateConfirm();
        });
    });
    modal.querySelectorAll('.rpt-block-type').forEach(btn => {
        btn.addEventListener('click', () => {
            modal.querySelectorAll('.rpt-block-type').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            _rptBlockChoice.type = btn.dataset.type;
            _rptUpdateConfirm();
        });
    });

    document.getElementById('rptAddBlockConfirm').addEventListener('click', () => {
        const { size, type } = _rptBlockChoice;
        if (!size || !type) return;
        _rptCreateBlock({ size, type, id: 'rptBlock_' + Date.now().toString(36) });
        _rptSaveBlocks();
        closeModal();
    });

    // Restore any saved blocks for this month
    _rptRestoreBlocks();
}

function _rptUpdateConfirm() {
    const btn = document.getElementById('rptAddBlockConfirm');
    if (btn) btn.disabled = !(_rptBlockChoice.size && _rptBlockChoice.type);
}

function _rptCreateBlock({ size, type, id, saved, anchorId, rowId }) {
    const grid = document.getElementById('rptBlocksGrid');
    const page = document.getElementById('rptPage');
    if (!page) return;
    const block = document.createElement('div');
    block.className = 'rpt-block rpt-block-' + type;
    block.id = id;
    block.dataset.size = size;
    block.dataset.type = type;
    // For inline placement (not inside the Custom Blocks grid), make the block fill
    // the available width by default so it stacks naturally with surrounding sections.
    if (anchorId || _rptInsertTarget) block.style.marginBottom = '14px';

    // Delete button
    const del = document.createElement('button');
    del.className = 'rpt-block-del';
    del.textContent = '×';
    del.title = 'Delete this block';
    del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!confirm('Delete this block?')) return;
        block.remove();
        _rptSaveBlocks();
    });
    block.appendChild(del);

    // Control bar: drag handle + size pills
    const controls = document.createElement('div');
    controls.className = 'rpt-block-controls';
    controls.contentEditable = 'false';
    controls.innerHTML = `
        <button type="button" class="rpt-block-drag" title="Drag to reorder">⋮⋮</button>
        <div class="rpt-block-sizes">
            <button type="button" data-size="small"  title="Small (1/3 width)">S</button>
            <button type="button" data-size="medium" title="Medium (1/2 width)">M</button>
            <button type="button" data-size="large"  title="Large (full width)">L</button>
        </div>
        <button type="button" class="rpt-block-dup" title="Duplicate this block">⎘</button>`;
    // Mark current size
    controls.querySelector(`.rpt-block-sizes button[data-size="${size}"]`)?.classList.add('active');
    // Resize handler
    controls.querySelectorAll('.rpt-block-sizes button').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const newSize = btn.dataset.size;
            block.dataset.size = newSize;
            controls.querySelectorAll('.rpt-block-sizes button').forEach(b => b.classList.toggle('active', b === btn));
            _rptSaveBlocks();
        });
    });
    // Duplicate handler
    controls.querySelector('.rpt-block-dup').addEventListener('click', (e) => {
        e.stopPropagation();
        _rptDuplicateBlock(block);
    });
    // Drag — from the ⠿ handle OR anywhere on the block that isn't editable/interactive.
    const dragHandle = controls.querySelector('.rpt-block-drag');
    dragHandle.style.touchAction = 'none';
    dragHandle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        _rptStartBlockDrag(block, e);
    });
    // Whole-block drag: skip when the press lands on text/inputs/controls so editing still works.
    block.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        if (e.target.closest('[contenteditable="true"], input, textarea, select, button, a, .rpt-block-image-drop, .rpt-spacer-grip, .rpt-resize-handle, .rpt-block-sizes')) return;
        if (e.target.closest('.rpt-block-drag')) return; // handle already bound above
        _rptStartBlockDrag(block, e);
    });
    block.appendChild(controls);

    // Content by type
    const content = document.createElement('div');
    content.className = 'rpt-block-content';
    if (type === 'image') {
        if (saved?.imageSrc) {
            content.innerHTML = `<img src="${saved.imageSrc}" alt="">`;
        } else {
            content.innerHTML = `
                <label class="rpt-block-image-drop">
                    <span style="font-size:28px;">🖼</span>
                    <span>Click to choose an image, or drop one here</span>
                    <input type="file" accept="image/*">
                </label>`;
        }
        // Hook up file picker + drop
        const bindImage = () => {
            const drop = content.querySelector('.rpt-block-image-drop');
            const input = content.querySelector('input[type=file]');
            const onFile = (file) => {
                if (!file?.type?.startsWith('image/')) return;
                const reader = new FileReader();
                reader.onload = ev => {
                    content.innerHTML = `<img src="${ev.target.result}" alt="">`;
                    _rptSaveBlocks();
                };
                reader.readAsDataURL(file);
            };
            input?.addEventListener('change', (e) => onFile(e.target.files?.[0]));
            drop?.addEventListener('dragover', (e) => { e.preventDefault(); drop.style.borderColor = '#8B5CF6'; });
            drop?.addEventListener('dragleave', () => { drop.style.borderColor = ''; });
            drop?.addEventListener('drop', (e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]); });
        };
        if (!saved?.imageSrc) bindImage();
    } else if (type === 'notes') {
        content.innerHTML = `<div class="rpt-block-notes-text" contenteditable="true">${saved?.html || 'Click to add a note…'}</div>`;
    } else if (type === 'heading') {
        content.innerHTML = `<h3 contenteditable="true">${saved?.html || 'Section Heading'}</h3>`;
    } else if (type === 'metric') {
        content.innerHTML = `
            <div class="rpt-bm-value" contenteditable="true">${saved?.value || '0'}</div>
            <div class="rpt-bm-label" contenteditable="true">${saved?.label || 'Metric Label'}</div>`;
    } else if (type === 'highlight') {
        content.innerHTML = `<div class="rpt-bh-text" contenteditable="true">${saved?.html || '⭐ Key takeaway — click to edit'}</div>`;
    } else if (type === 'divider') {
        content.innerHTML = `<hr>`;
        // Force large size so the divider always spans full width
        block.dataset.size = 'large';
        size = 'large';
    } else if (type === 'spacer') {
        // Blank vertical space — used to push content onto the next export page.
        const hgt = parseInt(saved?.spacerHeight, 10) || 60;
        block.dataset.size = 'large';
        size = 'large';
        block.style.height = hgt + 'px';
        content.innerHTML = `<div class="rpt-spacer-grip"></div>`;
    }
    block.appendChild(content);

    // Spacer: drag the bottom grip to set its height.
    if (type === 'spacer') {
        const grip = content.querySelector('.rpt-spacer-grip');
        grip?.addEventListener('pointerdown', (e) => {
            e.preventDefault(); e.stopPropagation();
            const startY = e.clientY;
            const startH = block.getBoundingClientRect().height;
            try { grip.setPointerCapture(e.pointerId); } catch (_) {}
            const mv = (ev) => { block.style.height = Math.max(20, Math.round(startH + (ev.clientY - startY))) + 'px'; };
            const up = () => {
                document.removeEventListener('pointermove', mv);
                document.removeEventListener('pointerup', up);
                _rptSaveBlocks();
                if (_rptPreviewOn) _rptRenderPageBreaks();
            };
            document.addEventListener('pointermove', mv);
            document.addEventListener('pointerup', up);
        });
    }

    // Persist on edit
    content.querySelectorAll('[contenteditable="true"]').forEach(el => {
        el.addEventListener('blur', _rptSaveBlocks);
    });

    // Placement.
    // 1. rowId (restore of a side-by-side pair): find or build the shared flex row.
    if (rowId) {
        let row = document.getElementById(rowId);
        if (!row) {
            row = document.createElement('div');
            row.className = 'rpt-block-row';
            row.id = rowId;
            const anchor = anchorId ? document.getElementById(anchorId) : null;
            if (anchor?.parentNode)       anchor.parentNode.insertBefore(row, anchor);
            else if (grid)                grid.appendChild(row);
            else                          page.appendChild(row);
        }
        block.style.marginBottom = '';
        row.appendChild(block);
    }
    // 2. insertTarget set (from clicking an inline "+ Insert block here" anchor).
    else if (_rptInsertTarget && _rptInsertTarget.parentNode) {
        _rptInsertTarget.parentNode.insertBefore(block, _rptInsertTarget);
        block.dataset.anchorId = _rptInsertTarget.id || '';
        _rptInsertTarget = null;
    }
    // 3. restore-flow inline position via anchorId.
    else if (anchorId) {
        const anchor = document.getElementById(anchorId);
        if (anchor?.parentNode) {
            anchor.parentNode.insertBefore(block, anchor);
            block.dataset.anchorId = anchorId;
        } else if (grid) {
            grid.appendChild(block);
        } else {
            page.appendChild(block);
        }
    }
    // 4. default: Custom Blocks grid.
    else if (grid) {
        grid.appendChild(block);
    } else {
        page.appendChild(block);
    }

    // Re-inject anchors so new "+ Insert block here" indicators appear around the new block
    _rptInjectInsertAnchors();
    return block;
}

// Pointer-events drag for a custom block. Started from the ⠿ handle or the block body.
function _rptStartBlockDrag(block, e) {
    const page = document.getElementById('rptPage');
    const startX = e.clientX, startY = e.clientY;
    let dragging = false, lastTarget = null, lastLeft = true, lastAnchor = null;

    const clearTargets = () => {
        document.querySelectorAll('.drop-target-left, .drop-target-right')
            .forEach(b => b.classList.remove('drop-target-left', 'drop-target-right'));
        document.querySelectorAll('.rpt-insert-anchor.drop-anchor-active')
            .forEach(a => a.classList.remove('drop-anchor-active'));
    };

    const move = (ev) => {
        if (!dragging) {
            if (Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) < 5) return;
            dragging = true;
            block.classList.add('dragging');
            document.body.style.userSelect = 'none';
        }
        clearTargets();
        lastTarget = null; lastAnchor = null;

        const prevPE = block.style.pointerEvents;
        block.style.pointerEvents = 'none';
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        block.style.pointerEvents = prevPE;
        const target = under?.closest?.('.rpt-block');

        // 1. Over another block → side-by-side (left / right half).
        if (target && target !== block && !block.contains(target)) {
            const rect = target.getBoundingClientRect();
            lastLeft = ev.clientX < rect.left + rect.width / 2;
            lastTarget = target;
            target.classList.add(lastLeft ? 'drop-target-left' : 'drop-target-right');
            return;
        }
        // 2. Else snap to the nearest insert-anchor → vertical placement anywhere.
        if (!page) return;
        let best = null, bestDist = Infinity;
        page.querySelectorAll('.rpt-insert-anchor').forEach(a => {
            const r = a.getBoundingClientRect();
            const cy = r.top + r.height / 2;
            const outX = (ev.clientX < r.left - 40 || ev.clientX > r.right + 40) ? 4000 : 0;
            const d = Math.abs(ev.clientY - cy) + outX;
            if (d < bestDist) { bestDist = d; best = a; }
        });
        if (best) { lastAnchor = best; best.classList.add('drop-anchor-active'); }
    };

    const up = () => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.body.style.userSelect = '';
        if (!dragging) return;
        block.classList.remove('dragging');
        clearTargets();
        const fromRow = block.closest('.rpt-block-row');
        if (lastTarget && lastTarget !== block) {
            _rptPlaceBeside(block, lastTarget, lastLeft);
        } else if (lastAnchor && lastAnchor.parentNode) {
            block.style.marginBottom = '14px';
            lastAnchor.parentNode.insertBefore(block, lastAnchor);
            if (fromRow && fromRow !== block.parentNode) _rptUnwrapThinRow(fromRow);
        } else {
            return;
        }
        _rptInjectInsertAnchors();
        _rptSaveBlocks();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
}

// Set a block's size and sync its size-button highlight.
function _rptSetBlockSize(block, size) {
    block.dataset.size = size;
    block.querySelectorAll('.rpt-block-sizes button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.size === size);
    });
}

// Drop `dragging` to the left/right of `target`, sharing a flex row so they
// actually sit side-by-side. Creates/joins a .rpt-block-row as needed.
function _rptPlaceBeside(dragging, target, leftSide) {
    const fromRow = dragging.closest('.rpt-block-row');
    let row = target.closest('.rpt-block-row');
    if (!row) {
        row = document.createElement('div');
        row.className = 'rpt-block-row';
        row.id = 'rptRow_' + Math.random().toString(36).slice(2, 8);
        target.parentNode.insertBefore(row, target);
        row.appendChild(target);
    }
    row.insertBefore(dragging, leftSide ? target : target.nextSibling);
    // Two large (100%) blocks can't share a line — demote to medium so they fit.
    [...row.querySelectorAll(':scope > .rpt-block')].forEach(b => {
        if (b.dataset.size === 'large') _rptSetBlockSize(b, 'medium');
    });
    if (fromRow && fromRow !== row) _rptUnwrapThinRow(fromRow);
}

// If a row has 0–1 blocks left, unwrap it back into normal flow.
function _rptUnwrapThinRow(row) {
    const blocks = [...row.querySelectorAll(':scope > .rpt-block')];
    if (blocks.length <= 1) {
        blocks.forEach(b => row.parentNode.insertBefore(b, row));
        row.remove();
    }
}

function _rptSaveBlocks() {
    const page = document.getElementById('rptPage');
    if (!page) return;
    const nextAnchorOf = (node) => {
        let sib = node.nextElementSibling;
        while (sib && (sib.classList.contains('rpt-insert-anchor') || sib.classList.contains('rpt-block') || sib.classList.contains('rpt-block-row'))) {
            sib = sib.nextElementSibling;
        }
        return (sib && sib.id) ? sib.id : undefined;
    };
    const blocks = [...page.querySelectorAll('.rpt-block')].map(b => {
        const type = b.dataset.type;
        const o = { id: b.id, size: b.dataset.size, type };
        // Track placement. A block may live inside a .rpt-block-row (side-by-side);
        // store the rowId so the row is rebuilt on restore. Position is the next
        // non-block/non-anchor sibling of the block (or its row).
        const row = b.closest('.rpt-block-row');
        if (row) {
            o.rowId = row.id;
            o.anchorId = nextAnchorOf(row);
        } else {
            o.anchorId = nextAnchorOf(b);
        }
        if (type === 'image') {
            const img = b.querySelector('img');
            if (img) o.imageSrc = img.getAttribute('src');
        } else if (type === 'notes' || type === 'highlight') {
            o.html = b.querySelector('[contenteditable]')?.innerHTML || '';
        } else if (type === 'heading') {
            o.html = b.querySelector('h3')?.innerHTML || '';
        } else if (type === 'metric') {
            o.value = b.querySelector('.rpt-bm-value')?.textContent || '';
            o.label = b.querySelector('.rpt-bm-label')?.textContent || '';
        } else if (type === 'spacer') {
            o.spacerHeight = parseInt(b.style.height, 10) || 60;
        }
        return o;
    });
    const data = _rptLoadEdits();
    data.blocks = blocks;
    _rptStore(data);
    if (_rptPreviewOn) _rptRenderPageBreaks();
}

function _rptRestoreBlocks() {
    const grid = document.getElementById('rptBlocksGrid');
    const page = document.getElementById('rptPage');
    if (!page) return;
    // Wipe any existing blocks + their row wrappers (inline or in grid)
    page.querySelectorAll('.rpt-block').forEach(b => b.remove());
    page.querySelectorAll('.rpt-block-row').forEach(r => r.remove());
    if (grid) grid.innerHTML = '';
    const data = _rptLoadEdits();
    (data.blocks || []).forEach(saved => _rptCreateBlock({ ...saved, saved }));
    _rptInjectInsertAnchors();
}

function _rptAddMetricTo(card) {
    const label = prompt('New metric label (e.g. "Avg Time on Site"):');
    if (!label) return;
    const value = prompt('Initial value (you can edit it later):', '0');
    if (value === null) return;

    // Find first .metrics-grid in the card, or create one near the top
    let grid = card.querySelector('.metrics-grid');
    if (!grid) {
        grid = document.createElement('div');
        grid.className = 'metrics-grid';
        grid.style.marginBottom = '10px';
        // Insert after the "+ Add Metric" button (which sits after the h3) or after h3
        const addBtn = card.querySelector('.rpt-add-metric-btn');
        const after  = addBtn || card.querySelector('h3');
        if (after) after.insertAdjacentElement('afterend', grid);
        else       card.appendChild(grid);
    }
    const id = 'rptCustomMetric_' + Date.now().toString(36);
    const cell = document.createElement('div');
    cell.className = 'metric-card';
    cell.dataset.rptCustomMetric = '1';
    cell.style.position = 'relative';
    cell.innerHTML = `
        <div class="metric-body">
            <div class="metric-value" id="${id}">${value}</div>
            <div class="metric-label">${label}</div>
        </div>
        <button class="rpt-del-metric" title="Delete this metric" style="position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;border:none;background:rgba(239,68,68,0.15);color:#dc2626;font-size:12px;font-weight:700;cursor:pointer;display:none;align-items:center;justify-content:center;">×</button>
    `;
    cell.addEventListener('mouseenter', () => { cell.querySelector('.rpt-del-metric').style.display = 'flex'; });
    cell.addEventListener('mouseleave', () => { cell.querySelector('.rpt-del-metric').style.display = 'none'; });
    cell.querySelector('.rpt-del-metric').addEventListener('click', (e) => {
        e.stopPropagation();
        cell.remove();
        _rptSaveEdits();
    });
    grid.appendChild(cell);
    _rptApplyEditableMode();
    _rptSaveEdits();
}

function _rptAddSection(tpl) {
    const t   = _rptTemplates[tpl] || _rptTemplates.custom;
    const id  = 'rptCustom_' + Date.now().toString(36);
    const div = document.createElement('div');
    div.className = 'rpt-platform';
    div.id = id;
    div.dataset.rptCustom = '1';
    div.style.cssText = 'background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:22px;margin-bottom:20px;';
    div.innerHTML = `
        <h3 style="margin:0 0 14px;font-size:20px;font-weight:800;color:${t.color};">${t.title}</h3>
        <div class="metrics-grid" style="margin-bottom:10px;">
            <div class="metric-card"><div class="metric-body"><div class="metric-value">0</div><div class="metric-label">Metric 1</div></div></div>
            <div class="metric-card"><div class="metric-body"><div class="metric-value">0</div><div class="metric-label">Metric 2</div></div></div>
            <div class="metric-card"><div class="metric-body"><div class="metric-value">0</div><div class="metric-label">Metric 3</div></div></div>
            <div class="metric-card"><div class="metric-body"><div class="metric-value">0</div><div class="metric-label">Metric 4</div></div></div>
        </div>
        <div data-rpt-edit="1" style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:14px;font-size:13px;color:#475569;line-height:1.6;min-height:60px;">Click here to write notes or key takeaways for this section…</div>
    `;
    document.getElementById('reportsSection').appendChild(div);
    _rptApplyEditableMode();
    _rptSaveEdits();
    div.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function _reportPeriod() {
    const m = parseInt(document.getElementById('rptMonth').value, 10);
    const y = parseInt(document.getElementById('rptYear').value, 10);
    const start = new Date(y, m, 1);
    const end   = new Date(y, m + 1, 0);
    const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const monthLabels = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
    return {
        startDate: fmt(start),
        endDate: fmt(end),
        days: end.getDate(),
        label: `${monthLabels[m]} ${y}`,
        humanRange: `${fmt(start).replace(/-/g,'/')} - ${fmt(end).replace(/-/g,'/')}`
    };
}

async function loadReportData() {
    const p = _reportPeriod();
    document.getElementById('rptMonthLabel').textContent     = p.label;
    document.getElementById('rptDateRangeLabel').textContent = p.humanRange;
    document.getElementById('rptDurationLabel').textContent  = p.days;
    const coverEl = document.getElementById('rptCoverPeriod');
    if (coverEl) coverEl.textContent = p.label;

    // Compute previous-month range for comparisons
    const prevPeriod = _prevPeriodFor(p);

    // Reset status panel
    ['YouTube','X (Twitter)','LinkedIn','Instagram','Captivate','Gemini AI'].forEach(pl => {
        _rptStatus[pl] = { state: 'live', reason: 'Loading…' };
    });
    _rptRenderStatus();
    // Probe Gemini once
    _rptProbeGemini();

    showLoading(true);
    try {
        await Promise.all([
            _loadReportYouTube(p.startDate, p.endDate, prevPeriod),
            _loadReportTwitter(p.startDate, p.endDate, prevPeriod),
            _loadReportLinkedIn(p.startDate, p.endDate, prevPeriod),
            _loadReportInstagram(p.startDate, p.endDate, prevPeriod),
            _loadReportPodcast(p.startDate, p.endDate, prevPeriod),
        ]);
    } catch (e) {
        console.error('Report load error:', e);
        showToast('Some report data could not be loaded', 'warning');
    } finally {
        showLoading(false);
    }
}

const _setRpt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

// ── Data source status tracker ────────────────────────────────────────────
const _rptStatus = {};
function _rptSetStatus(platform, state, reason) {
    // state: 'live' | 'mock' | 'expired' | 'error' | 'partial' | 'noauth'
    _rptStatus[platform] = { state, reason: reason || '' };
    _rptRenderStatus();
}
function _rptRenderStatus() {
    const list = document.getElementById('rptStatusList');
    if (!list) return;
    const colors = {
        live:    { bg: '#dcfce7', fg: '#166534', label: 'Live' },
        mock:    { bg: '#fef3c7', fg: '#92400E', label: 'Mock' },
        expired: { bg: '#fee2e2', fg: '#991b1b', label: 'Expired' },
        error:   { bg: '#fee2e2', fg: '#991b1b', label: 'Error' },
        partial: { bg: '#dbeafe', fg: '#1e40af', label: 'Partial' },
        noauth:  { bg: '#fef3c7', fg: '#92400E', label: 'No auth' },
    };
    const platforms = ['YouTube','X (Twitter)','LinkedIn','Instagram','Captivate','Gemini AI'];
    list.innerHTML = platforms.map(p => {
        const s = _rptStatus[p] || { state: 'live', reason: '' };
        const c = colors[s.state] || colors.live;
        return `<div title="${s.reason || ''}" style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;">
            <span style="font-size:11px;font-weight:700;padding:2px 7px;border-radius:5px;background:${c.bg};color:${c.fg};">${c.label}</span>
            <span style="font-size:12px;color:#1e293b;font-weight:600;">${p}</span>
        </div>`;
    }).join('');
}

// Compute previous-month period from current period
function _prevPeriodFor(p) {
    const m = parseInt(document.getElementById('rptMonth').value, 10);
    const y = parseInt(document.getElementById('rptYear').value, 10);
    const prevStart = new Date(y, m - 1, 1);
    const prevEnd   = new Date(y, m, 0);
    const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    return { startDate: fmt(prevStart), endDate: fmt(prevEnd) };
}

// Probe Gemini API status (without making a real generation call)
async function _rptProbeGemini() {
    try {
        const res = await fetch('/api/ai/insight', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ platform: '__probe__' })
        });
        const j = await res.json().catch(() => ({}));
        if (j.success) _rptSetStatus('Gemini AI', 'live', 'Ready');
        else if (/GEMINI_API_KEY/i.test(j.error || '')) _rptSetStatus('Gemini AI', 'noauth', 'GEMINI_API_KEY not set in backend/.env');
        else _rptSetStatus('Gemini AI', 'error', j.error || 'Unknown');
    } catch (e) { _rptSetStatus('Gemini AI', 'error', e.message); }
}

// Apply ▲/▼ delta indicator next to a metric
function _setRptDelta(id, current, previous) {
    const el = document.getElementById(id);
    if (!el) return;
    el.querySelectorAll('.rpt-delta').forEach(n => n.remove());
    if (typeof current !== 'number' || typeof previous !== 'number') return;
    if (previous === 0 && current === 0) return;
    const diff = current - previous;
    const pct  = previous === 0 ? (current > 0 ? 100 : 0) : Math.round((diff / Math.abs(previous)) * 100);
    if (diff === 0) return;
    const up   = diff > 0;
    const span = document.createElement('span');
    span.className = 'rpt-delta';
    span.style.cssText = `display:inline-block;margin-left:6px;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;vertical-align:middle;${up ? 'background:#dcfce7;color:#166534;' : 'background:#fee2e2;color:#991b1b;'}`;
    span.textContent = `${up ? '▲' : '▼'} ${Math.abs(pct)}%`;
    el.appendChild(span);
}

// Cache for YT top content so the filter (All/Videos/Shorts) can re-render without refetching
let _ytTopAllVideos = [];

function _classifyYtVideo(v) {
    const dur = _parseYtDuration(v.duration);
    const t   = (v.title || '').toLowerCase();
    if ((dur > 0 && dur <= 60) || t.includes('#shorts') || t.includes('#short')) return 'short';
    // Heuristic: a "podcast" episode is a long video > 20 minutes or contains "podcast"/"episode"
    if (dur >= 20 * 60 || t.includes('podcast') || t.includes('episode')) return 'podcast';
    return 'long';
}

function _renderYtTopContent(filter = 'all') {
    const cont = document.getElementById('rptYtTopContent');
    if (!cont) return;
    const list = _ytTopAllVideos.filter(v => {
        if (filter === 'all') return true;
        const k = _classifyYtVideo(v);
        if (filter === 'shorts') return k === 'short';
        if (filter === 'long')   return k === 'long' || k === 'podcast';
        return true;
    }).slice(0, 8);
    cont.innerHTML = list.length === 0
        ? '<p style="color:#64748b;font-size:13px;">No videos in this filter.</p>'
        : list.map(v => {
            const thumb = v.thumbnail || v.thumbnails?.medium?.url || v.thumbnails?.default?.url || '';
            const vw    = formatNumber(v.statistics?.views || 0);
            const lk    = formatNumber(v.statistics?.likes || 0);
            const kind  = _classifyYtVideo(v);
            const tag   = kind === 'short' ? '<span style="background:#fee2e2;color:#991b1b;padding:2px 6px;border-radius:4px;font-size:9px;font-weight:700;margin-left:6px;">SHORT</span>'
                        : kind === 'podcast' ? '<span style="background:#ede9fe;color:#5b21b6;padding:2px 6px;border-radius:4px;font-size:9px;font-weight:700;margin-left:6px;">PODCAST</span>'
                        : '<span style="background:#dbeafe;color:#1e3a8a;padding:2px 6px;border-radius:4px;font-size:9px;font-weight:700;margin-left:6px;">VIDEO</span>';
            return `<div style="display:flex;gap:12px;align-items:center;padding:10px;border:1px solid #e2e8f0;border-radius:10px;">
                ${thumb ? `<img src="${thumb}" style="width:96px;height:54px;object-fit:cover;border-radius:6px;flex-shrink:0;">` : ''}
                <div style="flex:1;min-width:0;">
                    <div style="font-size:13px;font-weight:600;color:#1e293b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${(v.title || 'Untitled')}${tag}</div>
                    <div style="font-size:11px;color:#64748b;margin-top:3px;">${vw} views · ${lk} likes · ${(v.publishedAt || '').substring(0,10)}</div>
                </div>
            </div>`;
        }).join('');
}

async function _loadReportYouTube(startDate, endDate, prev) {
    try {
        const [analyticsRes, videosRes, tsRes, prevAnalyticsRes] = await Promise.all([
            api.getYouTubeAnalytics(startDate, endDate).catch(e => { _rptSetStatus('YouTube', 'error', e.message); return null; }),
            api.getYouTubeVideos(200).catch(() => null),
            api.getYouTubeTimeSeries(startDate, endDate).catch(() => null),
            prev ? api.getYouTubeAnalytics(prev.startDate, prev.endDate).catch(() => null) : null,
        ]);
        if (!analyticsRes) { _rptSetStatus('YouTube', 'error', 'Analytics endpoint unreachable'); }
        const m  = analyticsRes?.metrics || analyticsRes?.analytics || {};
        const pm = prevAnalyticsRes?.metrics || prevAnalyticsRes?.analytics || {};

        const views     = m.views || 0;
        const watchMin  = m.estimatedMinutesWatched || 0;
        const watchHrs  = Math.round((watchMin / 60) * 10) / 10;
        const avgSec    = m.averageViewDuration || 0;
        const netSubs   = (m.subscribersGained || 0) - (m.subscribersLost || 0);

        const prevViews    = pm.views || 0;
        const prevWatchHrs = Math.round((pm.estimatedMinutesWatched || 0) / 60 * 10) / 10;
        const prevNetSubs  = (pm.subscribersGained || 0) - (pm.subscribersLost || 0);

        _setRpt('rptYtViews',    formatNumber(views));
        _setRpt('rptYtWatchHrs', formatNumber(watchHrs));
        _setRpt('rptYtSubs',     (netSubs >= 0 ? '+' : '') + formatNumber(netSubs));
        _setRptDelta('rptYtViews',    views,     prevViews);
        _setRptDelta('rptYtWatchHrs', watchHrs,  prevWatchHrs);
        _setRptDelta('rptYtSubs',     netSubs,   prevNetSubs);

        // Views over time
        const ts = tsRes?.timeSeries || tsRes?.timeseries || tsRes?.data || [];
        if (Array.isArray(ts) && ts.length > 0) {
            createLineChart('rptYtViewsChart', {
                labels: ts.map(d => d.date || d.day),
                datasets: [{ label: 'Views', data: ts.map(d => d.views || 0), color: '#FF0000', fill: true }]
            });
        }

        // Split videos published in current period by classification
        const start = new Date(startDate), end = new Date(endDate + 'T23:59:59');
        const periodVideos = (videosRes?.videos || []).filter(v => {
            if (!v.publishedAt) return false;
            const pub = new Date(v.publishedAt);
            return pub >= start && pub <= end;
        });
        const shorts    = periodVideos.filter(v => _classifyYtVideo(v) === 'short');
        const longForm  = periodVideos.filter(v => _classifyYtVideo(v) === 'long');
        const podcasts  = periodVideos.filter(v => _classifyYtVideo(v) === 'podcast');
        const longPlusPodcasts = [...longForm, ...podcasts];

        // Previous-period uploads counts
        const prevStart = prev ? new Date(prev.startDate) : null;
        const prevEnd   = prev ? new Date(prev.endDate + 'T23:59:59') : null;
        const prevPeriodVideos = !prev ? [] : (videosRes?.videos || []).filter(v => {
            if (!v.publishedAt) return false;
            const pub = new Date(v.publishedAt);
            return pub >= prevStart && pub <= prevEnd;
        });
        const prevShorts   = prevPeriodVideos.filter(v => _classifyYtVideo(v) === 'short').length;
        const prevLong     = prevPeriodVideos.filter(v => _classifyYtVideo(v) === 'long').length;
        const prevPodcasts = prevPeriodVideos.filter(v => _classifyYtVideo(v) === 'podcast').length;

        const sumStat = (arr, key) => arr.reduce((s, v) => s + (v.statistics?.[key] || 0), 0);

        // Long-form metrics
        const lfViews  = sumStat(longPlusPodcasts, 'views');
        const lfMin    = Math.floor(avgSec / 60), lfSec = avgSec % 60;
        _setRpt('rptYtLfViews',  formatNumber(lfViews));
        _setRpt('rptYtLfImpr',   '—');
        _setRpt('rptYtLfCtr',    '—');
        _setRpt('rptYtLfAvgDur', avgSec ? `${lfMin}:${String(lfSec).padStart(2,'0')}` : '--');

        // Shorts metrics — sum from per-video stats (fallback for when channel analytics returns 0)
        const shViews   = sumStat(shorts, 'views');
        const shWatchHr = Math.round((sumStat(shorts, 'estimatedMinutesWatched') / 60) * 10) / 10;
        const shLikes   = sumStat(shorts, 'likes');
        _setRpt('rptYtShViews',    formatNumber(shViews));
        _setRpt('rptYtShWatchHrs', formatNumber(shWatchHr));
        _setRpt('rptYtShLikes',    formatNumber(shLikes));
        _setRpt('rptYtShCount',    formatNumber(shorts.length));

        // Status: live, partial if channel analytics returns suspicious zeros despite videos having engagement
        const channelHasEng = (m.likes || 0) + (m.comments || 0) > 0;
        const videosHaveEng = sumStat(periodVideos, 'likes') + sumStat(periodVideos, 'comments') > 0;
        if (analyticsRes && videosRes) {
            if (!channelHasEng && videosHaveEng) {
                _rptSetStatus('YouTube', 'partial', 'Channel-level likes/comments returning 0 (YouTube Analytics quirk). Per-video stats used as fallback for Shorts.');
            } else {
                _rptSetStatus('YouTube', 'live', 'YouTube Analytics + Data API');
            }
        } else if (!analyticsRes && !videosRes) {
            _rptSetStatus('YouTube', 'error', 'Both endpoints failed');
        } else {
            _rptSetStatus('YouTube', 'partial', !analyticsRes ? 'Analytics endpoint failing' : 'Videos endpoint failing');
        }

        // Uploads by type (current vs previous month)
        _setRpt('rptYtUploadsLong',    formatNumber(longForm.length));
        _setRpt('rptYtUploadsShorts',  formatNumber(shorts.length));
        _setRpt('rptYtUploadsPodcast', formatNumber(podcasts.length));
        _setRptDelta('rptYtUploadsLong',    longForm.length, prevLong);
        _setRptDelta('rptYtUploadsShorts',  shorts.length,   prevShorts);
        _setRptDelta('rptYtUploadsPodcast', podcasts.length, prevPodcasts);

        // Top content with filter (legacy widget — may not exist in new layout)
        _ytTopAllVideos = [...periodVideos].sort((a, b) => (b.statistics?.views || 0) - (a.statistics?.views || 0));
        _renderYtTopContent('all');
        document.querySelectorAll('.rpt-yt-filter').forEach(btn => {
            btn.onclick = () => {
                document.querySelectorAll('.rpt-yt-filter').forEach(b => {
                    b.classList.remove('active');
                    b.style.background = 'transparent'; b.style.color = '#64748b'; b.style.boxShadow = '';
                });
                btn.classList.add('active');
                btn.style.background = '#fff'; btn.style.color = '#1e293b'; btn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.06)';
                _renderYtTopContent(btn.dataset.filter);
            };
        });

        // ─── New mockup-style YouTube top content table ─────────────────
        const topBody = document.getElementById('rptYtTopBody');
        if (topBody) {
            const top5 = _ytTopAllVideos.slice(0, 5);
            topBody.innerHTML = top5.length === 0
                ? '<tr><td colspan="5" class="rpt-empty">No videos published in this period.</td></tr>'
                : top5.map((v, i) => {
                    const s = v.statistics || {};
                    const title = (v.title || '').slice(0, 60);
                    const date  = (v.publishedAt || '').slice(0, 10);
                    const thumb = v.thumbnail || v.thumbnails?.medium?.url || v.thumbnails?.default?.url || '';
                    const thumbHtml = thumb
                        ? `<img src="${thumb}" alt="" onerror="this.style.display='none'">`
                        : '';
                    return `<tr>
                        <td class="rank">${i + 1}</td>
                        <td class="thumb">${thumbHtml}</td>
                        <td><div class="title">${title}</div><div class="date">${date}</div></td>
                        <td class="num">—</td>
                        <td class="num">${formatNumber(s.views || 0)}</td>
                    </tr>`;
                }).join('');
        }

        // New YT charts in mockup layout
        if (Array.isArray(ts) && ts.length > 0) {
            const labels = ts.map(d => d.date || d.day);
            const views  = ts.map(d => d.views || 0);
            try { if (document.getElementById('rptYtLongChart'))   createLineChart('rptYtLongChart',   { labels, datasets: [{ label: 'Views', data: views, color: '#0f172a', fill: true }] }); } catch (e) {}
            try { if (document.getElementById('rptYtShortsChart')) createLineChart('rptYtShortsChart', { labels, datasets: [{ label: 'Views', data: views, color: '#0f172a', fill: true }] }); } catch (e) {}
        }

        // Shorts "Engaged views" — not exposed, leave em-dash
        _setRpt('rptYtShEngaged', '—');

        // Seed editable takeaways if empty
        const _seed = (id, html) => {
            const el = document.getElementById(id);
            if (el && el.textContent.trim().length === 0) el.innerHTML = html;
        };
        _seed('rptYtViewsTakeaway', `<ol><li>The channel recorded ${formatNumber(views)} views in this period.</li><li>Total watch time: ${watchHrs} hours.</li><li>Net subscriber change: ${(netSubs >= 0 ? '+' : '')}${netSubs}.</li></ol>`);
        _seed('rptYtLfTakeaway',    `<ol><li>Long-form recorded ${formatNumber(lfViews)} views across ${longForm.length} uploads.</li><li>Impressions / CTR / per-period avg view duration: not currently exposed by backend integration.</li></ol>`);
        _seed('rptYtShTakeaway',    `<ol><li>${formatNumber(shViews)} total Shorts views from ${shorts.length} uploads.</li><li>${formatNumber(shLikes)} likes from Shorts content.</li><li>Editable — add per-series breakdown here.</li></ol>`);
        _seed('rptYtAudienceTakeaway', `<p><strong>1. New Viewers:</strong></p><ul><li>(editable) New viewers contributed the largest share of viewership…</li></ul><p><strong>2. Casual Viewers:</strong></p><ul><li>(editable) Casual viewer retention commentary…</li></ul><p><strong>3. Regular Viewers:</strong></p><ul><li>(editable) Regular viewer engagement commentary…</li></ul>`);
    } catch (e) { console.error('YT report:', e); }
}

async function _loadReportTwitter(startDate, endDate, prev) {
    try {
        const [acct, analyticsRes, tweetsRes, prevAnalyticsRes] = await Promise.all([
            api.getTwitterAccount().catch(() => null),
            api.getTwitterAnalytics(startDate, endDate).catch(() => null),
            api.getTwitterTweets(100).catch(() => null),
            prev ? api.getTwitterAnalytics(prev.startDate, prev.endDate).catch(() => null) : null,
        ]);
        const account = acct?.account || acct || {};
        const isMock  = account.id === 'mock_id';

        // Mock-data banner if backend fell back to mock
        const banner = document.getElementById('rptTwMockBanner');
        if (banner) banner.style.display = isMock ? 'block' : 'none';
        _rptSetStatus('X (Twitter)', isMock ? 'mock' : (acct ? 'live' : 'error'),
            isMock ? 'Bearer token missing/invalid → backend serving mock data' : (acct ? 'X API v2' : 'Endpoint unreachable'));

        const a  = analyticsRes?.analytics || analyticsRes || {};
        const pa = prevAnalyticsRes?.analytics || prevAnalyticsRes || {};
        const eng     = (a.likes  || 0) + (a.retweets  || 0) + (a.replies  || 0) + (a.quotes  || 0) + (a.bookmarks  || 0);
        const prevEng = (pa.likes || 0) + (pa.retweets || 0) + (pa.replies || 0) + (pa.quotes || 0) + (pa.bookmarks || 0);

        _setRpt('rptTwFollowers',     formatNumber(account.followers || 0));
        _setRpt('rptTwImpressions',   formatNumber(a.impressions || 0));
        _setRpt('rptTwEngRate',       (a.engagementRate || 0) + '%');
        _setRpt('rptTwEngagements',   formatNumber(eng));
        _setRpt('rptTwProfileVisits', '—');
        _setRpt('rptTwReplies',       formatNumber(a.replies   || 0));
        _setRpt('rptTwLikes',         formatNumber(a.likes     || 0));
        _setRpt('rptTwRetweets',      formatNumber(a.retweets  || 0));
        _setRpt('rptTwBookmarks',     formatNumber(a.bookmarks || 0));
        _setRpt('rptTwShares',        formatNumber(a.quotes    || 0));

        _setRptDelta('rptTwImpressions', a.impressions || 0,    pa.impressions || 0);
        _setRptDelta('rptTwEngagements', eng,                   prevEng);
        _setRptDelta('rptTwLikes',       a.likes || 0,          pa.likes || 0);
        _setRptDelta('rptTwRetweets',    a.retweets || 0,       pa.retweets || 0);
        _setRptDelta('rptTwReplies',     a.replies || 0,        pa.replies || 0);
        _setRptDelta('rptTwBookmarks',   a.bookmarks || 0,      pa.bookmarks || 0);

        // Tweets in range
        const start = new Date(startDate), end = new Date(endDate + 'T23:59:59');
        const tweets = (tweetsRes?.tweets || []).filter(t => {
            const d = new Date(t.createdAt || t.created_at);
            return !isNaN(d) && d >= start && d <= end;
        });

        // Daily engagement and impressions charts
        const byDay = {};
        tweets.forEach(t => {
            const d = (t.createdAt || t.created_at || '').substring(0, 10);
            if (!d) return;
            const m = t.metrics || t.public_metrics || {};
            byDay[d] = byDay[d] || { eng: 0, impr: 0 };
            byDay[d].eng  += (m.likes || m.like_count || 0) + (m.retweets || m.retweet_count || 0)
                          + (m.replies || m.reply_count || 0) + (m.quotes || m.quote_count || 0);
            byDay[d].impr += (m.impressions || m.impression_count || 0);
        });
        const labels = Object.keys(byDay).sort();
        if (labels.length > 0) {
            createLineChart('rptTwImprChart', {
                labels, datasets: [{ label: 'Impressions', data: labels.map(l => byDay[l].impr), color: '#0f172a', fill: true }]
            });
            createLineChart('rptTwEngChart', {
                labels, datasets: [{ label: 'Engagement', data: labels.map(l => byDay[l].eng), color: '#3b82f6', fill: true }]
            });
        }

        // Top tweets by impressions
        const topTweets = [...tweets].sort((a, b) => {
            const ai = (a.metrics || a.public_metrics || {}).impressions || (a.metrics || {}).impression_count || 0;
            const bi = (b.metrics || b.public_metrics || {}).impressions || (b.metrics || {}).impression_count || 0;
            return bi - ai;
        }).slice(0, 5);
        const tEl = document.getElementById('rptTwTopTweets');
        if (tEl) {
            tEl.innerHTML = topTweets.length === 0
                ? '<p style="color:#64748b;font-size:13px;">No tweets in this period.</p>'
                : topTweets.map((t, i) => {
                    const m  = t.metrics || t.public_metrics || {};
                    const txt = (t.text || '').substring(0, 180);
                    const date = (t.createdAt || t.created_at || '').substring(0, 10);
                    return `<div class="rpt-tweet-card" style="display:flex;flex-direction:column;gap:6px;padding:12px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;">
                        <div id="rptTwTweet${i}_date" data-rpt-edit style="font-size:12px;color:#64748b;">${date}</div>
                        <div id="rptTwTweet${i}_text" data-rpt-edit style="font-size:13px;color:#1e293b;line-height:1.5;">${txt}</div>
                        <div style="display:flex;gap:14px;font-size:11px;font-weight:600;color:#475569;">
                            <span id="rptTwTweet${i}_m0" data-rpt-edit>👁 ${formatNumber(m.impressions || m.impression_count || 0)}</span>
                            <span id="rptTwTweet${i}_m1" data-rpt-edit>❤ ${formatNumber(m.likes || m.like_count || 0)}</span>
                            <span id="rptTwTweet${i}_m2" data-rpt-edit>🔁 ${formatNumber(m.retweets || m.retweet_count || 0)}</span>
                            <span id="rptTwTweet${i}_m3" data-rpt-edit>💬 ${formatNumber(m.replies || m.reply_count || 0)}</span>
                            <span id="rptTwTweet${i}_m4" data-rpt-edit>🔖 ${formatNumber(m.bookmarks || m.bookmark_count || 0)}</span>
                        </div>
                    </div>`;
                }).join('');
        }
    } catch (e) { console.error('TW report:', e); }
}

async function _loadReportLinkedIn(startDate, endDate, prev) {
    try {
        // Use raw fetches so we can detect 5xx auth failures (api.request() throws on non-2xx, the .catch
        // in our previous version masked the real reason).
        const rawFetch = async (path) => {
            try {
                const r = await fetch('/api' + path);
                const j = await r.json().catch(() => ({}));
                return { ok: r.ok, status: r.status, body: j };
            } catch (e) { return { ok: false, status: 0, body: { error: e.message } }; }
        };
        const [pageStatsR, overviewR, sharesR, prevStatsR] = await Promise.all([
            rawFetch(`/linkedin/page-stats?startDate=${startDate}&endDate=${endDate}&granularity=DAY`),
            rawFetch('/linkedin/overview'),
            rawFetch('/linkedin/shares?limit=50'),
            prev ? rawFetch(`/linkedin/page-stats?startDate=${prev.startDate}&endDate=${prev.endDate}&granularity=DAY`) : { ok: false, body: null },
        ]);
        const pageStats = pageStatsR.ok ? pageStatsR.body : null;
        const overview  = overviewR.ok  ? overviewR.body  : null;
        const sharesRes = sharesR.ok    ? sharesR.body    : null;
        const prevStats = prevStatsR.ok ? prevStatsR.body : null;

        // Auth banner — trigger on any 401/expired error or 5xx with "expired" text
        const allErrors = [pageStatsR, overviewR, sharesR].map(r => r.body?.error || '').filter(Boolean).join(' ');
        const expired   = /expired|401|Unauthorized/i.test(allErrors);
        const banner    = document.getElementById('rptLiAuthBanner');
        if (banner) banner.style.display = expired ? 'block' : 'none';
        _rptSetStatus('LinkedIn',
            expired ? 'expired' : (overview ? 'live' : 'error'),
            expired ? 'OAuth token expired — refresh in backend/.env' : (overview ? 'LinkedIn API v2' : (allErrors || 'Unreachable')));

        // Aggregate totals + day-by-day from elements
        const elements = pageStats?.raw?.elements || [];
        let totalPageViews = 0, totalDesktop = 0, totalMobile = 0, totalClicks = 0;
        const daily = []; // { date, allViews, desktop, mobile, clicks }
        elements.forEach(el => {
            const start = el.timeRange?.start;
            const tps   = el.totalPageStatistics?.views || {};
            const allV  = tps.allPageViews?.pageViews || 0;
            const dV    = tps.allDesktopPageViews?.pageViews || 0;
            const mV    = tps.allMobilePageViews?.pageViews || 0;
            const cl    = (tps.allPageViews?.clickCount || 0);
            totalPageViews += allV; totalDesktop += dV; totalMobile += mV; totalClicks += cl;
            if (start) daily.push({ date: new Date(start).toISOString().substring(0,10), allViews: allV, desktop: dV, mobile: mV, clicks: cl });
        });
        daily.sort((a, b) => a.date.localeCompare(b.date));

        // Aggregate likes/comments/shares from organization shares posted in window
        const shares = (sharesRes?.shares || []).filter(s => {
            const t = s.created?.time || s.firstPublishedAt || s.lastModified?.time;
            if (!t) return false;
            const d = new Date(t);
            return d >= new Date(startDate) && d <= new Date(endDate + 'T23:59:59');
        });
        let totalLikes = 0, totalComments = 0, totalShares = 0, totalUniqImpressions = 0;
        const engByDay = {};
        shares.forEach(s => {
            const t = s.created?.time || s.firstPublishedAt;
            const date = t ? new Date(t).toISOString().substring(0,10) : null;
            const ins = s.insights || {};
            totalLikes += ins.likes || 0;
            totalComments += ins.comments || 0;
            totalShares += ins.shares || 0;
            totalUniqImpressions += ins.uniqueImpressions || ins.impressions || 0;
            if (date) {
                if (!engByDay[date]) engByDay[date] = { likes: 0, comments: 0, shares: 0 };
                engByDay[date].likes += ins.likes || 0;
                engByDay[date].comments += ins.comments || 0;
                engByDay[date].shares += ins.shares || 0;
            }
        });

        _setRpt('rptLiPageViews', formatNumber(totalPageViews));
        _setRpt('rptLiLikes',     formatNumber(totalLikes));
        _setRpt('rptLiUniqImp',   formatNumber(totalUniqImpressions));
        _setRpt('rptLiShares',    formatNumber(totalShares));

        // Previous-period totals for delta
        const prevElements = prevStats?.raw?.elements || [];
        let prevPageViews = 0;
        prevElements.forEach(el => {
            const tps = el.totalPageStatistics?.views || {};
            prevPageViews += tps.allPageViews?.pageViews || 0;
        });
        _setRptDelta('rptLiPageViews', totalPageViews, prevPageViews);

        // Engagement Over Time (Likes / Comments / Shares)
        const engLabels = Object.keys(engByDay).sort();
        if (engLabels.length > 0) {
            createLineChart('rptLiEngChart', {
                labels: engLabels,
                datasets: [
                    { label: 'Likes',    data: engLabels.map(d => engByDay[d].likes),    color: '#0A66C2' },
                    { label: 'Comments', data: engLabels.map(d => engByDay[d].comments), color: '#10B981' },
                    { label: 'Shares',   data: engLabels.map(d => engByDay[d].shares),   color: '#F59E0B' },
                ]
            });
        }

        // Views Over Time
        if (daily.length > 0) {
            const labs = daily.map(d => d.date);
            createLineChart('rptLiViewsChart', {
                labels: labs,
                datasets: [
                    { label: 'All',     data: daily.map(d => d.allViews), color: '#0A66C2' },
                    { label: 'Desktop', data: daily.map(d => d.desktop),  color: '#6366f1' },
                    { label: 'Mobile',  data: daily.map(d => d.mobile),   color: '#10B981' },
                ]
            });
            createLineChart('rptLiImpChart', {
                labels: labs,
                datasets: [
                    { label: 'Impressions',        data: daily.map(d => d.allViews), color: '#0A66C2' },
                    { label: 'Unique impressions', data: daily.map(d => d.desktop + d.mobile), color: '#8B5CF6' },
                ]
            });
            createLineChart('rptLiImpClickChart', {
                labels: labs,
                datasets: [
                    { label: 'Impressions', data: daily.map(d => d.allViews), color: '#0A66C2' },
                    { label: 'Clicks',      data: daily.map(d => d.clicks),   color: '#EF4444' },
                ]
            });
        }
    } catch (e) { console.error('LI report:', e); }
}

async function _loadReportFacebook_DEPRECATED_(startDate, endDate) {
    try {
        const [insightsRes, postsRes] = await Promise.all([
            api.getFacebookInsights(startDate, endDate, 'day').catch(() => null),
            api.getFacebookPosts(50).catch(() => null),
        ]);
        // Insights endpoint returns flat object: { page_impressions_unique, page_post_engagements, page_views_total }
        const ins = insightsRes?.insights || insightsRes || {};
        _setRpt('rptFbReach',        formatNumber(ins.page_impressions_unique || 0));
        _setRpt('rptFbImpressions',  formatNumber(ins.page_views_total || ins.page_impressions || 0));
        _setRpt('rptFbEngagements',  formatNumber(ins.page_post_engagements || 0));
        _setRpt('rptFbVideoViews',   formatNumber(ins.page_video_views || 0));

        const posts = (postsRes?.posts || []).filter(p => {
            const t = p.created_time;
            if (!t) return false;
            const d = new Date(t);
            return d >= new Date(startDate) && d <= new Date(endDate + 'T23:59:59');
        });
        // Posts have insights.post_impressions_unique (reach) and reactions.summary.total_count
        const top = posts
            .map(p => ({
                ...p,
                _reach: p.insights?.post_impressions_unique || p.insights?.reach || 0,
                _react: p.reactions?.summary?.total_count || 0,
                _comm:  p.comments?.summary?.total_count || 0,
                _click: p.insights?.post_clicks || 0,
            }))
            .sort((a, b) => b._reach - a._reach)
            .slice(0, 6);
        const tEl = document.getElementById('rptFbTopPosts');
        if (tEl) {
            tEl.innerHTML = top.length === 0
                ? '<p style="color:#64748b;font-size:13px;grid-column:1/-1;">No posts in this period.</p>'
                : top.map(p => {
                    const msg = (p.message || p.story || 'Post').substring(0, 120);
                    const img = p.full_picture || p.picture || '';
                    return `<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#fff;">
                        ${img ? `<img src="${img}" style="width:100%;height:130px;object-fit:cover;" onerror="this.style.display='none'">` : '<div style="width:100%;height:80px;background:#f1f5f9;display:flex;align-items:center;justify-content:center;font-size:24px;">📘</div>'}
                        <div style="padding:10px;">
                            <div style="font-size:12px;color:#374151;line-height:1.4;height:50px;overflow:hidden;">${msg}</div>
                            <div style="display:flex;justify-content:space-between;margin-top:8px;border-top:1px solid #f1f5f9;padding-top:6px;font-size:11px;font-weight:600;color:#64748b;">
                                <span>Reach: ${formatNumber(p._reach)}</span>
                                <span>👍 ${formatNumber(p._react)}</span>
                                <span>💬 ${formatNumber(p._comm)}</span>
                            </div>
                        </div>
                    </div>`;
                }).join('');
        }
    } catch (e) { console.error('FB report:', e); }
}

async function _loadReportInstagram(startDate, endDate, prev) {
    try {
        const [overviewRes, insightsRes, mediaRes, reelsRes, prevInsightsRes] = await Promise.all([
            api.getInstagramOverview().catch(() => null),
            api.getInstagramInsights(startDate, endDate).catch(() => null),
            api.getInstagramMedia(50).catch(() => null),
            api.getInstagramReels().catch(() => null),
            prev ? api.getInstagramInsights(prev.startDate, prev.endDate).catch(() => null) : null,
        ]);
        const ov   = overviewRes?.overview || overviewRes || {};
        const ins  = insightsRes?.insights || insightsRes || {};
        const pIns = prevInsightsRes?.insights || prevInsightsRes || {};
        _rptSetStatus('Instagram',
            (overviewRes && insightsRes) ? 'live' : (overviewRes || insightsRes ? 'partial' : 'error'),
            (overviewRes && insightsRes) ? 'Instagram Graph API' : 'Some endpoints failing');
        const followers = ov.followers || ov.account?.followers_count || 0;
        const reach     = ins.reach || 0;
        const views     = ins.views || ins.impressions || 0;
        const newFol    = ins.follower_count || 0;

        _setRpt('rptIgFollowers',    formatNumber(followers));
        _setRpt('rptIgReach',        formatNumber(reach));
        _setRpt('rptIgViews',        formatNumber(views));
        _setRpt('rptIgNewFollowers', formatNumber(newFol));
        _setRptDelta('rptIgReach',        reach,  pIns.reach || 0);
        _setRptDelta('rptIgViews',        views,  pIns.views || pIns.impressions || 0);
        _setRptDelta('rptIgNewFollowers', newFol, pIns.follower_count || 0);

        // Posts in period
        const allMedia = mediaRes?.media || [];
        const posts = allMedia.filter(p => {
            const t = p.timestamp;
            if (!t) return false;
            const d = new Date(t);
            return d >= new Date(startDate) && d <= new Date(endDate + 'T23:59:59');
        });
        const sumPostStat = (arr, ...keys) => arr.reduce((s, p) => {
            for (const k of keys) {
                const v = p[k] ?? p.insights?.[k];
                if (typeof v === 'number') return s + v;
            }
            return s;
        }, 0);
        const totalLikes    = sumPostStat(posts, 'like_count', 'likes');
        const totalComments = sumPostStat(posts, 'comments_count', 'comments');
        const totalSaved    = posts.reduce((s, p) => s + (p.insights?.saved || 0), 0);
        const totalShares   = posts.reduce((s, p) => s + (p.insights?.shares || 0), 0);
        const totalEngage   = totalLikes + totalComments + totalSaved + totalShares;
        const engRate       = views > 0 ? ((totalEngage / views) * 100).toFixed(2) + '%' : '--';

        _setRpt('rptIgEngRate',     engRate);
        _setRpt('rptIgNewPosts',    formatNumber(posts.length));
        _setRpt('rptIgLikes',       formatNumber(totalLikes));
        _setRpt('rptIgSaved',       formatNumber(totalSaved));
        _setRpt('rptIgComments',    formatNumber(totalComments));
        _setRpt('rptIgSharesCount', formatNumber(totalShares));
        _setRpt('rptIgReachKV',     formatNumber(reach));
        _setRpt('rptIgMediaEng',    formatNumber(totalEngage));

        // Reach/Engagement chart by day from posts
        const byDay = {};
        posts.forEach(p => {
            const d = (p.timestamp || '').substring(0, 10);
            if (!d) return;
            byDay[d] = byDay[d] || { reach: 0, eng: 0 };
            byDay[d].reach += (p.reach || p.insights?.reach || 0);
            byDay[d].eng   += (p.like_count || 0) + (p.comments_count || 0);
        });
        const labels = Object.keys(byDay).sort();
        if (labels.length > 0) {
            createLineChart('rptIgReachChart', {
                labels,
                datasets: [
                    { label: 'Reach',      data: labels.map(d => byDay[d].reach), color: '#E4405F', fill: true },
                    { label: 'Engagement', data: labels.map(d => byDay[d].eng),   color: '#8B5CF6' },
                ]
            });
        }

        // Top Performing Content — combined: photos + videos, sorted by total engagement
        const engScore = (p) => {
            const ins = p.insights || {};
            const fromInsights = (ins.likes || 0) + (ins.comments || 0) + (ins.saved || 0) + (ins.shares || 0);
            return fromInsights || ((p.like_count || 0) + (p.comments_count || 0));
        };
        const allMediaSorted = [...posts].sort((a, b) => engScore(b) - engScore(a)).slice(0, 8);
        const renderPCard = (p) => {
            const cap   = (p.caption || '').replace(/\n/g, ' ').slice(0, 100);
            const date  = (p.timestamp || '').slice(0, 10);
            const isVid = p.media_type === 'VIDEO';
            // For VIDEO posts media_url is the .mp4 file (won't load in <img>); use thumbnail_url
            const img   = isVid
                ? (p.thumbnail_url || '')
                : (p.media_url || p.thumbnail_url || '');
            const ins   = p.insights || {};
            const reach = ins.reach || p.reach || 0;
            const eng   = engScore(p);
            const likes = p.like_count || ins.likes || 0;
            const imgHtml = img
                ? `<img src="${img}" onerror="this.style.display='none'">`
                : '<div class="no-img"></div>';
            return `<div class="rpt-pcard${isVid ? ' is-video' : ''}">
                <div class="pimg">${imgHtml}</div>
                <div class="pdate">Date: ${date}</div>
                <div class="pmsg">Message: ${cap || '(no caption)'}</div>
                <table class="pmet">
                    <thead><tr><th>Reach</th><th>Engagement</th><th>Likes</th></tr></thead>
                    <tbody><tr><td>${formatNumber(reach)}</td><td>${formatNumber(eng)}</td><td>${formatNumber(likes)}</td></tr></tbody>
                </table>
            </div>`;
        };
        const topEl = document.getElementById('rptIgTopMedia');
        if (topEl) {
            topEl.innerHTML = allMediaSorted.length === 0
                ? '<div class="rpt-empty-card">No content in this period.</div>'
                : allMediaSorted.map(renderPCard).join('');
        }

        // Reels in period — sortable 6-column table
        const allReels = reelsRes?.reels || reelsRes?.media || [];
        const reelsRaw = allReels.filter(r => {
            const t = r.timestamp;
            if (!t) return true;
            const d = new Date(t);
            return d >= new Date(startDate) && d <= new Date(endDate + 'T23:59:59');
        }).map(r => {
            const ins  = r.insights || {};
            return {
                date:       r.timestamp || '',
                caption:    (r.caption || '').replace(/\n/g, ' ').slice(0, 90),
                reach:      ins.reach || r.reach || 0,
                shares:     ins.shares || 0,
                plays:      r.plays || ins.plays || ins.video_views || 0,
                engagement: (ins.likes || 0) + (ins.comments || 0) + (ins.shares || 0),
                likes:      r.like_count || ins.likes || 0,
            };
        });
        _rptIgReelsData = reelsRaw;
        _rptRenderIgReels();
    } catch (e) { console.error('IG report:', e); }
}

// ─── Sortable Reels table state ─────────────────────────────────────────────
let _rptIgReelsData = [];
let _rptIgReelsSort = { col: 'date', dir: 'desc' };

function _rptRenderIgReels() {
    const tbody = document.querySelector('#rptIgReelsTable tbody');
    if (!tbody) return;
    const rows = [..._rptIgReelsData].sort((a, b) => {
        const { col, dir } = _rptIgReelsSort;
        const va = a[col] ?? 0, vb = b[col] ?? 0;
        const cmp = (typeof va === 'string' && typeof vb === 'string')
            ? va.localeCompare(vb)
            : (va - vb);
        return dir === 'asc' ? cmp : -cmp;
    });
    tbody.innerHTML = rows.length === 0
        ? '<tr><td colspan="6" class="rpt-empty">No reels in this period.</td></tr>'
        : rows.slice(0, 30).map(r => `<tr>
            <td>Date: ${(r.date || '').slice(0, 10)}<span class="reel-msg">Message: ${r.caption}</span></td>
            <td class="num">${formatNumber(r.reach)}</td>
            <td class="num">${formatNumber(r.shares)}</td>
            <td class="num">${formatNumber(r.plays)}</td>
            <td class="num">${formatNumber(r.engagement)}</td>
            <td class="num">${formatNumber(r.likes)}</td>
        </tr>`).join('');
    // Update sort indicator
    document.querySelectorAll('#rptIgReelsTable th[data-sort]').forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sort === _rptIgReelsSort.col) {
            th.classList.add(_rptIgReelsSort.dir === 'asc' ? 'sort-asc' : 'sort-desc');
        }
    });
}

function _rptBindIgReelsSort() {
    const ths = document.querySelectorAll('#rptIgReelsTable th[data-sort]');
    ths.forEach(th => {
        if (th.dataset.sortBound) return;
        th.dataset.sortBound = '1';
        th.addEventListener('click', () => {
            const col = th.dataset.sort;
            if (_rptIgReelsSort.col === col) {
                _rptIgReelsSort.dir = _rptIgReelsSort.dir === 'asc' ? 'desc' : 'asc';
            } else {
                _rptIgReelsSort = { col, dir: 'desc' };
            }
            _rptRenderIgReels();
        });
    });
}

async function _loadReportPodcast(startDate, endDate, prev) {
    try {
        const gte = Math.floor(new Date(startDate).getTime() / 1000);
        const lte = Math.floor(new Date(endDate + 'T23:59:59').getTime() / 1000);
        const [analyticsRes, showsRes] = await Promise.all([
            api.getCaptivateAnalytics('custom', gte, lte).catch(() => null),
            api.getCaptivateShows().catch(() => null),
        ]);
        const a    = analyticsRes || {};
        const sum  = a.summary || {};
        const dls  = sum.downloads       || {};
        const uniq = sum.uniqueListeners || {};
        _rptSetStatus('Captivate',
            analyticsRes ? 'live' : 'error',
            analyticsRes ? `${(showsRes?.shows || []).length} show(s) tracked` : 'Endpoint unreachable');

        // Apple vs Spotify breakdown: Captivate's API does NOT expose this split. The four
        // metric cards in the HTML (rptPdAppleDownloads / rptPdSpotifyDownloads / rptPdAppleShare /
        // rptPdSpotifyShare) are contenteditable — the user pastes the numbers from Captivate's
        // web dashboard. Edits persist per month via the standard rptEdits localStorage flow.

        // Populate the editable narrative ordered list (rptPodcastNotesOl). Seed only on first
        // load (the placeholder "Loading…" is replaced); after that, user edits are preserved
        // by the rptEdits restore step that runs after this loader.
        const _pdLabel    = document.getElementById('rptMonthLabel')?.textContent || 'this period';
        const _pdShows    = showsRes?.shows || [];
        const _pdCount    = _pdShows.length;
        const _pdDl       = dls.selected || dls.last28 || 0;
        const _pdUq       = uniq.selected || uniq.last28 || 0;
        const _pdAll      = dls.allTime || 0;
        const _pdNotesOl  = document.getElementById('rptPodcastNotesOl');
        if (_pdNotesOl && _pdNotesOl.querySelector('li')?.textContent?.includes('Loading')) {
            _pdNotesOl.innerHTML = `
                <li>Data extracted from Captivate (covering Apple and Spotify performance) across ${_pdCount} show${_pdCount===1?'':'s'} indicates ${formatNumber(_pdDl)} downloads and ${formatNumber(_pdUq)} unique listeners for ${_pdLabel}.</li>
                <li>All-time downloads stand at ${formatNumber(_pdAll)}.</li>
                <li>Apple Podcasts drove <strong>(enter #)</strong> listeners, vs Spotify <strong>(enter #)</strong> — see the per-app cards above. Numbers are pulled from your Captivate dashboard.</li>
                <li>(editable) Top episode of the month.</li>
            `;
        }
    } catch (e) { console.error('Podcast report:', e); }
}

// ─── PDF / Word downloads ──────────────────────────────────────────────────
// ─── A4 page-break preview ───────────────────────────────────────────────────
// The PDF export captures #rptPage at this width, then slices it into A4 pages.
const RPT_EXPORT_WIDTH = 719;
let _rptPreviewOn = false;

// Height (in on-screen px, at export width) that maps to one A4 content page.
function _rptPageBreakHeightPx() {
    const PAGE_W_MM = 210, PAGE_H_MM = 297, MARGIN = 8;
    const USABLE_W = PAGE_W_MM - 2 * MARGIN, USABLE_H = PAGE_H_MM - 2 * MARGIN;
    return RPT_EXPORT_WIDTH * (USABLE_H / USABLE_W);
}

function _rptClearPageBreaks() {
    document.querySelectorAll('.rpt-page-break').forEach(e => e.remove());
}

function _rptRenderPageBreaks() {
    const page = document.getElementById('rptPage');
    if (!page) return;
    _rptClearPageBreaks();
    if (getComputedStyle(page).position === 'static') page.style.position = 'relative';
    const h = _rptPageBreakHeightPx();
    const count = Math.ceil(page.scrollHeight / h);
    for (let i = 1; i < count; i++) {
        const line = document.createElement('div');
        line.className = 'rpt-page-break';
        line.style.top = (i * h) + 'px';
        line.innerHTML = `<span class="rpt-page-break-label">▲ end of page ${i}  /  page ${i + 1} ▼</span>`;
        page.appendChild(line);
    }
}

function _rptTogglePagePreview() {
    const section = document.getElementById('reportsSection');
    const page    = document.getElementById('rptPage');
    if (!section || !page) return;
    _rptPreviewOn = !_rptPreviewOn;
    document.getElementById('rptPagePreviewBtn')?.classList.toggle('active', _rptPreviewOn);
    if (_rptPreviewOn) {
        // Use the EXACT export layout (rpt-exporting) so break lines land where the
        // PDF actually cuts. rpt-previewing keeps the toolbar usable + shows the lines.
        section.classList.add('rpt-exporting', 'rpt-previewing');
        page.dataset.prevWidth = page.style.width;
        page.style.width = '719px';
        requestAnimationFrame(() => requestAnimationFrame(_rptRenderPageBreaks));
        showToast('Page preview — lines show the real PDF page breaks', 'info');
    } else {
        section.classList.remove('rpt-exporting', 'rpt-previewing');
        page.style.width = page.dataset.prevWidth || '';
        _rptClearPageBreaks();
    }
}

// Keep break lines in sync when the window resizes while preview is on.
window.addEventListener('resize', () => { if (_rptPreviewOn) _rptRenderPageBreaks(); });

// ─── PDF export — single high-DPI snapshot, sliced into A4 pages ─────────────
async function exportReportToPDF() {
    const section = document.getElementById('reportsSection');
    const page    = document.getElementById('rptPage');
    if (!page || !section) { showToast('No report to export', 'error'); return; }

    if (_rptPreviewOn) _rptTogglePagePreview();   // drop preview lines before capture
    showLoading(true);
    showToast('Generating PDF…', 'info');

    // Hide toolbar/AI/status via .rpt-exporting class. Force the source page width
    // so html2canvas captures exactly the 719px design width (no clipping).
    section.classList.add('rpt-exporting');
    const prevWidth = page.style.width;
    page.style.width = '719px';

    try {
        // Wait two frames + 200ms so chart redraws and DOM mutations settle.
        await new Promise(r => requestAnimationFrame(r));
        await new Promise(r => requestAnimationFrame(r));
        await new Promise(r => setTimeout(r, 250));

        const SCALE = 2;
        const canvas = await html2canvas(page, {
            scale:       SCALE,
            useCORS:     true,
            allowTaint:  false,
            backgroundColor: '#ffffff',
            windowWidth: 719,
            width:       719,
            logging:     false,
            imageTimeout: 8000
        });

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });

        const PAGE_W_MM = 210, PAGE_H_MM = 297, MARGIN = 8;
        const USABLE_W  = PAGE_W_MM - 2 * MARGIN;
        const USABLE_H  = PAGE_H_MM - 2 * MARGIN;

        // Convert source canvas pixels → mm at our target width
        const mmPerPx   = USABLE_W / canvas.width;
        const sliceHPx  = USABLE_H / mmPerPx;
        const pageCount = Math.ceil(canvas.height / sliceHPx);

        for (let i = 0; i < pageCount; i++) {
            if (i > 0) doc.addPage();

            const sy   = i * sliceHPx;
            const srcH = Math.min(sliceHPx, canvas.height - sy);

            // Create a sub-canvas containing just this slice
            const sub = document.createElement('canvas');
            sub.width  = canvas.width;
            sub.height = srcH;
            const ctx = sub.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, sub.width, sub.height);
            ctx.drawImage(canvas, 0, sy, canvas.width, srcH, 0, 0, canvas.width, srcH);

            const sliceHmm = srcH * mmPerPx;
            doc.addImage(sub.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN, MARGIN, USABLE_W, sliceHmm);
        }

        // Page numbering footer
        const total = doc.internal.getNumberOfPages();
        for (let i = 1; i <= total; i++) {
            doc.setPage(i);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(148, 163, 184);
            doc.text(`Page ${i} of ${total}`, PAGE_W_MM - MARGIN, PAGE_H_MM - 3, { align: 'right' });
        }

        const monthLabel = (document.getElementById('rptMonthLabel')?.textContent || 'Report').replace(/\s+/g, '-');
        doc.save(`Prime-VP-Social-Media-Report-${monthLabel}.pdf`);
        showToast('PDF downloaded', 'success');
    } catch (e) {
        console.error('PDF export error:', e);
        showToast('Failed to generate PDF: ' + e.message, 'error');
    } finally {
        page.style.width = prevWidth;
        section.classList.remove('rpt-exporting');
        showLoading(false);
    }
}

// ─── Native .docx helpers (docx library) ────────────────────────────────────
const _RPT_INLINE = new Set(['SPAN','A','B','I','EM','STRONG','U','SMALL','BR','SUP','SUB','LABEL','CODE','MARK','FONT']);
const _RPT_COLSEL  = ['rpt-row','rpt-row3','rpt-row4','rpt-row5','rpt-yt-summary','rpt-post-grid','rpt-block-row','rpt-top'];

function _rptDataUrlToBytes(url) {
    const bin = atob(url.split(',')[1]);
    const a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
}

// Resolve every <img> in the clone to raw bytes (charts via data-URL, local images
// via fetch). Cross-origin images that block fetch are skipped (kept as text).
async function _rptDxLoadImages(root) {
    const map = new Map();
    await Promise.all([...root.querySelectorAll('img')].map(async img => {
        const src = img.getAttribute('src');
        if (!src || map.has(src)) return;
        try {
            let bytes;
            if (src.startsWith('data:')) bytes = _rptDataUrlToBytes(src);
            else { const r = await fetch(src); if (!r.ok) return; bytes = new Uint8Array(await r.arrayBuffer()); }
            const natW = img.naturalWidth || parseInt(img.dataset.dw, 10) || 480;
            const natH = img.naturalHeight || parseInt(img.dataset.dh, 10) || 300;
            map.set(src, { bytes, natW, natH });
        } catch (e) { /* skip un-fetchable image */ }
    }));
    return map;
}

function _rptDxParaProps(el) {
    const D = docx;
    const cl = el.classList;
    let size = 22, bold = false, italics = false, color = '1E293B', align;
    if (el.tagName === 'H1') { size = 44; bold = true; }
    else if (el.tagName === 'H3' || cl.contains('rpt-block-heading')) { size = 28; bold = true; }
    if (cl.contains('rpt-platform-title')) { size = 32; bold = true; color = '0F172A'; align = D.AlignmentType.CENTER; }
    if (cl.contains('rpt-blue-sub') || cl.contains('rpt-sec-title') || cl.contains('rpt-posts-title') || cl.contains('rpt-highlight-title')) { size = 22; bold = true; italics = true; color = '2563EB'; }
    if (cl.contains('value') || cl.contains('cv') || cl.contains('rpt-bm-value')) { size = 34; bold = true; }
    if (cl.contains('label') || cl.contains('cs') || cl.contains('cd') || cl.contains('cdate') || cl.contains('cf') || cl.contains('pdate') || cl.contains('rpt-bm-label') || cl.contains('rpt-chart-footer')) { size = 18; color = '64748B'; }
    if (cl.contains('ct')) { size = 22; bold = true; }
    return { size, bold, italics, color, align };
}

function _rptDxTextLeaf(el) {
    for (const c of el.children) if (!_RPT_INLINE.has(c.tagName)) return false;
    return true;
}

function _rptDxImagePara(info, maxW = 600, maxH = 1200) {
    let w = Math.min(info.natW, maxW);
    let h = Math.round(w * info.natH / info.natW);
    if (h > maxH) { h = maxH; w = Math.round(h * info.natW / info.natH); }
    return new docx.Paragraph({
        children: [new docx.ImageRun({ data: info.bytes, transformation: { width: Math.max(8, w), height: Math.max(8, h) } })],
        spacing: { after: 80 }
    });
}

// Number of columns each grid type is meant to wrap at (matches the on-screen layout).
const _RPT_PERROW = {
    'rpt-row': 2, 'rpt-row3': 3, 'rpt-row4': 4, 'rpt-row5': 5,
    'rpt-yt-summary': 3, 'rpt-post-grid': 2, 'rpt-block-row': 2, 'rpt-top': 2
};

// Build the rich content of one HTML table cell: embedded images, plus each
// block segment / text node as its own paragraph (so title+date, date+message
// don't run together).
function _rptDxCellBlocks(cell, imgMap, isHeader) {
    const blocks = [];
    cell.querySelectorAll('img').forEach(img => {
        const info = imgMap.get(img.getAttribute('src'));
        if (info) blocks.push(_rptDxImagePara(info, 95, 95));
    });
    const segs = [];
    cell.childNodes.forEach(n => {
        if (n.nodeType === 3) { const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) segs.push(t); }
        else if (n.nodeType === 1 && n.tagName !== 'IMG') { const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) segs.push(t); }
    });
    segs.forEach(t => blocks.push(new docx.Paragraph({
        children: [new docx.TextRun({ text: t, bold: !!isHeader, size: 19, color: isHeader ? '475569' : '1E293B' })]
    })));
    if (!blocks.length) blocks.push(new docx.Paragraph({ text: '' }));
    return blocks;
}

function _rptDxNoBorders() {
    const n = { style: docx.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    return { top: n, bottom: n, left: n, right: n, insideHorizontal: n, insideVertical: n };
}
function _rptDxThinBorders() {
    const b = { style: docx.BorderStyle.SINGLE, size: 2, color: 'E2E8F0' };
    return { top: b, bottom: b, left: b, right: b, insideHorizontal: b, insideVertical: b };
}

// A real Word table from an HTML <table> — keeps thumbnails and multi-line cells.
function _rptDxDataTable(tableEl, imgMap) {
    // Only this table's own rows (not nested tables' rows).
    const trs = [...tableEl.querySelectorAll('tr')].filter(tr => tr.closest('table') === tableEl);
    const rows = trs.map(tr => {
        const cells = [...tr.children].filter(c => c.tagName === 'TD' || c.tagName === 'TH');
        if (!cells.length) return null;
        return new docx.TableRow({
            children: cells.map(c => new docx.TableCell({
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: _rptDxCellBlocks(c, imgMap, c.tagName === 'TH')
            }))
        });
    }).filter(Boolean);
    if (!rows.length) return null;
    return new docx.Table({ width: { size: 100, type: docx.WidthType.PERCENTAGE }, borders: _rptDxThinBorders(), rows });
}

// Side-by-side card grid → Word table that WRAPS into rows of `perRow` columns
// (matches the on-screen flex-wrap; otherwise 8 cards become 8 squished columns).
function _rptDxColumnTable(containerEl, imgMap) {
    const kids = [...containerEl.children].filter(n => n.nodeType === 1);
    if (!kids.length) return null;
    let perRow = 2;
    for (const c of containerEl.classList) if (_RPT_PERROW[c]) { perRow = _RPT_PERROW[c]; break; }
    if (containerEl.classList.contains('cols4')) perRow = 4;
    perRow = Math.min(perRow, kids.length);
    const w = Math.max(1, Math.floor(100 / perRow));
    const mkCell = (k) => {
        let blocks = k ? _rptDxWalk(k, imgMap) : [];
        if (!blocks.length) blocks = [new docx.Paragraph({ text: '' })];
        return new docx.TableCell({
            width: { size: w, type: docx.WidthType.PERCENTAGE },
            margins: { top: 40, bottom: 40, left: 80, right: 80 },
            borders: _rptDxNoBorders(),
            children: blocks
        });
    };
    const rows = [];
    for (let r = 0; r < kids.length; r += perRow) {
        const slice = kids.slice(r, r + perRow);
        const cells = slice.map(mkCell);
        while (cells.length < perRow) cells.push(mkCell(null)); // pad last row
        rows.push(new docx.TableRow({ children: cells }));
    }
    return new docx.Table({ width: { size: 100, type: docx.WidthType.PERCENTAGE }, borders: _rptDxNoBorders(), rows });
}

// Recursively turn a report element into an ordered array of docx blocks (Paragraph | Table).
function _rptDxWalk(el, imgMap) {
    const out = [];
    for (const node of el.children) {
        if (node.nodeType !== 1) continue;
        const tag = node.tagName, cl = node.classList;

        if (tag === 'IMG') {
            const info = imgMap.get(node.getAttribute('src'));
            if (info) {
                const inPimg = node.parentElement?.classList.contains('pimg');
                const inCell = !!node.closest('td');
                const maxW = inPimg ? 230 : (inCell ? 95 : 600);
                const maxH = inPimg ? 280 : (inCell ? 95 : 1100);
                out.push(_rptDxImagePara(info, maxW, maxH));
            }
            continue;
        }
        if (tag === 'CANVAS') continue; // already swapped to <img> before walking
        if (tag === 'HR') { out.push(new docx.Paragraph({ thematicBreak: true })); continue; }
        if (tag === 'TABLE') { const t = _rptDxDataTable(node, imgMap); if (t) out.push(t); continue; }
        if (_RPT_COLSEL.some(c => cl.contains(c))) { const t = _rptDxColumnTable(node, imgMap); if (t) out.push(t); continue; }
        if (tag === 'UL' || tag === 'OL') {
            [...node.children].forEach(li => {
                const txt = (li.textContent || '').replace(/\s+/g, ' ').trim();
                if (txt) out.push(new docx.Paragraph({ text: txt, bullet: { level: 0 }, spacing: { after: 60 } }));
            });
            continue;
        }
        if (_rptDxTextLeaf(node)) {
            // Join inline children with a space so "3.3K" + delta "▼ 7%" don't run together.
            const txt = (node.children.length
                ? [...node.childNodes].map(n => n.textContent).join(' ')
                : (node.textContent || '')).replace(/\s+/g, ' ').trim();
            if (!txt) continue;
            const p = _rptDxParaProps(node);
            out.push(new docx.Paragraph({
                alignment: p.align,
                spacing: { after: 80 },
                children: [new docx.TextRun({ text: txt, bold: p.bold, italics: p.italics, color: p.color, size: p.size, font: 'Calibri' })]
            }));
            continue;
        }
        // container — recurse
        out.push(..._rptDxWalk(node, imgMap));
    }
    return out;
}

// ─── Word (.docx) export — EDITABLE & cross-platform (native docx) ────────────
// Builds a real Word document with native paragraphs and tables so text stays
// editable/movable and it opens correctly on Windows, Mac, Pages and Google Docs.
// Charts embed as images; data tables and card rows become real Word tables.
async function exportReportToDocx() {
    const section = document.getElementById('reportsSection');
    const page    = document.getElementById('rptPage');
    if (!page) { showToast('No report to export', 'error'); return; }
    if (typeof htmlDocx === 'undefined') { showToast('Word export library not loaded', 'error'); return; }

    if (_rptPreviewOn) _rptTogglePagePreview();
    showLoading(true);
    showToast('Generating Word document…', 'info');

    section.classList.add('rpt-exporting');
    const prevWidth = page.style.width;
    page.style.width = '760px';

    try {
        await new Promise(r => requestAnimationFrame(r));
        await new Promise(r => requestAnimationFrame(r));
        await new Promise(r => setTimeout(r, 250));

        if (typeof docx === 'undefined') { showToast('Word engine not loaded — refresh and retry', 'error'); return; }

        const clone = page.cloneNode(true);

        // Charts (canvas) → <img> with a data-URL (everything else stays live text).
        const srcCanvas = page.querySelectorAll('canvas');
        const clnCanvas = clone.querySelectorAll('canvas');
        srcCanvas.forEach((c, i) => {
            try {
                const img = document.createElement('img');
                img.src = c.toDataURL('image/png');
                img.dataset.dw = Math.min(c.offsetWidth || 480, 600);
                img.dataset.dh = Math.round((c.offsetWidth || 480) * (c.height / c.width));
                if (clnCanvas[i]?.parentNode) clnCanvas[i].parentNode.replaceChild(img, clnCanvas[i]);
            } catch (e) { if (clnCanvas[i]) clnCanvas[i].remove(); }
        });

        // Strip all editing chrome + the modal so they don't appear in the doc.
        clone.querySelectorAll([
            '.rpt-toolbar', '.rpt-ai-btn', '#rptStatusPanel', '.rpt-block-controls',
            '.rpt-block-del', '.rpt-block-dup', '.rpt-section-del', '.rpt-section-dup',
            '.rpt-resize-handle', '.rpt-insert-anchor', '.rpt-page-break', '.rpt-page-break-label',
            '.rpt-spacer-grip', '.rpt-blocks-add', '.rpt-blocks-empty', 'button', '#rptAddBlockModal'
        ].join(', ')).forEach(el => el.remove());

        // Resolve images to bytes (charts + any same-origin/fetchable images).
        const imgMap = await _rptDxLoadImages(clone);

        // Build native Word blocks. Cover gets a page break after it.
        const children = [];
        for (const node of clone.children) {
            if (node.nodeType !== 1) continue;
            children.push(..._rptDxWalk({ children: [node] }, imgMap));
            if (node.classList.contains('rpt-cover')) {
                children.push(new docx.Paragraph({ children: [new docx.PageBreak()] }));
            }
        }
        if (!children.length) children.push(new docx.Paragraph({ text: 'Report is empty.' }));

        const doc = new docx.Document({
            sections: [{
                properties: { page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } } },
                children
            }]
        });

        const blob = await docx.Packer.toBlob(doc);
        const monthLabel = (document.getElementById('rptMonthLabel')?.textContent || 'Report').replace(/\s+/g, '-');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `Prime-VP-Social-Media-Report-${monthLabel}.docx`;
        document.body.appendChild(a); a.click(); a.remove();
        URL.revokeObjectURL(url);
        showToast('Word document downloaded', 'success');
    } catch (e) {
        console.error('Word export error:', e);
        showToast('Failed to generate Word doc: ' + e.message, 'error');
    } finally {
        page.style.width = prevWidth;
        section.classList.remove('rpt-exporting');
        showLoading(false);
    }
}

// Document-level fallback bindings — guarantees the widget panel buttons
// work even if initReportsPage() didn't attach listeners (e.g. cached DOM, race).
document.addEventListener('click', (e) => {
    if (e.target.closest('#rptOpenWidgetsBtn'))                        { e.preventDefault(); _rptOpenWidgets();  }
    else if (e.target.closest('#rptCloseWidgetsBtn'))                  { e.preventDefault(); _rptCloseWidgets(); }
    else if (e.target.id === 'rptWidgetBackdrop')                      { _rptCloseWidgets(); }
    else if (e.target.closest('.rpt-wcat')) {
        const b = e.target.closest('.rpt-wcat');
        document.querySelectorAll('.rpt-wcat').forEach(x => {
            x.classList.remove('active');
            x.style.background = '#f1f5f9'; x.style.color = '#475569';
        });
        b.classList.add('active');
        b.style.background = '#0f172a'; b.style.color = '#fff';
        _rptRenderWidgetGrid(b.dataset.cat);
    }
});

// ── Widget Gallery ─────────────────────────────────────────────────────────
const RPT_WIDGETS = [
    { id: 'kpi-1',     cat: 'kpi',   name: 'Single KPI',         icon: '📊', desc: 'One big metric value' },
    { id: 'kpi-4',     cat: 'kpi',   name: 'KPI Grid (4)',       icon: '🧮', desc: 'Four stacked metric cards' },
    { id: 'kpi-2col',  cat: 'kpi',   name: 'Two-Column Stats',   icon: '⚖️', desc: 'Lifetime vs Period style' },
    { id: 'line',      cat: 'chart', name: 'Line Chart',         icon: '📈', desc: 'Time-series visual' },
    { id: 'bar',       cat: 'chart', name: 'Bar Chart',          icon: '📊', desc: 'Comparison bars' },
    { id: 'donut',     cat: 'chart', name: 'Doughnut',           icon: '🍩', desc: 'Share of total' },
    { id: 'table',     cat: 'chart', name: 'Data Table',         icon: '📋', desc: 'Editable 4-column table' },
    { id: 'heading',   cat: 'text',  name: 'Heading',            icon: '🅷', desc: 'Section heading' },
    { id: 'paragraph', cat: 'text',  name: 'Paragraph',          icon: '¶', desc: 'Free-form text block' },
    { id: 'takeaway',  cat: 'text',  name: 'Key Takeaway',       icon: '⭐', desc: 'Amber callout box' },
    { id: 'divider',   cat: 'text',  name: 'Divider',            icon: '—', desc: 'Horizontal rule' },
    { id: 'image',     cat: 'media', name: 'Image Placeholder',  icon: '🖼', desc: 'Drop or click to add image' },
    { id: 'twocol',    cat: 'media', name: 'Two-Column Layout',  icon: '⫲', desc: 'Side-by-side blocks' },
];

function _rptOpenWidgets() {
    const panel    = document.getElementById('rptWidgetPanel');
    const backdrop = document.getElementById('rptWidgetBackdrop');
    if (!panel) return;

    // Populate target dropdown with current platform cards
    const sel = document.getElementById('rptWidgetTarget');
    if (sel) {
        const opts = ['<option value="end">End of report</option>'];
        document.querySelectorAll('#reportsSection .rpt-platform').forEach(card => {
            const title = card.querySelector('h3')?.textContent?.trim() || card.id;
            opts.push(`<option value="${card.id}">Inside: ${title}</option>`);
        });
        sel.innerHTML = opts.join('');
    }

    // Populate widget grid
    _rptRenderWidgetGrid('all');

    panel.style.transform = 'translateX(0)';
    if (backdrop) backdrop.style.display = 'block';
}

function _rptCloseWidgets() {
    document.getElementById('rptWidgetPanel').style.transform = 'translateX(110%)';
    document.getElementById('rptWidgetBackdrop').style.display = 'none';
}

function _rptRenderWidgetGrid(cat) {
    const grid = document.getElementById('rptWidgetGrid');
    if (!grid) return;
    const items = RPT_WIDGETS.filter(w => cat === 'all' || w.cat === cat);
    grid.innerHTML = items.map(w => `
        <button class="rpt-widget-card" data-widget="${w.id}" style="text-align:left;border:1px solid #e2e8f0;border-radius:10px;background:#fff;padding:12px;cursor:pointer;transition:all 0.15s;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:22px;line-height:1;">${w.icon}</div>
            <div style="font-size:12px;font-weight:700;color:#1e293b;">${w.name}</div>
            <div style="font-size:10px;color:#64748b;line-height:1.4;">${w.desc}</div>
        </button>
    `).join('');
    grid.querySelectorAll('.rpt-widget-card').forEach(btn => {
        btn.addEventListener('mouseenter', () => { btn.style.borderColor = '#8B5CF6'; btn.style.boxShadow = '0 2px 8px rgba(139,92,246,0.12)'; });
        btn.addEventListener('mouseleave', () => { btn.style.borderColor = '#e2e8f0'; btn.style.boxShadow = ''; });
        btn.addEventListener('click', () => {
            _rptInsertWidget(btn.dataset.widget);
        });
    });
}

function _rptWidgetTarget() {
    const targetId = document.getElementById('rptWidgetTarget')?.value || 'end';
    if (targetId === 'end') return null;
    return document.getElementById(targetId);
}

function _rptInsertWidget(widgetId) {
    const w = RPT_WIDGETS.find(x => x.id === widgetId);
    if (!w) return;
    const target = _rptWidgetTarget();

    let node;
    const uid = 'rptW_' + Date.now().toString(36);

    if (widgetId === 'kpi-1') {
        node = _rptMakeWidgetWrap(uid, 'KPI', _rptKpiGridHtml(1));
    } else if (widgetId === 'kpi-4') {
        node = _rptMakeWidgetWrap(uid, 'KPI Grid', _rptKpiGridHtml(4));
    } else if (widgetId === 'kpi-2col') {
        node = _rptMakeWidgetWrap(uid, 'Two-Column Stats', `
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;">
                <div style="background:#fafafa;border:1px solid #e2e8f0;border-radius:10px;padding:14px;">
                    <div style="font-size:11px;font-weight:700;color:#64748b;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">Block A</div>
                    <div style="font-size:22px;font-weight:800;color:#1e293b;">--</div>
                    <div style="font-size:11px;color:#64748b;">Label</div>
                </div>
                <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px;padding:14px;">
                    <div style="font-size:11px;font-weight:700;color:#5B21B6;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">Block B</div>
                    <div style="font-size:22px;font-weight:800;color:#5B21B6;">--</div>
                    <div style="font-size:11px;color:#7c3aed;">Label</div>
                </div>
            </div>`);
    } else if (widgetId === 'line' || widgetId === 'bar' || widgetId === 'donut') {
        const cid = 'rptCanvas_' + Date.now().toString(36);
        node = _rptMakeWidgetWrap(uid, w.name, `
            <div style="height:240px;background:#fafafa;border:1px solid #e2e8f0;border-radius:10px;padding:14px;position:relative;">
                <canvas id="${cid}"></canvas>
            </div>
            <div style="font-size:11px;color:#64748b;margin-top:6px;text-align:center;">Edit this block to fill in your own series, or pair with the Data Table widget.</div>`);
        // Render placeholder data
        setTimeout(() => {
            const sample = { line: 'createLineChart', bar: 'createBarChart', donut: 'createDoughnutChart' }[widgetId];
            try {
                if (widgetId === 'line') createLineChart(cid, { labels: ['Wk 1','Wk 2','Wk 3','Wk 4'], datasets: [{ label: 'Sample', data: [10,18,14,22], color:'#8B5CF6', fill:true }] });
                if (widgetId === 'bar')  createBarChart(cid,  { labels: ['A','B','C','D'], datasets: [{ label: 'Sample', data: [12,24,18,30], colors:'#8B5CF6' }] });
                if (widgetId === 'donut') createDoughnutChart(cid, { labels: ['Apple','Spotify','Other'], values: [55, 40, 5], colors: ['#FB2D5F','#1DB954','#94a3b8'] });
            } catch (e) {}
        }, 30);
    } else if (widgetId === 'table') {
        node = _rptMakeWidgetWrap(uid, 'Data Table', `
            <div class="data-table-container">
                <table class="data-table">
                    <thead><tr><th>Column 1</th><th>Column 2</th><th>Column 3</th><th>Column 4</th></tr></thead>
                    <tbody>
                        <tr><td>—</td><td>—</td><td>—</td><td>—</td></tr>
                        <tr><td>—</td><td>—</td><td>—</td><td>—</td></tr>
                        <tr><td>—</td><td>—</td><td>—</td><td>—</td></tr>
                    </tbody>
                </table>
            </div>`);
    } else if (widgetId === 'heading') {
        node = _rptMakeWidgetWrap(uid, '', `<h3 style="margin:0;font-size:18px;font-weight:800;color:#0f172a;" data-rpt-edit="1">Section Heading</h3>`, /*noTitle*/ true);
    } else if (widgetId === 'paragraph') {
        node = _rptMakeWidgetWrap(uid, '', `<div data-rpt-edit="1" style="font-size:14px;color:#374151;line-height:1.7;">Click to edit this paragraph. Use it for context, methodology, or commentary.</div>`, true);
    } else if (widgetId === 'takeaway') {
        node = _rptMakeWidgetWrap(uid, '', `<div data-rpt-edit="1" id="${uid}_take" style="background:#fef3c7;border-left:3px solid #F59E0B;padding:12px 14px;border-radius:0 8px 8px 0;font-size:13px;color:#374151;line-height:1.55;"><strong style="color:#92400E;font-size:11px;letter-spacing:0.5px;">KEY TAKEAWAY:</strong> Click here to write your takeaway…</div>`, true);
    } else if (widgetId === 'divider') {
        node = _rptMakeWidgetWrap(uid, '', `<hr style="border:none;border-top:1px solid #e2e8f0;margin:0;">`, true);
    } else if (widgetId === 'image') {
        node = _rptMakeWidgetWrap(uid, 'Image', `
            <label style="display:flex;align-items:center;justify-content:center;height:180px;border:2px dashed #cbd5e1;border-radius:10px;background:#fafafa;color:#64748b;cursor:pointer;font-size:13px;text-align:center;flex-direction:column;gap:6px;">
                <span style="font-size:28px;">🖼</span>
                <span>Click to choose an image (or drop one anywhere on this section)</span>
                <input type="file" accept="image/*" style="display:none;">
            </label>`);
        setTimeout(() => {
            const inp = node.querySelector('input[type=file]');
            inp?.addEventListener('change', (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = ev => {
                    const lbl = inp.closest('label');
                    if (lbl) {
                        lbl.outerHTML = `<img src="${ev.target.result}" style="width:100%;display:block;border-radius:10px;">`;
                    }
                    _rptSaveEdits();
                };
                reader.readAsDataURL(f);
            });
        }, 30);
    } else if (widgetId === 'twocol') {
        node = _rptMakeWidgetWrap(uid, 'Two-Column', `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
                <div data-rpt-edit="1" style="border:1px solid #e2e8f0;border-radius:10px;padding:14px;font-size:13px;color:#475569;background:#fff;">Left column — click to edit.</div>
                <div data-rpt-edit="1" style="border:1px solid #e2e8f0;border-radius:10px;padding:14px;font-size:13px;color:#475569;background:#fff;">Right column — click to edit.</div>
            </div>`);
    } else {
        return;
    }

    // Place into target
    if (target) target.appendChild(node);
    else        document.getElementById('reportsSection').appendChild(node);

    _rptApplyEditableMode();
    _rptSaveEdits();
    _rptCloseWidgets();
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function _rptKpiGridHtml(n) {
    const cells = Array(n).fill().map((_, i) => `
        <div class="metric-card"><div class="metric-body">
            <div class="metric-value">--</div>
            <div class="metric-label">Metric ${i + 1}</div>
        </div></div>`).join('');
    return `<div class="metrics-grid">${cells}</div>`;
}

function _rptMakeWidgetWrap(id, title, innerHtml, noTitle = false) {
    const div = document.createElement('div');
    div.id = id;
    div.dataset.rptWidget = '1';
    div.style.cssText = 'position:relative;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin:14px 0;';
    div.innerHTML = (noTitle ? '' : `<div style="font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:10px;" data-rpt-edit="1">${title}</div>`) + innerHtml;
    // Delete button
    const del = document.createElement('button');
    del.innerHTML = '×';
    del.title = 'Delete this widget';
    del.style.cssText = 'position:absolute;top:8px;right:10px;width:24px;height:24px;border-radius:50%;border:1px solid #fecaca;background:#fff;color:#ef4444;font-size:14px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;';
    del.addEventListener('click', (e) => { e.stopPropagation(); div.remove(); _rptSaveEdits(); });
    div.appendChild(del);
    return div;
}


// (old jsPDF-based exportReportToPDF removed — superseded by html2pdf version above)

