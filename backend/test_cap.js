var h = require('http');
h.get('http://localhost:3001/api/captivate/overview', function(r) {
    var d = '';
    r.on('data', function(c) { d += c; });
    r.on('end', function() { console.log(d.substring(0, 800)); });
}).on('error', function(e) { console.log('ERR: ' + e.message); });
