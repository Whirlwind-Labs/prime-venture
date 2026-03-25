require('dotenv').config();
const axios = require('axios');

axios.get('https://my.captivate.fm/main-CZEFGZ35.js', {
  headers: { 'User-Agent': 'Mozilla/5.0' }
}).then(r => {
  const js = r.data;

  // Find strings containing analytics-related keywords
  const found = new Set();

  // Pattern 1: strings containing analytics keywords
  const re1 = /["']([^"']*(?:download|analytic|audience|listener|engagement|insight|country|device|app|os_|platform)[^"']{0,100})["']/gi;
  for (const m of js.matchAll(re1)) {
    const s = m[1];
    if (s.startsWith('/') || s.includes('captivate') || s.includes('api')) {
      found.add(s.substring(0, 120));
    }
  }

  // Pattern 2: insights domain usage
  const re2 = /insights\.captivate\.fm[^\s"'`]{0,100}/gi;
  for (const m of js.matchAll(re2)) found.add(m[0].substring(0, 120));

  // Pattern 3: /api/ paths
  const re3 = /["']\/[a-z][a-z0-9/_-]{5,60}(?:analytic|download|audience|listener|engagement|insight|country)[^"']{0,60}["']/gi;
  for (const m of js.matchAll(re3)) found.add(m[0].substring(0, 120));

  console.log('Relevant strings (' + found.size + '):');
  [...found].sort().slice(0, 60).forEach(s => console.log(' ', s));
}).catch(e => console.log('Error:', e.message));
