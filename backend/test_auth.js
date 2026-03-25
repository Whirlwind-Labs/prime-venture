var https = require('https');
var body = JSON.stringify({ username: '367c31d0-861e-42e2-999f-ea94988bdf30', apiKey: '6BAOq7yLMJt898WoSqVoWf8c0gKN4LB66UJQV0om' });
var options = {
    hostname: 'api.captivate.fm',
    port: 443,
    path: '/authenticate',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
};
var req = https.request(options, function(res) {
    var data = '';
    res.on('data', function(c) { data += c; });
    res.on('end', function() {
        console.log('Status:', res.statusCode);
        console.log('Body:', data.substring(0, 800));
    });
});
req.on('error', function(e) { console.log('Error:', e.message); });
req.write(body);
req.end();
