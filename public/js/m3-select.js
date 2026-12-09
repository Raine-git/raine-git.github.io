(function () {
    var open = null;
    var scrim = document.createElement('div');
    scrim.className = 'm3-menu-backdrop';
    scrim.hidden = true;
    document.body.appendChild(scrim);
    scrim.addEventListener('click', close);
    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[c];
        });
    }
    function close() {
        if (!open)
            return;
        var x = open;
        open = null;
        x.button.setAttribute('aria-expanded', 'false');
        scrim.hidden = true;
        if (document.documentElement.classList.contains('reduce-motion')) {
            x.menu.hidden = true;
            return;
        }
        x.menu.classList.add('is-closing');
        x.closeTimer = setTimeout(function () {
            x.menu.hidden = true;
            x.menu.classList.remove('is-closing');
        }, RaineWebsiteUI.menuExitTime());
    }
    function position(x) {
        var r = x.button.getBoundingClientRect(), w = Math.min(Math.max(r.width, 180), innerWidth - 16), left = Math.min(Math.max(8, r.left), innerWidth - w - 8), h = x.menu.offsetHeight || 220, top = r.bottom + 6;
        if (top + h > innerHeight - 8)
            top = Math.max(8, r.top - h - 6);
        x.menu.style.width = w + 'px';
        x.menu.style.left = left + 'px';
        x.menu.style.top = top + 'px';
    }
    function options(x) {
        var current = x.select.value;
        x.menu.innerHTML = Array.prototype.map.call(x.select.options, function (o) {
            return '<button type="button" class="m3-popup-option" role="option" data-value="' + esc(o.value) + '" aria-selected="' + String(o.value === current) + '"><span>' + esc(o.textContent) + '</span>' + (o.value === current ? '<span class="material-symbols-rounded">check</span>' : '') + '</button>';
        }).join('');
    }
    function sync(x) {
        var o = x.select.options[x.select.selectedIndex];
        x.text.textContent = o ? o.textContent : '';
    }
    function init(select) {
        if (select.dataset.m3Enhanced)
            return;
        select.dataset.m3Enhanced = '1';
        select.tabIndex = -1;
        select.setAttribute('aria-hidden', 'true');
        var host = select.parentElement;
        if (!host)
            return;
        host.classList.add('m3-select-enhanced');
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'm3-select-trigger';
        b.setAttribute('aria-haspopup', 'listbox');
        b.setAttribute('aria-expanded', 'false');
        b.innerHTML = '<span data-m3-select-text></span><span class="material-symbols-rounded">arrow_drop_down</span>';
        host.appendChild(b);
        var menu = document.createElement('div');
        menu.className = 'm3-popup';
        menu.hidden = true;
        menu.setAttribute('role', 'listbox');
        document.body.appendChild(menu);
        var x = { select: select, button: b, menu: menu, text: b.querySelector('[data-m3-select-text]') };
        sync(x);
        b.addEventListener('click', function (e) {
            e.preventDefault();
            if (open && open !== x)
                close();
            clearTimeout(x.closeTimer);
            options(x);
            x.menu.classList.remove('is-closing');
            x.menu.hidden = false;
            x.button.setAttribute('aria-expanded', 'true');
            open = x;
            scrim.hidden = false;
            position(x);
        });
        menu.addEventListener('click', function (e) {
            var o = e.target.closest('[data-value]');
            if (!o)
                return;
            select.value = o.dataset.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            sync(x);
            close();
        });
        select.addEventListener('change', function () { sync(x); });
    }
    function scan(root) {
        (root || document).querySelectorAll('select.field').forEach(init);
    }
    addEventListener('DOMContentLoaded', function () {
        scan(document);
        new MutationObserver(function (ms) {
            ms.forEach(function (m) {
                Array.prototype.forEach.call(m.addedNodes, function (n) {
                    if (n.nodeType === 1) {
                        if (n.matches && n.matches('select.field'))
                            init(n);
                        scan(n);
                    }
                });
            });
        }).observe(document.body, { childList: true, subtree: true });
    });
    document.addEventListener('click', function (e) {
        if (open && !e.target.closest('.m3-select-enhanced') && !e.target.closest('.m3-popup'))
            close();
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape')
            close();
    });
    addEventListener('resize', function () {
        if (open)
            position(open);
    });
    addEventListener('scroll', function () {
        if (open)
            position(open);
    }, { passive: true });
})();
