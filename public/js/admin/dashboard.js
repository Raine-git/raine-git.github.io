(function () {
    const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
    if (window.RaineHostedAdmin) {
        const user = $('login-user');
        user.type = 'email';
        user.previousElementSibling.textContent = 'Email';
    }
    let deviceRequest = 0;
    let lastDevice = '';
    async function loadDevices(append = false) {
        if (!LocalAdmin.listDevices || !$('device-register')) return;
        const generation = ++deviceRequest;
        $('device-register').hidden = false;
        $('device-more').hidden = true;
        $('device-status').textContent = 'Loading devices…';
        if (!append) {
            lastDevice = '';
            $('device-rows').replaceChildren();
        }
        try {
            const rows = await LocalAdmin.listDevices(lastDevice);
            if (generation !== deviceRequest || !LocalAdmin.session()) return;
            for (const dev of rows.slice(0, 50)) {
                const row = document.createElement('div');
                row.className = 'm3-item';
                const info = document.createElement('div');
                const id = document.createElement('strong');
                id.className = 'm3-title';
                id.textContent = RaineWebsiteDevice.format(dev.device_id);
                const details = document.createElement('span');
                details.className = 'm3-sub';
                details.textContent = [dev.device_type, dev.operating_system, dev.browser].join(' · ');
                const times = document.createElement('span');
                times.className = 'm3-sub';
                times.textContent = 'First seen ' + new Date(dev.first_seen).toLocaleString() +
                    ' · Last seen ' + new Date(dev.last_seen).toLocaleString();
                info.append(id, details, times);
                row.append(info);
                $('device-rows').append(row);
                lastDevice = dev.device_id;
            }
            $('device-more').hidden = rows.length <= 50;
            $('device-status').textContent = lastDevice ? '' : 'No device visits recorded yet.';
        } catch (error) {
            if (generation !== deviceRequest) return;
            $('device-status').textContent = 'Could not load devices. ' + error.message;
            $('device-more').hidden = !append;
        }
    }
    $('device-refresh')?.addEventListener('click', () => loadDevices());
    $('device-more')?.addEventListener('click', () => loadDevices(true));
    function clearDevices() {
        deviceRequest++;
        lastDevice = '';
        $('device-rows')?.replaceChildren();
        if ($('device-register')) $('device-register').hidden = true;
    }
    document.addEventListener('raine-website:admin-session', event => {
        if (!event.detail?.authenticated) clearDevices();
    });
    function showLogin() {
        clearDevices();
        $('dash-view').classList.add('hidden');
        $('login-view').classList.remove('hidden');
    }
    $('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('login-error');
        err.textContent = 'Checking…';
        try {
            await LocalAdmin.login({ username: $('login-user').value.trim(), password: $('login-pass').value });
            $('login-pass').value = '';
            err.textContent = '';
            showDash();
        }
        catch (ex) {
            err.textContent = ex.message;
        }
    });
    $('logout-btn').addEventListener('click', () => {
        LocalAdmin.logout();
        showLogin();
        RaineWebsite.toast('Signed out');
    });
    const row = (href, title, sub, extra, del) => `<div class="m3-item !py-3.5">
    <a href="${esc(href)}" class="flex-1 min-w-0"><span class="m3-title truncate">${esc(title)}${extra}</span><span class="m3-sub">${esc(sub)}</span></a>
    <a href="${esc(href)}" class="bar-btn" title="Edit" aria-label="Edit"><span class="material-symbols-rounded">edit</span></a>
    <button type="button" class="bar-btn !text-md-error" data-del='${esc(JSON.stringify(del))}' title="Delete" aria-label="Delete"><span class="material-symbols-rounded">delete</span></button></div>`;
    const draft = ' <span class="ml-1 text-[10px] px-2 py-0.5 rounded-md bg-md-tertiary-container text-md-on-tertiary-container font-semibold align-middle">DRAFT</span>';
    const emptyRow = t => `<div class="m3-item justify-center text-sm text-md-on-surface-variant">${t}</div>`;
    async function showDash() {
        loadDevices();
        $('login-view').classList.add('hidden');
        $('dash-view').classList.remove('hidden');
        $('dash-sub').textContent = window.RaineHostedConfig?.contentRepository ? 'Article and album edits publish after the content workflow finishes.' : window.RaineHostedAdmin ? 'Profile edits publish from GitHub. Published articles and albums are visible on refresh.' : 'Site management';
        $('blog-rows').innerHTML = $('album-rows').innerHTML = emptyRow('Loading…');
        try {
            const [blogs, albums] = await Promise.all([LocalAdmin.list('blogs'), LocalAdmin.list('albums')]);
            const bl = await Promise.all(blogs.filter(f => f.name.endsWith('.md')).map(async (f) => {
                const r = await LocalAdmin.read(f.path);
                return { ...RaineWebsiteContent.parseBlog(f.name.slice(0, -3), r.text), sha: f.sha, path: f.path };
            }));
            const al = await Promise.all(albums.filter(f => f.name.endsWith('.json')).map(async (f) => {
                const r = await LocalAdmin.read(f.path);
                try {
                    return {
                        ...RaineWebsiteContent.normAlbum(f.name.slice(0, -5), JSON.parse(r.text)),
                        sha: f.sha,
                        path: f.path
                    };
                }
                catch {
                    return null;
                }
            }));
            bl.sort((a, b) => b.date.localeCompare(a.date));
            const als = al.filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));
            $('blog-rows').innerHTML = bl.map(b => row(RaineWebsite.url('/admin/blog/') + '?slug=' + b.slug, b.title, `${b.date} · ${b.category || 'Uncategorised'}`, b.draft ? draft : '', {
                path: b.path,
                sha: b.sha,
                name: b.title
            })).join('') || emptyRow('No posts yet.');
            $('album-rows').innerHTML = als.map(a => row(RaineWebsite.url('/admin/album/') + '?slug=' + a.slug, a.title, `${a.photos.length} photo${a.photos.length === 1 ? '' : 's'} · ${a.date}`, a.draft ? draft : '', {
                path: a.path,
                sha: a.sha,
                name: a.title
            })).join('') || emptyRow('No albums yet.');
            RaineWebsite.roundGroups();
        }
        catch (ex) {
            $('blog-rows').innerHTML = $('album-rows').innerHTML = emptyRow('Could not load dashboard content. Refresh to retry.');
            RaineWebsite.toast(ex.message);
            if (ex.status === 401) {
                LocalAdmin.logout();
                showLogin();
            }
        }
    }
    document.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-del]');
        if (!b)
            return;
        const d = JSON.parse(b.dataset.del);
        if (!(await RaineWebsiteUI.confirm('Delete this item?', 'Delete “' + d.name + '”? This removes it from the editor.', {
            confirmText: 'Delete',
            destructive: true
        })))
            return;
        try {
            await LocalAdmin.remove(d.path, d.sha, `Delete ${d.path}`);
            b.closest('.m3-item').remove();
            RaineWebsite.roundGroups();
            RaineWebsite.toast('Deleted.');
        }
        catch (ex) {
            RaineWebsite.toast(ex.message);
        }
    });
    // Wait for raine-website-content.js, which loads after this script on the admin pages.
    window.addEventListener('DOMContentLoaded', () => {
        LocalAdmin.checkSession().then(ok => ok ? showDash() : showLogin()).catch(() => showLogin());
    });
})();
