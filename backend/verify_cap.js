var h = require('http');
h.get('http://localhost:3001/api/captivate/overview', function(r) {
    var d = '';
    r.on('data', function(c) { d += c; });
    r.on('end', function() {
        var parsed = JSON.parse(d);
        console.log('Platform:', parsed.platform);
        console.log('Show:', parsed.show && parsed.show.title);
        console.log('Stats:', JSON.stringify(parsed.stats));
        console.log('Episodes count:', parsed.episodes && parsed.episodes.length);
        console.log('Error?', parsed.error || 'none');
    });
}).on('error', function(e) { console.log('ERR: ' + e.message); });
