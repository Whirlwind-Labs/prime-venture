var http = require('http');
var options = {
    hostname: 'localhost',
    port: 3001,
    path: '/api/captivate/overview',
    method: 'GET'
};
var req = http.request(options, function(res) {
    var data = '';
    res.on('data', function(chunk) { data += chunk; });
    res.on('end', function() {
        try {
            var parsed = JSON.parse(data);
            console.log('STATUS:', res.statusCode);
            console.log('platform:', parsed.platform);
            console.log('show title:', parsed.show && parsed.show.title || 'N/A');
            console.log('stats:', JSON.stringify(parsed.stats || {}));
            console.log('episode count:', (parsed.episodes || []).length);
            if (parsed.error) console.log('ERROR:', parsed.error);
        } catch(e) {
            console.log('Parse error:', e.message);
            console.log('Raw (first 500):', data.substring(0, 500));
        }
    });
});
req.on('error', function(e) { console.log('Request error:', e.message); });
req.end();
