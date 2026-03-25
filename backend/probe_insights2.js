require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';

const now = Math.floor(Date.now() / 1000);
const day1   = now - 1 * 86400;
const day7   = now - 7 * 86400;
const day28  = now - 28 * 86400;
const day90  = now - 90 * 86400;
const allTime = 0; // epoch start

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // 1. over-time with correct interval values for daily trend last 28d
  try {
    const r = await axios.post(`${base}/insights/${showId}/over-time`, {
      gteUnix: day28, lteUnix: now, interval: '1d'
    }, { headers });
    console.log('\n✅ over-time (1d, 28d):', JSON.stringify(r.data).substring(0, 600));
  } catch(e) { console.log('❌ over-time 1d ->', e.response?.status, JSON.stringify(e.response?.data)); }

  // 2. overview with correct param name
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/`, { headers });
    console.log('\n✅ overview (no params):', JSON.stringify(r.data).substring(0, 600));
  } catch(e) { console.log('❌ overview ->', e.response?.status, JSON.stringify(e.response?.data)); }

  // 3. total unique listeners
  try {
    const r = await axios.get(`${base}/insights/${showId}/total/listeners`, { headers });
    console.log('\n✅ total/listeners:', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ total/listeners ->', e.response?.status); }

  // 4. total unique
  try {
    const r = await axios.get(`${base}/insights/${showId}/total/unique`, { headers });
    console.log('\n✅ total/unique:', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ total/unique ->', e.response?.status); }

  // 5. monthly unique listeners
  try {
    const r = await axios.get(`${base}/insights/${showId}/monthly/listeners`, { headers });
    console.log('\n✅ monthly/listeners:', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ monthly/listeners ->', e.response?.status); }

  // 6. monthly unique
  try {
    const r = await axios.get(`${base}/insights/${showId}/monthly/unique`, { headers });
    console.log('\n✅ monthly/unique:', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ monthly/unique ->', e.response?.status); }

  // 7. from-episode-publish
  try {
    const r = await axios.get(`${base}/insights/${showId}/from-episode-publish`, { headers });
    console.log('\n✅ from-episode-publish:', JSON.stringify(r.data).substring(0, 400));
  } catch(e) { console.log('❌ from-episode-publish ->', e.response?.status); }

  // 8. averages with different intervals
  for (const days of [1, 7, 28, 90]) {
    try {
      const r = await axios.get(`${base}/insights/${showId}/averages`, { headers, params: { intervalDays: days } });
      console.log(`\n✅ averages (${days}d):`, JSON.stringify(r.data));
    } catch(e) { console.log(`❌ averages ${days}d ->`, e.response?.status); }
  }

  // 9. basic for different periods
  for (const [label, gte] of [['today', day1], ['7d', day7], ['90d', day90], ['alltime', allTime]]) {
    try {
      const r = await axios.post(`${base}/insights/${showId}/basic`, { gteUnix: gte, lteUnix: now, isUnique: false }, { headers });
      console.log(`\n✅ basic downloads ${label}:`, JSON.stringify(r.data));
    } catch(e) { console.log(`❌ basic ${label}:`, e.response?.status); }
    try {
      const r = await axios.post(`${base}/insights/${showId}/basic`, { gteUnix: gte, lteUnix: now, isUnique: true }, { headers });
      console.log(`✅ basic unique ${label}:`, JSON.stringify(r.data));
    } catch(e) { console.log(`❌ basic unique ${label}:`, e.response?.status); }
  }

}).catch(console.error);
