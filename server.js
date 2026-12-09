const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { build, OUT, ROOT } = require('./build');
const MIME = {
    '.webmanifest': 'application/manifest+json',
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.ttf': 'font/ttf',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.avif': 'image/avif'
};
const USER = 'local', PASS = 'admin', sessions = new Set(); // the credentials you see here is used for the admin page for local host. //
process.env.SITE_BASE = '';
function rebuild() { build(); }
;
rebuild();
let timer;
for (const d of ['content', 'views', 'public'])
    try {
        fs.watch(path.join(ROOT, d), { recursive: true }, () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                try {
                    rebuild();
                }
                catch (e) {
                    console.error(e);
                }
            }, 300);
        });
    }
    catch { }
const json = (res, status, data, headers = {}) => {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...headers
    });
    res.end(JSON.stringify(data));
};
const token = req => /raine-website_session=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
const valid = req => sessions.has(token(req));
function filepath(rel) {
    if (!/^(blogs|albums)\/[a-z0-9]+(?:-[a-z0-9]+)*\.(md|json)$/.test(rel))
        return null;
    const file = path.resolve(ROOT, 'content', rel);
    return file.startsWith(path.join(ROOT, 'content') + path.sep) ? file : null;
}
function body(req, limit = 30 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
        let chunks = [], size = 0;
        req.on('data', c => {
            size += c.length;
            if (size > limit) {
                reject(Error('File too large'));
                req.destroy();
            }
            else
                chunks.push(c);
        });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
    });
}
http.createServer(async (req, res) => {
    let url;
    try {
        url = new URL(req.url, 'http://localhost');
    }
    catch {
        return json(res, 400, { error: 'Invalid URL' });
    }
    if (url.pathname === '/api/lan/address' && req.method === 'GET') {
        const remote = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
        const addresses = remote === '::1' || remote.startsWith('127.')
            ? Object.values(require('node:os').networkInterfaces()).flat().filter(item => item && !item.internal && item.family === 'IPv4').map(item => item.address)
            : [remote];
        return json(res, 200, { addresses });
    }
    if (url.pathname.startsWith('/api/lan/')) {
        try { return await require('./lib/lan-pairing')(req, res, url.pathname.slice(9), body, json); }
        catch { return json(res, 400, { error: 'Invalid pairing request.' }); }
    }
    if (url.pathname.startsWith('/api/local/'))
        try {
            const endpoint = url.pathname.slice('/api/local/'.length);
            if (endpoint === 'login' && req.method === 'POST') {
                const data = JSON.parse((await body(req)).toString());
                if (data.username !== USER || data.password !== PASS)
                    return json(res, 401, { error: 'Incorrect username or password' });
                const t = crypto.randomBytes(24).toString('hex');
                sessions.add(t);
                return json(res, 200, { ok: true }, { 'Set-Cookie': `raine-website_session=${t}; HttpOnly; SameSite=Strict; Path=/` });
            }
            if (endpoint === 'session' && req.method === 'GET')
                return json(res, 200, { authenticated: valid(req) });
            if (endpoint === 'logout' && req.method === 'POST') {
                sessions.delete(token(req));
                return json(res, 200, { ok: true }, { 'Set-Cookie': 'raine-website_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
            }
            if (!valid(req))
                return json(res, 401, { error: 'Please sign in' });
            if (endpoint === 'site') {
                const file = path.join(ROOT, 'content', 'site.json');
                if (req.method === 'GET') {
                    if (!fs.existsSync(file))
                        return json(res, 404, { error: 'Site settings not found' });
                    return json(res, 200, { site: JSON.parse(fs.readFileSync(file, 'utf8')) });
                }
                if (req.method === 'PUT') {
                    const data = JSON.parse((await body(req, 2 * 1024 * 1024)).toString());
                    if (!data || typeof data.site !== 'object' || Array.isArray(data.site))
                        return json(res, 400, { error: 'Invalid site settings' });
                    fs.writeFileSync(file, JSON.stringify(data.site, null, 2) + '\n');
                    rebuild();
                    return json(res, 200, { ok: true });
                }
            }
            if (endpoint === 'list' && req.method === 'GET') {
                const type = url.searchParams.get('type');
                if (!['blogs', 'albums'].includes(type))
                    return json(res, 400, { error: 'Invalid type' });
                const dir = path.join(ROOT, 'content', type), ext = type === 'blogs' ? '.md' : '.json';
                return json(res, 200, fs.readdirSync(dir).filter(n => n.endsWith(ext)).map(name => ({
                    name,
                    path: `content/${type}/${name}`,
                    sha: crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, name))).digest('hex')
                })));
            }
            if (endpoint === 'file') {
                const rel = url.searchParams.get('path')?.replace(/^content\//, '');
                const file = filepath(rel || '');
                if (!file)
                    return json(res, 400, { error: 'Invalid path' });
                if (req.method === 'GET') {
                    if (!fs.existsSync(file))
                        return json(res, 404, { error: 'Not found' });
                    const text = fs.readFileSync(file, 'utf8');
                    return json(res, 200, { text, sha: crypto.createHash('sha256').update(text).digest('hex') });
                }
                if (req.method === 'PUT') {
                    const data = JSON.parse((await body(req)).toString());
                    if (typeof data.text !== 'string')
                        return json(res, 400, { error: 'Invalid content' });
                    if (data.sha && fs.existsSync(file)) {
                        const old = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
                        if (old !== data.sha)
                            return json(res, 409, { error: 'File changed on disk. Reload first.' });
                    }
                    fs.mkdirSync(path.dirname(file), { recursive: true });
                    fs.writeFileSync(file, data.text);
                    rebuild();
                    return json(res, 200, { sha: crypto.createHash('sha256').update(data.text).digest('hex') });
                }
                if (req.method === 'DELETE') {
                    const data = JSON.parse((await body(req)).toString());
                    if (fs.existsSync(file)) {
                        if (data.sha && crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== data.sha)
                            return json(res, 409, { error: 'File changed on disk' });
                        fs.unlinkSync(file);
                        rebuild();
                    }
                    return json(res, 200, { ok: true });
                }
            }
            if (endpoint === 'upload' && req.method === 'POST') {
                const ext = path.extname(url.searchParams.get('name') || '').toLowerCase();
                if (!['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif'].includes(ext))
                    return json(res, 400, { error: 'Unsupported image format' });
                const data = await body(req, 25 * 1024 * 1024);
                const filename = Date.now().toString(36) + '-' + crypto.randomBytes(6).toString('hex') + ext;
                const dir = path.join(ROOT, 'content', 'uploads');
                fs.mkdirSync(dir, { recursive: true });
                fs.writeFileSync(path.join(dir, filename), data);
                rebuild();
                return json(res, 200, { url: '/uploads/' + filename });
            }
            return json(res, 404, { error: 'Unknown endpoint' });
        }
        catch (e) {
            console.error(e);
            return json(res, 500, { error: e.message });
        }
    let p;
    try {
        p = decodeURIComponent(url.pathname);
    }
    catch {
        return res.writeHead(400).end();
    }
    let file = path.resolve(OUT, '.' + p);
    if (file !== OUT && !file.startsWith(OUT + path.sep)) {
        res.writeHead(403);
        return res.end();
    }
    try {
        if (fs.statSync(file).isDirectory())
            file = path.join(file, 'index.html');
    }
    catch { }
    let status = 200;
    if (!fs.existsSync(file)) {
        file = path.join(OUT, '404.html');
        status = 404;
    }
    fs.readFile(file, (err, data) => {
        if (err) {
            res.writeHead(404);
            return res.end('Not found');
        }
        res.writeHead(status, {
            'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
            'Cache-Control': /\.(?:ttf|woff2)$/.test(file) ? 'public, max-age=86400' : 'no-cache'
        });
        res.end(data);
    });
}).listen(process.env.PORT || 3000, () => console.log(`Local CMS at http://localhost:${process.env.PORT || 3000}`));
