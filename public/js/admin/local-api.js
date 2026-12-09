// Send editor changes to the local server so they can be saved to disk.
window.LocalAdmin = window.RaineHostedAdmin || (() => {
    const DIR = { blogs: 'content/blogs', albums: 'content/albums', uploads: 'content/uploads' }, blobs = {};
    async function api(url, options = {}) {
        const r = await fetch('/api/local/' + url, { credentials: 'same-origin', ...options });
        let data;
        try {
            data = await r.json();
        }
        catch {
            data = {};
        }
        if (!r.ok) {
            const e = new Error(data.error || `Request failed (${r.status})`);
            e.status = r.status;
            throw e;
        }
        return data;
    }
    const json = (method, data) => ({
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    async function login({ username, password }) {
        await api('login', json('POST', { username, password }));
        sessionActive = true;
        document.dispatchEvent(new CustomEvent('raine-website:admin-session', { detail: { authenticated: true } }));
    }
    let sessionActive = false;
    async function checkSession() {
        const r = await api('session');
        sessionActive = r.authenticated;
        document.dispatchEvent(new CustomEvent('raine-website:admin-session', { detail: { authenticated: sessionActive } }));
        return sessionActive;
    }
    async function logout() {
        await api('logout', { method: 'POST' });
        sessionActive = false;
        document.dispatchEvent(new CustomEvent('raine-website:admin-session', { detail: { authenticated: false } }));
    }
    const session = () => sessionActive ? { repo: 'Local files', branch: 'local' } : null;
    async function requireSession() {
        if (!await checkSession()) {
            location.replace(RaineWebsite.url('/admin/'));
            return false;
        }
        return true;
    }
    const fileUrl = p => 'file?path=' + encodeURIComponent(p);
    const list = type => api('list?type=' + encodeURIComponent(type));
    const read = p => api(fileUrl(p));
    async function exists(p) {
        try {
            await read(p);
            return true;
        }
        catch (e) {
            if (e.status === 404)
                return false;
            throw e;
        }
    }
    async function writeText(p, text, sha) {
        const r = await api(fileUrl(p), json('PUT', { text, sha }));
        return r.sha;
    }
    const remove = (p, sha) => api(fileUrl(p), json('DELETE', { sha }));
    async function upload(file) {
        const r = await api('upload?name=' + encodeURIComponent(file.name), {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: file
        });
        return r.url;
    }
    async function readSite() {
        const r = await api('site');
        return r.site || {};
    }
    async function writeSite(site) {
        return api('site', json('PUT', { site }));
    }
    const previewUrl = src => blobs[src] || RaineWebsite.url(src);
    return {
        DIR,
        blobs,
        login,
        logout,
        session,
        checkSession,
        requireSession,
        list,
        read,
        exists,
        writeText,
        remove,
        upload,
        readSite,
        writeSite,
        previewUrl
    };
})();
