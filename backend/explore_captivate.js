const axios = require('axios');

const BASE_URL = 'https://api.captivate.fm';
const userId = '367c31d0-861e-42e2-999f-ea94988bdf30';
const apiKey = '6BAOq7yLMJt898WoSqVoWf8c0gKN4LB66UJQV0om';

async function explore() {
    try {
        console.log("1. Authenticating...");
        const authRes = await axios.post(`${BASE_URL}/authenticate/token`, {
            username: userId,
            token: apiKey
        });
        const jwt = authRes.data?.user?.token;
        console.log("JWT acquired:", !!jwt);

        const api = axios.create({
            baseURL: BASE_URL,
            headers: { Authorization: `Bearer ${jwt}` }
        });

        console.log("\n2. Testing /users/{id}/shows");
        try {
            const showsRes = await api.get(`/users/${userId}/shows`);
            console.log("Shows response structure:", Object.keys(showsRes.data));
            const shows = showsRes.data.shows || [];
            console.log(`Found ${shows.length} shows.`);

            if (shows.length > 0) {
                const showId = shows[0].id;
                console.log(`\n3. Testing stats for show ${showId}`);

                try {
                    const statsRes = await api.get(`/shows/${showId}/stats`);
                    console.log("Show stats structure:", JSON.stringify(statsRes.data, null, 2).substring(0, 500) + "...");
                } catch (e) {
                    console.log("Failed to get show stats:", e.response?.status, e.response?.data);
                }

                try {
                    console.log(`\n4. Testing episodes for show ${showId}`);
                    const epRes = await api.get(`/shows/${showId}/episodes`);
                    console.log(`Found ${(epRes.data.episodes || []).length} episodes.`);
                    if (epRes.data.episodes && epRes.data.episodes.length > 0) {
                        const epId = epRes.data.episodes[0].id;
                        console.log("Sample Episode Data:", JSON.stringify(epRes.data.episodes[0], null, 2).substring(0, 500));

                        console.log(`\n5. Testing /shows/${showId}/analytics`);
                        try {
                            const a1 = await api.get(`/shows/${showId}/analytics`);
                            console.log("Analytics found:", Object.keys(a1.data));
                        } catch (e) { console.log("404"); }

                        console.log(`\n6. Testing /analytics/shows/${showId}`);
                        try {
                            const a2 = await api.get(`/analytics/shows/${showId}`);
                            console.log("Analytics found:", Object.keys(a2.data));
                        } catch (e) { console.log("404"); }

                        console.log(`\n7. Testing /users/${userId}/shows/${showId}/stats`);
                        try {
                            const a3 = await api.get(`/users/${userId}/shows/${showId}/stats`);
                            console.log("Analytics found:", Object.keys(a3.data));
                        } catch (e) { console.log("404"); }
                    }
                } catch (e) {
                    console.log("Failed to get episodes:", e.response?.status, e.response?.data);
                }
            }

        } catch (e) {
            console.log("Failed to get shows:", e.response?.status, e.response?.data);
        }

    } catch (e) {
        console.error("Fatal error:", e.message);
    }
}

explore();
