require('dotenv').config();
const axios = require('axios');
const captivateService = require('./src/services/captivateService');
const showId = 'ef8a3077-a33f-43b4-8ea2-cd56b5be26fd';

const now = Math.floor(Date.now() / 1000);
const day28 = now - 28 * 86400;
const day90 = now - 90 * 86400;

captivateService.getJWT().then(async jwt => {
  const headers = { Authorization: 'Bearer ' + jwt };
  const base = 'https://api.captivate.fm';

  // Fetch JS bundle to find platform/app breakdown endpoints
  const jsR = await axios.get('https://my.captivate.fm/main-CZEFGZ35.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const js = jsR.data;

  // Look for platform-specific calls
  const platformRe = /(?:apple|spotify|amazon|google|overcast|castro|pocket|app|platform|client|player)[^}]{0,400}insights[^}]{0,200}/gi;
  const found = new Set();
  for (const m of js.matchAll(platformRe)) found.add(m[0].substring(0, 300));
  console.log('Platform-related insights contexts:');
  [...found].slice(0,5).forEach(s => console.log('\n', s));

  // Search for any 'app' or 'client' param in over-time or basic calls
  const appRe = /insights[^}]{0,500}(?:app|client|platform|source)[^}]{0,300}/gi;
  const appFound = new Set();
  for (const m of js.matchAll(appRe)) {
    if (m[0].includes('http') || m[0].includes('post') || m[0].includes('get')) {
      appFound.add(m[0].substring(0, 400));
    }
  }
  console.log('\nApp/platform param contexts:');
  [...appFound].slice(0,5).forEach(s => console.log('\n', s));

  // Try over-time with app filter params
  const appParams = [
    { gteUnix: day28, lteUnix: now, interval: '1d', app: 'com.apple.podcasts' },
    { gteUnix: day28, lteUnix: now, interval: '1d', client: 'apple' },
    { gteUnix: day28, lteUnix: now, interval: '1d', platform: 'apple' },
    { gteUnix: day28, lteUnix: now, interval: '1d', source: 'apple' },
  ];
  for (const p of appParams) {
    try {
      const r = await axios.post(`${base}/insights/${showId}/over-time`, p, { headers });
      console.log('\n✅ over-time with', JSON.stringify(p).substring(50), '->', JSON.stringify(r.data).substring(0,200));
    } catch(e) {
      console.log('❌ over-time', JSON.stringify(p).substring(40,80), '->', e.response?.status, JSON.stringify(e.response?.data).substring(0,80));
    }
  }

  // Try basic with app params
  try {
    const r = await axios.post(`${base}/insights/${showId}/basic`, { gteUnix: day28, lteUnix: now, isUnique: false, apps: ['com.apple.podcasts'] }, { headers });
    console.log('\n✅ basic with apps filter:', JSON.stringify(r.data));
  } catch(e) { console.log('❌ basic apps filter:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // Check what the compare endpoint does
  try {
    const r = await axios.post(`${base}/insights/${showId}/compare`, {
      ranges: [{ gte: day28, lte: now }, { gte: day90, lte: day28 }]
    }, { headers });
    console.log('\n✅ compare:', JSON.stringify(r.data).substring(0,400));
  } catch(e) { console.log('❌ compare:', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

}).catch(console.error);
