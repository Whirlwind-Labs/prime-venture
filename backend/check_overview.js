const http = require('http');
let raw = '';
http.get('http://localhost:3001/api/captivate/overview', res => {
  res.on('data', c => raw += c);
  res.on('end', () => {
    const d = JSON.parse(raw);
    console.log('has analytics:', !!d.analytics);
    console.log('downloads allTime:', d.analytics && d.analytics.summary && d.analytics.summary.downloads && d.analytics.summary.downloads.allTime);
    console.log('topEpisodes length:', d.analytics && d.analytics.topEpisodes && d.analytics.topEpisodes.length);
    const ep0 = d.analytics && d.analytics.topEpisodes && d.analytics.topEpisodes[0];
    console.log('topEpisodes[0]:', JSON.stringify(ep0));
    console.log('dailyTrend length:', d.analytics && d.analytics.engagement && d.analytics.engagement.dailyTrend && d.analytics.engagement.dailyTrend.length);
  });
});
