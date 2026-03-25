require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';
const ep1 = '9ebe4876-6203-432c-90e4-414cc5ee7359';

const now = Math.floor(Date.now() / 1000);
const allStart = Math.floor(new Date('2025-09-01').getTime() / 1000);
const day28 = now - 28 * 86400;

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // Find getBasicShowAnalytics and getAdminOverviewAnalyticsInRange in JS
  const jsR = await axios.get('https://my.captivate.fm/main-CZEFGZ35.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const js = jsR.data;

  const basicIdx = js.indexOf('getBasicShowAnalytics(e,');
  if (basicIdx > -1) console.log('getBasicShowAnalytics def:', js.substring(basicIdx, basicIdx+300));

  const adminIdx = js.indexOf('getAdminOverviewAnalyticsInRange');
  if (adminIdx > -1) console.log('\ngetAdminOverviewAnalyticsInRange:', js.substring(adminIdx, adminIdx+400));

  // Find the episode analytics component that calls overview with breakdown params
  const overviewEpIdx = js.indexOf('getOverview(this.show.id,this.episodeId');
  if (overviewEpIdx > -1) console.log('\ngetOverview(show, episode):', js.substring(overviewEpIdx - 200, overviewEpIdx + 800));

  // Try getBasicShowAnalytics endpoint (POST /insights/:showId/basic with episodeId)
  try {
    const r = await axios.post(`${base}/insights/${showId}/basic`, {
      gteUnix: allStart, lteUnix: now, isUnique: false, episodeId: ep1
    }, { headers });
    console.log('\n✅ basic with episodeId:', JSON.stringify(r.data));
  } catch(e) { console.log('\n❌ basic episodeId:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // Try overview with breakdown groupings
  const overviewVariants = [
    { params: { groupBy: 'app' } },
    { params: { groupBy: 'country' } },
    { params: { breakdown: 'app' } },
    { params: { type: 'byUserAgentBrowser' } },
    { params: { include: 'byLocation,byUserAgentBrowser,byUserAgentOs' } },
  ];
  for (const v of overviewVariants) {
    try {
      const r = await axios.get(`${base}/insights/${showId}/overview/${ep1}`, { headers, ...v });
      const keys = Object.keys(r.data);
      if (keys.length > 1 || JSON.stringify(r.data).length > 20) {
        console.log('\n✅ overview ep with', JSON.stringify(v), '->', JSON.stringify(r.data).substring(0,300));
      }
    } catch(e) { /* skip */ }
  }

  // Try episode-level over-time with groupBy
  const overTimeVariants = [
    { gteUnix: allStart, lteUnix: now, interval: '1d', groupBy: 'app' },
    { gteUnix: allStart, lteUnix: now, interval: '1d', breakdown: 'app' },
    { gteUnix: allStart, lteUnix: now, interval: '1d', include: ['byUserAgentBrowser'] },
  ];
  for (const v of overTimeVariants) {
    try {
      const r = await axios.post(`${base}/insights/${showId}/over-time/${ep1}`, v, { headers });
      const keys = Object.keys(r.data);
      console.log('\n✅ ep over-time', JSON.stringify(v).substring(50,100), 'keys:', keys);
      if (keys.length > 4) console.log('extra:', JSON.stringify(r.data).substring(0,400));
    } catch(e) { console.log('❌ ep over-time breakdown', e.response?.status, JSON.stringify(e.response?.data).substring(0,80)); }
  }

  // Look at all show-level over-time variants with breakdown
  // The episode analytics screenshot shows "How They Listen" (app/OS/device) and "Where They Listen" (country)
  // These must come from a different endpoint
  // Search bundle for 'byLocation' endpoint
  const locIdx = js.indexOf('byLocation');
  if (locIdx > -1) console.log('\nbyLocation context:', js.substring(locIdx - 300, locIdx + 500));

}).catch(console.error);
