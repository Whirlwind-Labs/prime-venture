require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';

const now = Math.floor(Date.now() / 1000);
const todayStart = now - (now % 86400); // floor to day
const yesterdayStart = todayStart - 86400;
const day7 = now - 7 * 86400;
const day28 = now - 28 * 86400;
const day90 = now - 90 * 86400;

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // Yesterday
  try {
    const r = await axios.post(`${base}/insights/${showId}/basic`, {
      gteUnix: yesterdayStart, lteUnix: todayStart, isUnique: false
    }, { headers });
    console.log('✅ downloads yesterday:', JSON.stringify(r.data));
  } catch(e) { console.log('❌ yesterday ->', e.response?.status); }

  // from-episode-publish full data
  try {
    const r = await axios.get(`${base}/insights/${showId}/from-episode-publish`, { headers });
    const d = r.data;
    console.log('\n✅ from-episode-publish keys:', Object.keys(d));
    const entries = Object.entries(d.episodeTotals || {});
    console.log('Total episodes with data:', entries.length);
    console.log('Top 5:', entries.sort((a,b)=>b[1]-a[1]).slice(0,5));
  } catch(e) { console.log('❌ from-episode-publish ->', e.response?.status); }

  // over-time 28d full (downloads + unique)
  try {
    const r = await axios.post(`${base}/insights/${showId}/over-time`, {
      gteUnix: day28, lteUnix: now, interval: '1d'
    }, { headers });
    const d = r.data;
    console.log('\n✅ over-time keys:', Object.keys(d));
    console.log('downloads total:', d.total);
    console.log('uniqueTotal:', d.uniqueTotal);
    console.log('overTime length:', d.overTime?.length);
    console.log('uniqueOverTime length:', d.uniqueOverTime?.length);
    console.log('uniqueOverTime sample:', JSON.stringify(d.uniqueOverTime?.slice(0,2)));
  } catch(e) { console.log('❌ over-time ->', e.response?.status); }

  // monthly downloads full
  try {
    const r = await axios.get(`${base}/insights/${showId}/monthly/downloads`, { headers });
    console.log('\n✅ monthly/downloads full:', JSON.stringify(r.data));
  } catch(e) { console.log('❌ monthly/downloads ->', e.response?.status); }

  // all-time: try basic with epoch 0 and large negative
  for (const gte of [1000000, 1000, 0]) {
    try {
      const r = await axios.post(`${base}/insights/${showId}/basic`, { gteUnix: gte, lteUnix: now, isUnique: false }, { headers });
      console.log(`\n✅ basic alltime (gte=${gte}):`, JSON.stringify(r.data));
      break;
    } catch(e) { console.log(`❌ basic gte=${gte}:`, e.response?.status, JSON.stringify(e.response?.data).substring(0,80)); }
  }

}).catch(console.error);
