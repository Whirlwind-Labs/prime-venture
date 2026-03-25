require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';

const now = Math.floor(Date.now() / 1000);
const day28 = now - 28 * 86400;

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // Find StatisticsService fully in JS bundle
  const jsR = await axios.get('https://my.captivate.fm/main-CZEFGZ35.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const js = jsR.data;

  // Find StatisticsService class
  const statIdx = js.indexOf('class t{http;');
  const statEnd = js.indexOf('static \\u0275fac', statIdx);
  if (statIdx > -1) {
    const chunk = js.substring(statIdx, Math.min(statIdx + 5000, statEnd > -1 ? statEnd + 100 : statIdx + 5000));
    console.log('StatisticsService methods:\n', chunk);
  }

  // Also look for 'types' parameter usage near over-time
  const typesRe = /over-time[^}]{0,400}types[^}]{0,200}/g;
  for (const m of js.matchAll(typesRe)) console.log('\nover-time+types:', m[0].substring(0,400));

  // Look for getOverTime or similar
  const otRe = /getOverTime[^}]{0,600}/g;
  for (const m of js.matchAll(otRe)) console.log('\ngetOverTime:', m[0].substring(0,500));

  // Try over-time with types param (from the context above)
  const typeTests = [
    { gteUnix: day28, lteUnix: now, interval: '1d', types: ['apple', 'spotify'] },
    { gteUnix: day28, lteUnix: now, interval: '1d', types: ['com.apple.podcasts'] },
    { gteUnix: day28, lteUnix: now, interval: '1d', types: ['download'] },
  ];
  for (const p of typeTests) {
    try {
      const r = await axios.post(`${base}/insights/${showId}/over-time`, p, { headers });
      console.log('\n✅ over-time types', JSON.stringify(p.types), JSON.stringify(r.data).substring(0,200));
    } catch(e) { console.log('❌ over-time types', JSON.stringify(p.types), e.response?.status, JSON.stringify(e.response?.data).substring(0,80)); }
  }

  // Episode-level analytics
  // Pick the top episode id from previous probe
  const ep1 = '9ebe4876-6203-432c-90e4-414cc5ee7359';

  // Try episode-level over-time
  try {
    const r = await axios.post(`${base}/insights/${showId}/over-time/${ep1}`, { gteUnix: day28, lteUnix: now, interval: '1d' }, { headers });
    console.log('\n✅ episode over-time:', JSON.stringify(r.data).substring(0,300));
  } catch(e) { console.log('❌ episode over-time:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // Episode basic
  try {
    const r = await axios.post(`${base}/insights/${showId}/basic/${ep1}`, { gteUnix: day28, lteUnix: now, isUnique: false }, { headers });
    console.log('\n✅ episode basic (show+ep):', JSON.stringify(r.data).substring(0,300));
  } catch(e) { console.log('❌ episode basic (show+ep):', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // Episode overview
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/${ep1}`, { headers });
    console.log('\n✅ episode overview:', JSON.stringify(r.data).substring(0,500));
  } catch(e) { console.log('❌ episode overview:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // Total per episode
  try {
    const r = await axios.get(`${base}/insights/${showId}/total/${ep1}`, { headers });
    console.log('\n✅ episode total:', JSON.stringify(r.data).substring(0,300));
  } catch(e) { console.log('❌ episode total:', e.response?.status); }

  // Monthly per episode
  try {
    const r = await axios.get(`${base}/insights/${showId}/monthly/${ep1}`, { headers });
    console.log('\n✅ episode monthly:', JSON.stringify(r.data).substring(0,300));
  } catch(e) { console.log('❌ episode monthly:', e.response?.status); }

}).catch(console.error);
