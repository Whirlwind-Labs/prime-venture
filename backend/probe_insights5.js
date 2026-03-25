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

  // Try over-time with /unique suffix (the ${h} in `over-time${h}`)
  const overTimePaths = [
    `/insights/${showId}/over-time/unique`,
    `/insights/${showId}/over-time/downloads`,
    `/insights/${showId}/over-time/listeners`,
  ];
  for (const p of overTimePaths) {
    try {
      const r = await axios.post(`${base}${p}`, { gteUnix: day28, lteUnix: now, interval: '1d' }, { headers });
      console.log('✅', p, JSON.stringify(r.data).substring(0, 300));
    } catch(e) { console.log('❌', p, e.response?.status, JSON.stringify(e.response?.data).substring(0,80)); }
  }

  // Try overview with episodeId param (the ${i||""} part)
  // overview/ with no episodeId = show-level
  try {
    const r = await axios.get(`${base}/insights/${showId}/overview/`, {
      headers,
      params: { start: day28, end: now }
    });
    console.log('\n✅ overview with date range:', JSON.stringify(r.data).substring(0, 500));
  } catch(e) { console.log('❌ overview date range ->', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // range endpoint
  try {
    const r = await axios.post(`${base}/insights/${showId}/overview/range`, {
      startTimestamp: day28, endTimestamp: now
    }, { headers });
    console.log('\n✅ overview/range:', JSON.stringify(r.data).substring(0, 500));
  } catch(e) { console.log('❌ overview/range ->', e.response?.status, JSON.stringify(e.response?.data).substring(0,100)); }

  // insights range
  try {
    const r = await axios.get(`${base}/insights/${showId}/range/`, { headers, params: { start: day28, end: now } });
    console.log('\n✅ range/:', JSON.stringify(r.data).substring(0, 400));
  } catch(e) { console.log('❌ range/ ->', e.response?.status); }

  // Check over-time full response
  try {
    const r = await axios.post(`${base}/insights/${showId}/over-time`, {
      gteUnix: day28, lteUnix: now, interval: '1d'
    }, { headers });
    const d = r.data;
    console.log('\n✅ over-time full response keys:', Object.keys(d));
    console.log('total:', d.total);
    console.log('overTime sample (3):', JSON.stringify(d.overTime?.slice(0,3)));
    if (d.overTime?.length) {
      console.log('overTime[0] keys:', Object.keys(d.overTime[0]));
    }
  } catch(e) { console.log('❌ over-time ->', e.response?.status); }

  // Try monthly with type param
  for (const type of ['downloads', 'unique', 'listeners']) {
    try {
      const r = await axios.get(`${base}/insights/${showId}/monthly/${type}`, { headers });
      const d = r.data;
      const last3 = d.past_12_months?.slice(-3);
      console.log(`\n✅ monthly/${type} (last 3 months):`, JSON.stringify(last3));
    } catch(e) { console.log(`❌ monthly/${type} ->`, e.response?.status); }
  }

  // alltime total
  try {
    const r = await axios.get(`${base}/insights/${showId}/total/downloads`, { headers });
    console.log('\n✅ total/downloads (alltime):', JSON.stringify(r.data));
  } catch(e) { console.log('❌ total/downloads ->', e.response?.status); }

}).catch(console.error);
