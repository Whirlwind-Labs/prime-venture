require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';

// Date ranges
const now = Math.floor(Date.now() / 1000);
const day7 = now - 7 * 86400;
const day28 = now - 28 * 86400;
const day90 = now - 90 * 86400;
const day365 = now - 365 * 86400;

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // 1. Overview with date range
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/`, {
      headers,
      params: { gte: day28, lte: now }
    });
    console.log('\n✅ /insights/overview:', JSON.stringify(r.data).substring(0, 500));
  } catch(e) { console.log('❌ /insights/overview ->', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // 2. Total downloads
  try {
    const r = await axios.get(`${base}/insights/${showId}/total/downloads`, { headers });
    console.log('\n✅ /insights/total/downloads:', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ /insights/total/downloads ->', e.response?.status); }

  // 3. Averages
  try {
    const r = await axios.get(`${base}/insights/${showId}/averages`, { headers, params: { intervalDays: 28 } });
    console.log('\n✅ /insights/averages:', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ /insights/averages ->', e.response?.status); }

  // 4. Basic (POST) - downloads/listeners
  try {
    const r = await axios.post(`${base}/insights/${showId}/basic`, { gteUnix: day28, lteUnix: now, isUnique: false }, { headers });
    console.log('\n✅ /insights/basic (downloads):', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ /insights/basic ->', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // 5. Basic unique listeners
  try {
    const r = await axios.post(`${base}/insights/${showId}/basic`, { gteUnix: day28, lteUnix: now, isUnique: true }, { headers });
    console.log('\n✅ /insights/basic (unique):', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ /insights/basic unique ->', e.response?.status); }

  // 6. Monthly
  try {
    const r = await axios.get(`${base}/insights/${showId}/monthly/downloads`, { headers });
    console.log('\n✅ /insights/monthly:', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ /insights/monthly ->', e.response?.status); }

  // 7. Over time
  try {
    const r = await axios.post(`${base}/insights/${showId}/over-time`, { gteUnix: day28, lteUnix: now, interval: 'day' }, { headers });
    console.log('\n✅ /insights/over-time:', JSON.stringify(r.data).substring(0, 300));
  } catch(e) { console.log('❌ /insights/over-time ->', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // 8. Last updated
  try {
    const r = await axios.get(`${base}/insights/last-updated`, { headers });
    console.log('\n✅ /insights/last-updated:', JSON.stringify(r.data).substring(0, 200));
  } catch(e) { console.log('❌ /insights/last-updated ->', e.response?.status); }

}).catch(console.error);
