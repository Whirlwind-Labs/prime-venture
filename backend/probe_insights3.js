require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';

const now = Math.floor(Date.now() / 1000);
const day28 = now - 28 * 86400;

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // Extract over-time endpoint params - try unique flag
  try {
    const r = await axios.post(`${base}/insights/${showId}/over-time`, {
      gteUnix: day28, lteUnix: now, interval: '1d', isUnique: true
    }, { headers });
    console.log('\n✅ over-time unique:', JSON.stringify(r.data).substring(0, 400));
  } catch(e) { console.log('❌ over-time unique ->', e.response?.status, JSON.stringify(e.response?.data)); }

  // Search the JS bundle for the overview endpoint with correct params
  const jsR = await axios.get('https://my.captivate.fm/main-CZEFGZ35.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const js = jsR.data;

  // Find the overview call with params
  const overviewMatches = [...js.matchAll(/insights[^}]{0,400}overview[^}]{0,400}/g)];
  overviewMatches.forEach(m => {
    if (m[0].includes('param') || m[0].includes('gte') || m[0].includes('country') || m[0].includes('app') || m[0].includes('os')) {
      console.log('\nOverview context:', m[0].substring(0, 400));
    }
  });

  // Find StatisticsService methods fully
  const statSvcIdx = js.indexOf('StatisticsService');
  if (statSvcIdx > -1) {
    // Get surrounding 5000 chars
    const chunk = js.substring(statSvcIdx, statSvcIdx + 8000);
    // Extract all http calls
    const calls = [...chunk.matchAll(/this\.http\.[a-z]+\([^;]{0,400}/g)];
    console.log('\nStatisticsService HTTP calls:');
    calls.forEach(c => console.log(' ', c[0].substring(0, 300)));
  }

}).catch(console.error);
