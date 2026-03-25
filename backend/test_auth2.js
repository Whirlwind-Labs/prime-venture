var https = require('https');

function testAuth(bodyObj, label) {
    var body = JSON.stringify(bodyObj);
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
            console.log('[' + label + '] Status:', res.statusCode, '| Body:', data.substring(0, 300));
        });
    });
    req.on('error', function(e) { console.log('[' + label + '] Error:', e.message); });
    req.write(body);
    req.end();
}

// Try different field combinations
testAuth({ username: '367c31d0-861e-42e2-999f-ea94988bdf30', token: '6BAOq7yLMJt898WoSqVoWf8c0gKN4LB66UJQV0om' }, 'username+token');
setTimeout(function() {
    testAuth({ username: '367c31d0-861e-42e2-999f-ea94988bdf30', apiKey: '6BAOq7yLMJt898WoSqVoWf8c0gKN4LB66UJQV0om' }, 'username+apiKey');
}, 500);
setTimeout(function() {
    testAuth({ userId: '367c31d0-861e-42e2-999f-ea94988bdf30', token: '6BAOq7yLMJt898WoSqVoWf8c0gKN4LB66UJQV0om' }, 'userId+token');
}, 1000);
setTimeout(function() {
    testAuth({ userId: '367c31d0-861e-42e2-999f-ea94988bdf30', apiKey: '6BAOq7yLMJt898WoSqVoWf8c0gKN4LB66UJQV0om' }, 'userId+apiKey');
}, 1500);
