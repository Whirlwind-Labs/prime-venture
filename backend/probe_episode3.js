require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';
const ep1 = '9ebe4876-6203-432c-90e4-414cc5ee7359'; // top episode by all-time downloads (238)

const now = Math.floor(Date.now() / 1000);
const pubDate = new Date('2025-12-18T06:30:00.000Z');
const pub24h  = Math.floor(pubDate.getTime() / 1000) + 86400;
const pub28d  = Math.floor(pubDate.getTime() / 1000) + 28 * 86400;
const allStart = Math.floor(new Date('2025-09-01').getTime() / 1000);

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // getByIdAnalytics - episode detail endpoint
  try {
    const r = await axios.get(`${base}/episodes/${ep1}/analytics`, { headers });
    console.log('✅ /episodes/:id/analytics:', JSON.stringify(r.data).substring(0,500));
  } catch(e) { console.log('❌ /episodes/:id/analytics:', e.response?.status); }

  // Episode overview - today (start of today)
  const todayStart = now - (now % 86400);
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/${ep1}`, { headers, params: { start: todayStart, end: now } });
    console.log('\n✅ episode overview today:', JSON.stringify(r.data));
  } catch(e) { console.log('\n❌ episode overview today:', e.response?.status); }

  // Episode overview - first 24h after publish
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/${ep1}`, {
      headers,
      params: { start: Math.floor(pubDate.getTime()/1000), end: pub24h }
    });
    console.log('\n✅ episode first 24h:', JSON.stringify(r.data));
  } catch(e) { console.log('\n❌ episode first 24h:', e.response?.status); }

  // Episode overview - first 28 days after publish
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/${ep1}`, {
      headers,
      params: { start: Math.floor(pubDate.getTime()/1000), end: pub28d }
    });
    console.log('\n✅ episode first 28d:', JSON.stringify(r.data));
  } catch(e) { console.log('\n❌ episode first 28d:', e.response?.status); }

  // overview with requiresUnique=true to get unique listeners
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/${ep1}`, {
      headers, params: { requiresUnique: 'true' }
    });
    console.log('\n✅ episode overview requiresUnique:', JSON.stringify(r.data));
  } catch(e) { console.log('\n❌ episode overview requiresUnique:', e.response?.status, JSON.stringify(e.response?.data).substring(0,80)); }

  // over-time for episode all-time (since publish)
  try {
    const r = await axios.post(`${base}/insights/${showId}/over-time/${ep1}`, {
      gteUnix: Math.floor(pubDate.getTime()/1000),
      lteUnix: now,
      interval: '1d'
    }, { headers });
    console.log('\n✅ episode over-time (since pub) total:', r.data.total, 'uniqueTotal:', r.data.uniqueTotal, 'days:', r.data.overTime?.length);
    // Find non-zero entries
    const nonZero = r.data.overTime?.filter(d => d.total > 0);
    console.log('  non-zero days:', nonZero?.length, 'sample:', JSON.stringify(nonZero?.slice(0,3)));
  } catch(e) { console.log('\n❌ episode over-time since pub:', e.response?.status); }

  // Try admin/insights/range for episode breakdown (byLocation etc)
  try {
    const r = await axios.post(`${base}/admin/insights/range`, {
      start: new Date(pubDate).toUTCString(),
      end: new Date(now * 1000).toUTCString(),
      timezone: 'UTC',
      interval: '1D',
      types: ['byLocation','byUserAgentBrowser','byUserAgentOs','byUserAgentDevice']
    }, { headers });
    console.log('\n✅ admin/insights/range:', JSON.stringify(r.data).substring(0,500));
  } catch(e) { console.log('\n❌ admin/insights/range:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // Try episode-level range
  try {
    const r = await axios.post(`${base}/insights/${showId}/range/${ep1}`, {
      gteUnix: Math.floor(pubDate.getTime()/1000), lteUnix: now
    }, { headers });
    console.log('\n✅ episode range:', JSON.stringify(r.data).substring(0,300));
  } catch(e) { console.log('\n❌ episode range:', e.response?.status); }

  // Find episode-level breakdown endpoints in JS
  const jsR = await axios.get('https://my.captivate.fm/main-CZEFGZ35.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const js = jsR.data;

  // rfe, sfe, lfe date range builders
  for (const fn of ['rfe', 'sfe', 'lfe', 'afe']) {
    const idx = js.indexOf(fn + '(');
    if (idx > -1) {
      const context = js.substring(idx, idx + 200);
      if (context.includes('Unix') || context.includes('start') || context.includes('end') || context.includes('date')) {
        console.log(`\n${fn} function:`, context);
      }
    }
  }

  // Find app/os/country breakdown per episode
  const epBreakRe = /(?:byUserAgent|byLocation|listenedUsing|listenedOn|operatingSystem|howTheyListen)[^;]{0,400}/g;
  const found = new Set();
  for (const m of js.matchAll(epBreakRe)) found.add(m[0].substring(0, 300));
  console.log('\nBreakdown-related code:');
  [...found].slice(0,6).forEach(s => console.log('\n', s));

}).catch(console.error);
