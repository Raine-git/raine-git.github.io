(function () {
    var overlay = document.getElementById('search-overlay');
    if (!overlay)
        return;
    var surface = overlay.querySelector('[data-search-surface]'), input = document.getElementById('search-input'), list = document.getElementById('search-results'), hint = document.getElementById('search-hint'), clear = document.getElementById('search-clear');
    var index = null, active = -1, lastFocus = null, closing = false;
    var mac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');
    document.querySelectorAll('[data-search-shortcut]').forEach(function (k) {
        k.textContent = mac ? '⌘ K' : 'Ctrl K';
    });
    document.querySelectorAll('[data-top-search]').forEach(function (b) {
        b.title = 'Search (' + (mac ? '⌘ + K' : 'Ctrl + K') + ')';
    });
    var esc = function (s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[c];
        });
    };
    var norm = function (s) { return String(s || '').toLowerCase(); };
    var isOpen = function () {
        return !overlay.classList.contains('hidden');
    };
    function mobile() {
        return matchMedia('(max-width: 700px)').matches;
    }
    async function load() {
        if (index && !window.loadPublicArticles)
            return index;
        try {
            var r = await fetch(RaineWebsite.url('/search-index.json'));
            const pages = await r.json();
            index = pages;
            if (window.loadPublicArticles) {
                const [posts, albums, profile] = await Promise.all([
                    loadPublicArticles().catch(() => []),
                    LiveContent.albums().catch(() => []),
                    LiveContent.profile().catch(() => null)
                ]);
                for (const page of pages) {
                    if (page.u === '/blogs/') page.s = posts.length + ' articles';
                    if (page.u === '/albums/') page.s = albums.length + ' albums';
                    if (page.u === '/about/' && profile) {
                        page.s = profile.about?.subtitle || '';
                        page.x = [profile.about?.name, profile.about?.bio, profile.contact?.email].filter(Boolean).join(' ');
                    }
                }
                const categories = [...new Set(posts.map(post => post.category).filter(Boolean))];
                index = pages.concat(albums.map(album => ({
                    k: 'Album', t: album.title || album.slug, s: album.description || '', x: album.captions || '',
                    u: '/album/?slug=' + encodeURIComponent(album.slug), i: 'photo_library'
                })), categories.map(category => ({
                    k: 'Category', t: category, s: 'Articles', u: '/blogs/?category=' + encodeURIComponent(category.toLowerCase()), i: 'label'
                })), posts.map(post => ({
                    k: 'Blog', t: post.title, s: post.excerpt, x: [post.category, post.tags, post.body].join(' '),
                    u: '/blog/?slug=' + post.slug, i: 'article'
                })));
            }
        }
        catch (e) {
            if (!index) index = [];
        }
        return index;
    }
    function open(trigger) {
        if (isOpen())
            return;
        lastFocus = document.activeElement;
        var fromBottom = !!(trigger && trigger.closest && trigger.closest('[data-bottom-search]'));
        overlay.classList.toggle('search-from-bottom', fromBottom);
        lastFocus = document.activeElement;
        overlay.classList.remove('hidden', 'search-closing');
        overlay.classList.add('search-open');
        document.documentElement.classList.toggle('search-view-lock', mobile());
        requestAnimationFrame(function () { input.focus(); });
        load().then(run);
    }
    function finishClose() {
        closing = false;
        overlay.classList.remove('search-open', 'search-closing', 'search-from-bottom');
        overlay.classList.add('hidden');
        document.documentElement.classList.remove('search-view-lock');
        if (lastFocus && lastFocus.focus)
            lastFocus.focus();
    }
    function close() {
        if (!isOpen() || closing)
            return;
        if (document.documentElement.classList.contains('reduce-motion'))
            return finishClose();
        closing = true;
        overlay.classList.add('search-closing');
        var done = false, finish = function () {
            if (done)
                return;
            done = true;
            surface.removeEventListener('animationend', finish);
            finishClose();
        };
        surface.addEventListener('animationend', finish);
        setTimeout(finish, 230);
    }
    function score(e, tokens) {
        var t = norm(e.t), s = norm(e.s), x = norm(e.x), total = 0;
        for (var i = 0; i < tokens.length; i++) {
            var w = tokens[i];
            if (t.indexOf(w) === 0)
                total += 10;
            else if (t.indexOf(w) >= 0)
                total += 7;
            else if (s.indexOf(w) >= 0)
                total += 4;
            else if (x.indexOf(w) >= 0)
                total += 2;
            else
                return 0;
        }
        return total;
    }
    function snippet(e, tokens) {
        var x = e.x || '', lc = norm(x);
        for (var i = 0; i < tokens.length; i++) {
            var w = tokens[i], at = lc.indexOf(w);
            if (at > -1 && norm((e.t || '') + ' ' + (e.s || '')).indexOf(w) < 0)
                return '…' + x.slice(Math.max(0, at - 40), at + 80).trim() + '…';
        }
        return e.s || '';
    }
    function run() {
        var q = norm(input.value).trim();
        clear.classList.toggle('hidden', !q);
        active = -1;
        if (!q || !index) {
            list.innerHTML = '';
            hint.textContent = 'Type to search posts, categories, albums, pages and settings.';
            hint.classList.remove('hidden');
            return;
        }
        var tokens = q.split(/\s+/), hits = index.map(function (e) { return { e: e, s: score(e, tokens) }; }).filter(function (h) { return h.s; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 30);
        hint.classList.toggle('hidden', hits.length > 0);
        hint.textContent = hits.length ? '' : 'No results for “' + input.value.trim() + '”.';
        list.innerHTML = hits.map(function (h) {
            var e = h.e;
            return '<a href="' + esc(RaineWebsite.url(e.u)) + '" class="m3-search-result" role="option"><span class="m3-search-result-icon material-symbols-rounded">' + esc(e.i) + '</span><span class="m3-search-result-copy"><span class="m3-search-result-title">' + esc(e.t) + '</span><span class="m3-search-result-sub">' + esc(snippet(e, tokens)) + '</span></span><span class="m3-search-result-kind">' + esc(e.k) + '</span></a>';
        }).join('');
    }
    function move(d) {
        var items = [].slice.call(list.children);
        if (!items.length)
            return;
        active = (active + d + items.length) % items.length;
        items.forEach(function (el, i) {
            el.classList.toggle('is-target', i === active);
        });
        items[active].scrollIntoView({ block: 'nearest' });
    }
    document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-open-search]');
        if (trigger) {
            e.preventDefault();
            open(trigger);
        }
    });
    document.getElementById('search-close').addEventListener('click', close);
    clear.addEventListener('click', function () {
        input.value = '';
        run();
        input.focus();
    });
    input.addEventListener('input', run);
    list.addEventListener('click', close);
    document.addEventListener('pointerdown', function (e) {
        if (!isOpen() || mobile())
            return;
        if (e.target.closest('[data-open-search]') || surface.contains(e.target))
            return;
        close();
    });
    document.addEventListener('keydown', function (e) {
        var a = document.activeElement, typing = /^(INPUT|TEXTAREA|SELECT)$/.test((a || {}).tagName) || (a || {}).isContentEditable;
        if (!isOpen() && (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
            e.preventDefault();
            open(null);
            return;
        }
        if (!isOpen())
            return;
        if (e.key === 'Escape')
            close();
        else if (e.key === 'ArrowDown') {
            e.preventDefault();
            move(1);
        }
        else if (e.key === 'ArrowUp') {
            e.preventDefault();
            move(-1);
        }
        else if (e.key === 'Enter') {
            var el = list.children[active >= 0 ? active : 0];
            if (el)
                location.href = el.href;
        }
    });
    addEventListener('resize', function () {
        if (isOpen())
            document.documentElement.classList.toggle('search-view-lock', mobile());
    });
    addEventListener('pageshow', function (e) {
        if (e.persisted && isOpen())
            finishClose();
    });
})();
