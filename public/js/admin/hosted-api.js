(() => {
    const { url, publishableKey, ownerId } = window.RaineHostedConfig;
    const key = 'raine-editor:' + url;
    const DIR = { blogs: 'content/blogs', albums: 'content/albums', uploads: 'content/uploads' };
    const blobs = {};
    function session() {
        const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
        if (saved?.expires > Date.now()) return saved;
        sessionStorage.removeItem(key);
        return null;
    }
    function announce(authenticated) {
        document.dispatchEvent(new CustomEvent('raine-website:admin-session', { detail: { authenticated } }));
    }
    async function request(route, options = {}, token = session()?.token) {
        const headers = { apikey: publishableKey, ...options.headers };
        if (token) headers.Authorization = 'Bearer ' + token;
        if (options.body) headers['Content-Type'] = 'application/json';
        const response = await fetch(url + route, { ...options, headers, cache: 'no-store' });
        const result = await response.text();
        let data;
        try { data = JSON.parse(result); } catch { data = {}; }
        if (!response.ok) {
            if (response.status === 401 && token === session()?.token) {
                sessionStorage.removeItem(key);
                announce(false);
            }
            throw Object.assign(new Error(data.message || data.msg || data.error_description || 'Request failed (' + response.status + ')'), { status: response.status });
        }
        return data;
    }
    async function login({ username, password }) {
        const data = await request('/auth/v1/token?grant_type=password', {
            method: 'POST', body: JSON.stringify({ email: username, password })
        }, null);
        if (data.user?.id !== ownerId) throw Error('This account does not have editor access.');
        sessionStorage.setItem(key, JSON.stringify({ token: data.access_token, expires: Date.now() + data.expires_in * 1000 }));
        announce(true);
    }
    async function logout() {
        const token = session()?.token;
        sessionStorage.removeItem(key);
        announce(false);
        if (token) await request('/auth/v1/logout?scope=local', { method: 'POST' }, token).catch(() => {});
    }
    async function checkSession() { return Boolean(session()); }
    async function requireSession() {
        if (session()) return true;
        location.replace(RaineWebsite.url('/admin/'));
        return false;
    }
    function files(filters, options) {
        if (!session()) throw Object.assign(Error('Please sign in again.'), { status: 401 });
        return request('/rest/v1/editor_files?' + new URLSearchParams(filters), options);
    }
    function pathFilter(path) {
        return 'eq.' + path;
    }
    const repoEnabled = window.RaineHostedConfig.contentRepository === true;
    const repo = (action, path, extra = {}) => request('/functions/v1/content-editor', {
        method: 'POST', body: JSON.stringify({ action, path, ...extra })
    });
    const repoFile = path => repoEnabled && /^content\/(blogs|albums)\//.test(path);
    async function list(type) {
        if (repoEnabled && ['blogs', 'albums'].includes(type)) return repo('list', DIR[type]);
        const prefix = DIR[type] + '/';
        const rows = await files({ select: 'path,revision', path: 'like.' + prefix + '*', order: 'path.asc' });
        return rows.map(row => ({ path: row.path, name: row.path.slice(prefix.length), sha: row.revision }));
    }
    async function read(path) {
        if (repoFile(path)) {
            const file = await repo('read', path);
            if (/\/admin\/(album|blog)\//.test(location.pathname)) {
                const images = file.text.match(/\/uploads\/[a-zA-Z0-9_-]+\.(?:jpe?g|png|gif|webp|avif)\b/g) || [];
                for (const src of new Set(images)) {
                    if (!blobs[src]) blobs[src] = await repo('asset', 'content' + src);
                }
            }
            return file;
        }
        const rows = await files({ select: 'content,revision', path: pathFilter(path) });
        if (!rows.length) throw Object.assign(Error('File not found.'), { status: 404 });
        return { text: rows[0].content, sha: rows[0].revision };
    }
    async function exists(path) {
        if (repoFile(path)) return repo('exists', path);
        return (await files({ select: 'path', path: pathFilter(path) })).length > 0;
    }
    async function change(path, sha, method, body) {
        const filters = { select: 'revision' };
        if (method !== 'POST') Object.assign(filters, { path: pathFilter(path), revision: 'eq.' + sha });
        const rows = await files(filters, { method, headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
        if (!rows.length) throw Error('The file changed. Reload the editor before saving again.');
        return rows[0].revision;
    }
    const writeText = (path, content, sha) => repoFile(path) ? repo('write', path, { content, sha }) : sha
        ? change(path, sha, 'PATCH', { content })
        : change(path, null, 'POST', { path, content });
    const remove = (path, sha) => repoFile(path) ? repo('remove', path, { sha }) : change(path, sha, 'DELETE');
    function upload(file) {
        if (!/^image\/(jpeg|png|gif|webp|avif)$/.test(file.type)) throw Error('Choose a JPEG, PNG, GIF, WebP, or AVIF image.');
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async () => {
                if (!repoEnabled) return resolve(reader.result);
                try {
                    const bytes = crypto.getRandomValues(new Uint8Array(16));
                    bytes[6] = (bytes[6] & 15) | 64;
                    bytes[8] = (bytes[8] & 63) | 128;
                    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
                    const id = [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
                    const path = 'content/uploads/' + id + '.' + file.type.slice(6);
                    const src = await repo('upload', path, { content: reader.result.split(',')[1] });
                    blobs[src] = reader.result;
                    resolve(src);
                } catch (error) { reject(error); }
            };
            reader.onerror = () => reject(Error('Could not read this image.'));
            reader.readAsDataURL(file);
        });
    }
    const previewUrl = src => blobs[src] || (src?.startsWith('data:image/') ? src : RaineWebsite.url(src));
    async function listDevices(after) {
        if (!session()) throw Error('Please sign in again.');
        const query = new URLSearchParams({
            select: 'device_id,device_type,operating_system,browser,first_seen,last_seen',
            order: 'device_id.asc', limit: '51'
        });
        if (after) query.set('device_id', 'gt.' + after);
        return request('/rest/v1/visitor_devices?' + query);
    }
    window.LocalAdmin = window.RaineHostedAdmin = { listDevices, DIR, blobs, login, logout, session, checkSession, requireSession, list, read, exists, writeText, remove, upload, previewUrl };
})();
