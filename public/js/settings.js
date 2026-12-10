// Each settings page loads this script with a different set of controls.
(function () {
    const G = window.RaineWebsiteTheme, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
    const esc = s => String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
    const same = (a, b) => String(a).toUpperCase() === String(b).toUpperCase();
    function roundGroups() {
        $$('.m3-group').forEach(g => {
            const vis = [...g.children].filter(c => !c.classList.contains('hidden'));
            [...g.children].forEach(c => c.removeAttribute('data-pos'));
            if (vis.length === 1)
                vis[0].dataset.pos = 'only';
            else if (vis.length) {
                vis[0].dataset.pos = 'first';
                vis[vis.length - 1].dataset.pos = 'last';
            }
        });
    }
    const search = $('#settings-search-input'), idxEl = $('#settings-index');
    if (search && idxEl) {
        const index = JSON.parse(idxEl.textContent), cats = $('#settings-categories'), res = $('#settings-results'), none = $('#settings-empty');
        const run = () => {
            const tokens = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
            cats.classList.toggle('hidden', tokens.length > 0);
            res.classList.toggle('hidden', !tokens.length);
            if (!tokens.length) {
                none.classList.add('hidden');
                roundGroups();
                return;
            }
            const hits = index.filter(s => {
                const h = `${s.title} ${s.desc} ${s.group} ${s.kw}`.toLowerCase();
                return tokens.every(t => h.includes(t));
            });
            res.innerHTML = hits.map(s => `<a href="${esc(RaineWebsite.url(s.href))}" class="m3-item">
        <span class="m3-icon bg-md-secondary-container text-md-on-secondary-container"><span class="material-symbols-rounded">${esc(s.icon)}</span></span>
        <span class="flex-1 min-w-0"><span class="m3-title">${esc(s.title)}</span><span class="m3-sub">${esc(s.group)} · ${esc(s.desc)}</span></span></a>`).join('');
            none.classList.toggle('hidden', hits.length > 0);
            roundGroups();
        };
        search.addEventListener('input', run);
    }
    const box = $('#accent-swatches');
    if (box)
        box.innerHTML = G.PRESETS.map(([name, hex]) => `<button type="button" class="accent-swatch" data-accent="${hex}" style="background:${hex}" title="${name}" aria-label="${name}" aria-pressed="false"><span class="material-symbols-rounded">check</span></button>`).join('') +
            `<button type="button" class="accent-swatch custom-swatch" data-accent-custom title="Custom colour" aria-label="Custom colour" aria-pressed="false"><span class="material-symbols-rounded">colorize</span></button>`;
    function sync() {
        const p = G.get(), onPreset = G.PRESETS.some(([, h]) => same(h, p.accent)), custom = p.accentCustom || !onPreset;
        $$('[data-lock-pref]').forEach(card => {
            const locked = Boolean(p[card.dataset.lockPref]);
            card.querySelectorAll('button').forEach(button => { button.disabled = locked; });
            if (locked) {
                const name = card.dataset.lockPref === 'boldText' ? 'Extra Bold font' : 'Reduce motion';
                const message = name + ' is on in Accessibility settings, turn that off to adjust this setting';
                card.dataset.tooltip = message;
                card.tabIndex = 0;
                card.setAttribute('role', 'group');
                card.setAttribute('aria-label', card.querySelector('.m3-title').textContent.trim());
                card.setAttribute('aria-description', message);
                card.setAttribute('aria-disabled', 'true');
            } else {
                delete card.dataset.tooltip;
                for (const attr of ['tabindex', 'role', 'aria-label', 'aria-description', 'aria-disabled'])
                    card.removeAttribute(attr);
            }
        });
        $$('[data-motion-pref]').forEach(button => {
            const selected = p[button.dataset.motionPref] === button.value;
            button.classList.toggle('is-selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
        $$('[data-theme-mode]').forEach(b => {
            const on = b.dataset.themeMode === p.theme;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
        $$('[data-font-scale]').forEach(b => {
            const on = +b.dataset.fontScale === +p.fontScale;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
        $$('[data-font-weight]').forEach(b => {
            const on = b.dataset.fontWeight === (p.fontWeight || 'default');
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
        $$('[data-display-size]').forEach(b => {
            const on = b.dataset.displaySize === (p.displaySize || 'default');
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
        const widthRestricted = innerWidth < 1024;
        $$('button[data-page-width]').forEach(b => {
            const value = b.dataset.pageWidth;
            const on = (widthRestricted ? 'default' : (p.pageWidth || 'default')) === value;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
            b.disabled = widthRestricted && value !== 'default';
        });
        const widthHint = $('#page-width-hint');
        if (widthHint)
            widthHint.classList.toggle('hidden', !widthRestricted);
        $$('.accent-swatch[data-accent]').forEach(b => {
            const on = !custom && same(b.dataset.accent, p.accent);
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
        const cs = $('[data-accent-custom]');
        if (cs) {
            cs.classList.toggle('is-selected', custom);
            cs.setAttribute('aria-pressed', String(custom));
            cs.style.background = custom ? p.accent : '';
        }
        const panel = $('#custom-panel');
        if (panel)
            panel.classList.toggle('hidden', !custom);
        const picker = $('#accent-picker'), hex = $('#accent-hex');
        if (picker && !same(picker.value, p.accent))
            picker.value = p.accent.toLowerCase();
        if (hex && document.activeElement !== hex)
            hex.value = p.accent.toUpperCase();
        const dark = $('#dark-switch');
        if (dark)
            dark.checked = p.theme === 'dark';
        const hint = $('#dark-hint');
        if (hint)
            hint.textContent = p.themeIsAuto ? `Following your device (${p.theme})` : 'Set manually';
        const sys = G.system();
        $$('[data-pref]').forEach(i => { i.checked = !!p[i.dataset.pref]; });
        const syncDevice = $('[data-pref="matchDevice"]');
        if (syncDevice) {
            const available = !!(sys.highContrast || sys.reduceMotion || sys.reduceTransparency);
            syncDevice.disabled = !available;
            syncDevice.closest('label').style.opacity = available ? '' : '.6';
        }
        $$('[data-pref="highContrast"],[data-pref="reduceMotion"],[data-pref="reduceTransparency"]').forEach(i => {
            i.disabled = !!p.matchDevice;
            i.closest('label').style.opacity = p.matchDevice ? '.7' : '';
        });
        const rep = $('#device-report');
        if (rep) {
            const on = [sys.highContrast && 'high contrast', sys.reduceMotion && 'reduced motion', sys.reduceTransparency && 'reduced transparency'].filter(Boolean);
            rep.textContent = (p.matchDevice ? 'Synced with your device. ' : 'Not synced. ') + (on.length ? 'It reports: ' + on.join(', ') + '.' : 'Your device reports no special accessibility settings.');
        }
        roundGroups();
    }
    document.addEventListener('click', e => {
        const t = e.target.closest('[data-motion-pref],[data-theme-mode],[data-font-scale],[data-font-weight],[data-display-size],button[data-page-width],[data-accent],[data-accent-custom]');
        if (!t)
            return;
        const p = G.get();
        if (t.dataset.motionPref)
            G.set({ [t.dataset.motionPref]: t.value });
        else if (t.dataset.themeMode)
            G.set({ theme: t.dataset.themeMode });
        else if (t.dataset.fontScale)
            G.set({ fontScale: +t.dataset.fontScale });
        else if (t.dataset.fontWeight)
            G.set({ fontWeight: t.dataset.fontWeight });
        else if (t.dataset.displaySize)
            G.set({ displaySize: t.dataset.displaySize });
        else if (t.dataset.pageWidth && !t.disabled)
            G.set({ pageWidth: t.dataset.pageWidth });
        else if (t.hasAttribute('data-accent-custom')) {
            const c = p.lastCustom || (G.PRESETS.some(([, h]) => same(h, p.accent)) ? '#8E4585' : p.accent);
            G.set({ accentCustom: true, accent: c.toUpperCase(), lastCustom: c.toUpperCase() });
        }
        else
            G.set({ accent: t.dataset.accent, accentCustom: false });
    });
    document.addEventListener('change', e => {
        if (e.target.id === 'dark-switch')
            return G.set({ theme: e.target.checked ? 'dark' : 'light' });
        const i = e.target.closest('[data-pref]');
        if (i)
            G.set({ [i.dataset.pref]: i.checked });
    });
    $$('[data-pref]').forEach(i => i.addEventListener('click', e => { e.stopPropagation(); }));
    const picker = $('#accent-picker'), hex = $('#accent-hex');
    if (picker)
        picker.addEventListener('input', () => G.set({
            accent: picker.value.toUpperCase(), accentCustom: true, lastCustom: picker.value.toUpperCase()
        }));
    if (hex) {
        hex.addEventListener('input', () => {
            let v = hex.value.trim();
            if (v && v[0] !== '#')
                v = '#' + v;
            if (G.validHex(v))
                G.set({ accent: v.toUpperCase(), accentCustom: true, lastCustom: v.toUpperCase() });
        });
        hex.addEventListener('blur', sync);
    }
    document.addEventListener('raine-website:prefs', sync);
    addEventListener('resize', sync);
    sync();
})();
