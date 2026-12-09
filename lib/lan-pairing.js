const { randomInt, randomUUID } = require('node:crypto');
const rooms = new Map();
const attempts = new Map();
const lifetime = 5 * 60 * 1000;

module.exports = async function pairing(req, res, action, body, json) {
    const reply = (status, data) => json(res, status, data);
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
        return reply(405, { error: 'Use a JSON POST request.' });
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
        return reply(403, { error: 'Open the utility on this server.' });
    const now = Date.now();
    for (const [key, room] of rooms) if (room.expires <= now) rooms.delete(key);
    for (const [key, attempt] of attempts) if (attempt.until <= now) attempts.delete(key);
    const data = JSON.parse(await body(req, 64 * 1024));
    if (action === 'create') {
        if (rooms.size >= 100) return reply(429, { error: 'Pairing is busy. Try again later.' });
        if (typeof data.sdp !== 'string') return reply(400, { error: 'Missing offer.' });
        let code;
        do { code = randomInt(100000, 1000000).toString(); } while (rooms.has(code));
        const host = randomUUID();
        rooms.set(code, { offer: data.sdp, host, expires: now + lifetime });
        return reply(200, { code, token: host });
    }
    const room = rooms.get(data.code);
    if (action === 'join') {
        const ip = req.socket.remoteAddress;
        const limit = attempts.get(ip) || { count: 0, until: now + 60000 };
        attempts.set(ip, limit);
        if (++limit.count > 15) return reply(429, { error: 'Too many attempts. Wait a minute.' });
        if (!room || room.guest) return reply(404, { error: 'Code expired or already used.' });
        room.guest = randomUUID();
        return reply(200, { sdp: room.offer, token: room.guest });
    }
    if (!room || !data.token) return reply(404, { error: 'Pairing expired.' });
    if (action === 'answer' && data.token === room.guest && typeof data.sdp === 'string' && !room.answer) {
        room.answer = data.sdp;
        return reply(200, {});
    }
    if (action === 'poll' && data.token === room.host) return reply(200, { sdp: room.answer || null });
    return reply(403, { error: 'Invalid pairing request.' });
};
