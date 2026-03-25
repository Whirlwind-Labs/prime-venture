require('dotenv').config();
const axios = require('axios');

axios.get('https://my.captivate.fm/main-CZEFGZ35.js', {
  headers: { 'User-Agent': 'Mozilla/5.0' }
}).then(r => {
  const js = r.data;

  // Find all /insights/ endpoint calls
  const re = /this\.http\.[a-z]+\(`[^`]*\/insights\/[^`]+`[^)]{0,200}\)/gi;
  const found = new Set();
  for (const m of js.matchAll(re)) found.add(m[0].substring(0, 300));

  console.log('Insights endpoint calls (' + found.size + '):');
  [...found].forEach(s => console.log('\n', s));

  // Also find apiUrl value
  const apiUrlMatch = js.match(/apiUrl['":\s]+['"](https?:\/\/[^'"]+)['"]/);
  if (apiUrlMatch) console.log('\napiUrl:', apiUrlMatch[1]);

  // Find q.apiUrl definition
  const qMatch = js.match(/q\s*=\s*\{[^}]{0,500}apiUrl[^}]{0,200}\}/);
  if (qMatch) console.log('\nq object:', qMatch[0].substring(0, 300));
}).catch(e => console.log('Error:', e.message));
