require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';
const ep1 = '9ebe4876-6203-432c-90e4-414cc5ee7359'; // top episode

const now = Math.floor(Date.now() / 1000);
const day28 = now - 28 * 86400;
const day90 = now - 90 * 86400;
const allStart = Math.floor(new Date('2025-09-01').getTime() / 1000);

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // 1. Episode over-time (full response)
  try {
    const r = await axios.post(`${base}/insights/${showId}/over-time/${ep1}`, {
      gteUnix: allStart, lteUnix: now, interval: '1d'
    }, { headers });
    console.log('✅ episode over-time keys:', Object.keys(r.data));
    console.log('  total:', r.data.total);
    console.log('  uniqueTotal:', r.data.uniqueTotal);
    console.log('  overTime (first 3):', JSON.stringify(r.data.overTime?.slice(0,3)));
    console.log('  uniqueOverTime (first 3):', JSON.stringify(r.data.uniqueOverTime?.slice(0,3)));
    // Check for any breakdown keys
    const extraKeys = Object.keys(r.data).filter(k => !['total','overTime','uniqueTotal','uniqueOverTime'].includes(k));
    if (extraKeys.length) console.log('  extra keys:', extraKeys);
  } catch(e) { console.log('❌ episode over-time:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // 2. Episode overview with no date params (all-time)
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/${ep1}`, { headers });
    console.log('\n✅ episode overview (no params):', JSON.stringify(r.data));
  } catch(e) { console.log('\n❌ episode overview:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // 3. Episode overview with date range
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/${ep1}`, { headers, params: { start: day28, end: now } });
    console.log('\n✅ episode overview (28d):', JSON.stringify(r.data));
  } catch(e) { console.log('\n❌ episode overview 28d:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // 4. Episode total (all-time)
  try {
    const r = await axios.get(`${base}/insights/${showId}/total/${ep1}`, { headers });
    console.log('\n✅ episode total:', JSON.stringify(r.data));
  } catch(e) { console.log('\n❌ episode total:', e.response?.status); }

  // 5. Episode monthly
  try {
    const r = await axios.get(`${base}/insights/${showId}/monthly/${ep1}`, { headers });
    console.log('\n✅ episode monthly (non-zero):', JSON.stringify(r.data.past_12_months?.filter(m => m.y > 0)));
    console.log('  this_month:', r.data.this_month);
  } catch(e) { console.log('\n❌ episode monthly:', e.response?.status); }

  // 6. from-episode-publish for this episode
  try {
    const r = await axios.get(`${base}/insights/${showId}/from-episode-publish`, { headers });
    console.log('\n✅ from-episode-publish for ep1:', r.data.episodeTotals?.[ep1]);
  } catch(e) { console.log('\n❌ from-episode-publish:', e.response?.status); }

  // 7. Try subscriber for episode
  try {
    const r = await axios.get(`${base}/insights/${showId}/subscriber/${ep1}`, { headers });
    console.log('\n✅ subscriber/episode:', JSON.stringify(r.data).substring(0,300));
  } catch(e) { console.log('\n❌ subscriber/episode:', e.response?.status, JSON.stringify(e.response?.data).substring(0,80)); }

  // 8. Episode range/overview
  try {
    const r = await axios.post(`${base}/insights/${showId}/overview/range`, {
      startTimestamp: allStart, endTimestamp: now, episodeId: ep1
    }, { headers });
    console.log('\n✅ overview/range with episodeId:', JSON.stringify(r.data).substring(0,300));
  } catch(e) { console.log('\n❌ overview/range episodeId:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // 9. Check JS bundle for episode-specific analytics (app/country breakdown per episode)
  const jsR = await axios.get('https://my.captivate.fm/main-CZEFGZ35.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const js = jsR.data;

  // Find all StatisticsService methods (second class that has insights)
  const statSvcRe = /getOverTime\(e,i,o,r,a\)[^}]{0,800}/g;
  for (const m of js.matchAll(statSvcRe)) {
    console.log('\ngetOverTime method:', m[0].substring(0, 600));
  }

  // Find getBasic, getAverages, getTotal per episode
  const epMethodRe = /(?:getBasic|getAverages|getTotal|getMonthly|getOverview|getUnique)[^}]{0,300}/g;
  const epMethods = new Set();
  for (const m of js.matchAll(epMethodRe)) epMethods.add(m[0].substring(0,250));
  console.log('\nAnalytics methods found:');
  [...epMethods].forEach(s => console.log(' ', s));

  // Look for app/country/os breakdown calls in episode analytics component
  const epAnalyticsRe = /(?:listened|country|operating|app|browser|device)[A-Za-z]{0,20}\([^)]{0,200}\)[^;]{0,100}/gi;
  const epAnalytics = new Set();
  for (const m of js.matchAll(epAnalyticsRe)) {
    if (m[0].includes('http') || m[0].includes('insights') || m[0].includes('Statistics')) {
      epAnalytics.add(m[0].substring(0,200));
    }
  }
  if (epAnalytics.size > 0) {
    console.log('\nEpisode analytics breakdown calls:');
    [...epAnalytics].forEach(s => console.log(' ', s));
  }

}).catch(console.error);
