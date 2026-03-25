require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';

const now = Math.floor(Date.now() / 1000);
const day28 = now - 28 * 86400;

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };

  // 1. Try insights.captivate.fm (statsApiUrl from bundle)
  const insightsBase = 'https://insights.captivate.fm';
  const paths = [
    `/shows/${showId}/platform`,
    `/shows/${showId}/apps`,
    `/shows/${showId}/clients`,
    `/shows/${showId}/breakdown`,
    `/shows/${showId}/platforms`,
    `/${showId}/platform`,
    `/${showId}/breakdown`,
  ];
  for (const p of paths) {
    try {
      const r = await axios.get(insightsBase + p, { headers, params: { gte: day28, lte: now }, timeout: 8000 });
      console.log('✅ insights.captivate.fm' + p, JSON.stringify(r.data).substring(0, 300));
    } catch(e) { console.log('❌ insights' + p, e.response?.status || e.code); }
  }

  // 2. Find getPlatformData in JS bundle
  const jsR = await axios.get('https://my.captivate.fm/main-CZEFGZ35.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const js = jsR.data;

  const idx = js.indexOf('getPlatformData');
  if (idx > -1) {
    console.log('\ngetPlatformData context:');
    console.log(js.substring(idx - 200, idx + 800));
  }

  // 3. Also look for 'platform-analysis' endpoint usage
  const paIdx = js.indexOf('platform-analysis');
  if (paIdx > -1) {
    console.log('\nplatform-analysis context:');
    console.log(js.substring(paIdx - 200, paIdx + 600));
  }

  // 4. Look for subscriber endpoint usage
  const subIdx = js.indexOf('/subscriber/');
  if (subIdx > -1) {
    console.log('\nsubscriber endpoint context:');
    console.log(js.substring(subIdx - 100, subIdx + 400));
  }

  // 5. Try compare with correct format
  const compareFormats = [
    [{ gte: day28, lte: now }, { gte: now - 56*86400, lte: day28 }],
    [{ gteUnix: day28, lteUnix: now }, { gteUnix: now - 56*86400, lteUnix: day28 }],
  ];
  for (const val of compareFormats) {
    try {
      const r = await axios.post(`https://api.captivate.fm/insights/${showId}/compare`, { value: val }, { headers });
      console.log('\n✅ compare:', JSON.stringify(r.data).substring(0, 300));
      break;
    } catch(e) { console.log('❌ compare format', JSON.stringify(val[0]).substring(0,40), '->', e.response?.status, JSON.stringify(e.response?.data).substring(0,80)); }
  }

}).catch(console.error);
