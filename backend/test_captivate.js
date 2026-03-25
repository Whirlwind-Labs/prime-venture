const https = require('https');

const data = JSON.stringify({
    username: '367c31d0-861e-42e2-999f-ea94988bdf30',
    token: '6BAOq7yLMJt898WoSqVoWf8c0gKN4LB66UJQV0om'
});

const opts = {
    hostname: 'api.captivate.fm',
    path: '/authenticate/token',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
    }
};

const req = https.request(opts, r => {
    let b = '';
    r.on('data', d => b += d);
    r.on('end', () => {
        console.log('STATUS:', r.statusCode);
        console.log('BODY:', b.substring(0, 1000));

        // If we got a token, test shows endpoint
        try {
            const parsed = JSON.parse(b);
            if (parsed.user && parsed.user.token) {
                const jwt = parsed.user.token;
                console.log('\nGot JWT, testing /shows...');

                // Let's test with the user ID in the path or query 
                // Using the user ID we just authenticated with
                const userId = '367c31d0-861e-42e2-999f-ea94988bdf30';

                const showsReq = https.request({
                    hostname: 'api.captivate.fm',
                    path: `/users/${userId}/shows`,
                    method: 'GET',
                    headers: { 'Authorization': 'Bearer ' + jwt }
                }, r2 => {
                    let b2 = '';
                    r2.on('data', d => b2 += d);
                    r2.on('end', () => console.log('SHOWS (using /users/ID/shows):', r2.statusCode, b2.substring(0, 1000)));
                });
                showsReq.on('error', e => console.error(e));
                showsReq.end();

                const showsReq2 = https.request({
                    hostname: 'api.captivate.fm',
                    path: `/shows`,
                    method: 'GET',
                    headers: { 'Authorization': 'Bearer ' + jwt }
                }, r3 => {
                    let b3 = '';
                    r3.on('data', d => b3 += d);
                    r3.on('end', () => console.log('SHOWS (using /shows):', r3.statusCode, b3.substring(0, 1000)));
                });
                showsReq2.on('error', e => console.error(e));
                showsReq2.end();
            }
        } catch (e) { }
    });
});

req.on('error', e => console.error('ERROR:', e));
req.write(data);
req.end();
