const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const bucket = 'published-content';
const base = process.env.SUPABASE_URL + '/storage/v1/object';
const token = process.env.SUPABASE_SERVICE_ROLE_KEY;
const articles = {};
const albums = [];
const assets = new Map();
const mime = { jpg:'jpeg', jpeg:'jpeg', png:'png', gif:'gif', webp:'webp', avif:'avif' };

async function upload(key, data, type) {
    const response = await fetch(base + '/' + bucket + '/' + key, { method:'POST', headers:{
        apikey:token, Authorization:'Bearer ' + token, 'Content-Type':type, 'x-upsert':'true', 'Cache-Control':'0'
    }, body:data });
    if (!response.ok) throw Error('Upload failed for ' + key + ' (' + response.status + ')');
}
async function media(text) {
    const matches = text.matchAll(/data:image\/(jpeg|png|gif|webp|avif);base64,([a-z0-9+/=]+)|(?<![\w/:.-])\/uploads\/([\w.-]+\.(jpe?g|png|gif|webp|avif))\b/gi);
    let output = '', end = 0;
    for (const m of matches) {
        const bytes = m[1] ? Buffer.from(m[2], 'base64') : await fs.readFile(path.join('content/uploads', m[3]));
        const type = mime[(m[1] || m[4]).toLowerCase()];
        const key = 'media/' + crypto.createHash('sha256').update(bytes).digest('hex') + '.' + type;
        if (!assets.has(key)) { await upload(key, bytes, 'image/' + type); assets.set(key,true); }
        output += text.slice(end,m.index) + base + '/public/' + bucket + '/' + key;
        end = m.index + m[0].length;
    }
    return output + text.slice(end);
}
async function pruneMedia() {
    const headers = { apikey:token, Authorization:'Bearer ' + token, 'Content-Type':'application/json' };
    const obsolete = [];
    for (let offset = 0;;) {
        const res = await fetch(base + '/list/' + bucket, { method:'POST', headers,
            body:JSON.stringify({ prefix:'media', offset, limit:100, sortBy:{ column:'name', order:'asc' } }) });
        if (!res.ok) throw Error('Could not check for withdrawn media.');
        const files = await res.json();
        for (const { name } of files) {
            const key = 'media/' + name;
            if (/^[a-f0-9]{64}\.(jpe?g|png|gif|avif|webp)$/.test(name) && !assets.has(key)) obsolete.push(key);
        }
        offset += files.length;
        if (files.length < 100) break;
    }
    while (obsolete.length) {
        const res = await fetch(base + '/' + bucket, { method:'DELETE', headers, body:JSON.stringify({ prefixes:obsolete.splice(0,100) }) });
        if (!res.ok) throw Error('Could not remove withdrawn media.');
    }
}
async function publish() {
    for (const dir of ['blogs','albums']) {
        const root = 'content/' + dir;
        for (const name of await fs.readdir(root)) {
            const match = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.(md|json)$/.exec(name);
            if (!match) continue;
            const file = root + '/' + name;
            const raw = await fs.readFile(file,'utf8');
            if (dir === 'blogs' && match[2] === 'md') {
                const front = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(raw.replace(/\r\n/g,'\n'));
                const flags = front?.[1].split('\n').filter(line => /^\s*draft\s*:/.test(line));
                if (flags?.length === 1 && /^draft:\s*false\s*$/.test(flags[0])) articles[file] = await media(raw);
            } else if (dir === 'albums' && match[2] === 'json' && JSON.parse(raw).draft === false) {
                albums.push({ ...JSON.parse(await media(raw)), slug:match[1] });
            }
        }
    }
    albums.sort((a,b) => String(b.date).localeCompare(String(a.date)) || a.slug.localeCompare(b.slug));
    await upload('catalog.json',JSON.stringify({ articles, albums }), 'application/json');
    await pruneMedia();
}
publish().catch(err => { console.error(err.message); process.exitCode = 1; });
