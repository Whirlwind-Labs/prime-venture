require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';

const now = Math.floor(Date.now() / 1000);
const day28 = now - 28 * 86400;

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // overview with different param names based on the JS: params:p where p is built from gte/lte
  const paramVariants = [
    { startTimestamp: day28, endTimestamp: now },
    { start: day28, end: now },
    { from: day28, to: now },
    { gteUnix: day28, lteUnix: now },
    { startDate: day28, endDate: now },
  ];
  for (const params of paramVariants) {
    try {
      const r = await axios.get(`${base}/insights/${showId}/overview/`, { headers, params });
      console.log('✅ overview', JSON.stringify(params), '->', JSON.stringify(r.data).substring(0, 500));
      break;
    } catch(e) {
      console.log('❌ overview', JSON.stringify(params), '->', e.response?.status, JSON.stringify(e.response?.data).substring(0,80));
    }
  }

  // Now look for the app/country/os breakdown in JS bundle
  const jsR = await axios.get('https://my.captivate.fm/main-CZEFGZ35.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const js = jsR.data;

  // Find all unique insights endpoint patterns
  const re = /[`"']([^`"']*\/insights\/[^`"']{5,120})[`"']/g;
  const paths = new Set();
  for (const m of js.matchAll(re)) paths.add(m[1]);
  console.log('\nAll /insights/ path patterns:');
  [...paths].sort().forEach(p => console.log(' ', p));

  // Find 'country' or 'app' or 'os' near insights
  const engagementRe = /insights[^}]{0,600}(?:country|app|operating|platform|browser|device)[^}]{0,300}/gi;
  const engMatches = [...js.matchAll(engagementRe)];
  console.log('\nEngagement-related insights contexts:');
  engMatches.slice(0, 5).forEach(m => console.log('\n', m[0].substring(0, 500)));

}).catch(console.error);
