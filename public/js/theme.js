// Apply the saved theme before the first paint. Custom palettes use CIELAB lightness and LCH hue and chroma.
(function () {
    const KEY = 'raine-website-prefs-v2', DEFAULT_SEED = '#6750A4';
    const PRESETS = [
        ['Purple', '#6750A4'], ['Indigo', '#4355B9'], ['Blue', '#0061A4'], ['Cyan', '#006782'], ['Teal', '#006A6A'], ['Green', '#006E1C'],
        ['Lime', '#5D6300'], ['Yellow', '#7B6D00'], ['Orange', '#A14300'], ['Red', '#BA1A1A'], ['Pink', '#B52555'], ['Magenta', '#A0399F']
    ];
    const DEFAULTS = {
        accent: DEFAULT_SEED,
        accentCustom: false,
        lastCustom: '',
        fontScale: 100,
        fontWeight: 'default',
        displaySize: 'default',
        pageWidth: 'default',
        matchDevice: false,
        highContrast: false,
        motionScheme: "expressive",
        motionSpeed: "slow",
        reduceMotion: false,
        reduceTransparency: false,
        boldText: false
    };
    const hex2rgb = h => {
        h = h.replace('#', '');
        const n = parseInt(h, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const lin = c => {
        c /= 255;
        return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    };
    const unlin = v => v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055;
    function rgb2lab(r, g, b) {
        r = lin(r);
        g = lin(g);
        b = lin(b);
        const x = (.4124564 * r + .3575761 * g + .1804375 * b) / .95047, y = .2126729 * r + .7151522 * g + .072175 * b, z = (.0193339 * r + .119192 * g + .9503041 * b) / 1.08883;
        const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
        return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
    }
    function lab2lin(L, a, b) {
        const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
        const fi = t => t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27);
        const X = fi(fx) * .95047, Y = fi(fy), Z = fi(fz) * 1.08883;
        return [3.2404542 * X - 1.5371385 * Y - .4985314 * Z, -.969266 * X + 1.8760108 * Y + .041556 * Z, .0556434 * X - .2040259 * Y + 1.0572252 * Z];
    }
    function toHex(L, C, H) {
        if (L <= 0)
            return '#000000';
        if (L >= 100)
            return '#FFFFFF';
        const hr = H * Math.PI / 180, at = c => lab2lin(L, c * Math.cos(hr), c * Math.sin(hr));
        const ok = v => v.every(x => x >= -.0005 && x <= 1.0005);
        let c = C;
        if (!ok(at(C))) {
            let lo = 0, hi = C;
            for (let i = 0; i < 24; i++) {
                const m = (lo + hi) / 2;
                ok(at(m)) ? lo = m : hi = m;
            }
            c = lo;
        }
        return '#' + at(c).map(v => Math.round(Math.min(1, Math.max(0, unlin(Math.min(1, Math.max(0, v))))) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
    }
    const validHex = s => /^#[0-9a-f]{6}$/i.test(s || '');
    function palettes(seed) {
        const [L, a, b] = rgb2lab(...hex2rgb(seed));
        let H = Math.atan2(b, a) * 180 / Math.PI;
        if (H < 0)
            H += 360;
        const k = Math.min(1, Math.hypot(a, b) / 8); // near-grey seeds give a muted scheme
        const P = (dh, c) => tn => toHex(tn, c * k, (H + dh + 360) % 360);
        return {
            p: P(0, 51.5),
            s: P(0, 14),
            t: P(52, 22),
            n: P(8, 6),
            nv: P(4, 6.5),
            e: tn => toHex(tn, 68, 36.4)
        };
    }
    function scheme(seed, dark) {
        const { p, s, t, n, nv, e } = palettes(seed);
        const T = dark
            ? {
                pr: p(80),
                onPr: p(20),
                prC: p(30),
                onPrC: p(90),
                se: s(80),
                onSe: s(20),
                seC: s(30),
                onSeC: s(90),
                te: t(80),
                onTe: t(20),
                teC: t(30),
                onTeC: t(90),
                er: e(80),
                onEr: e(20),
                erC: e(30),
                onErC: e(90),
                su: n(6),
                onSu: n(90),
                suV: nv(30),
                onSuV: nv(80),
                dim: n(6),
                bright: n(24),
                c0: n(4),
                c1: n(10),
                c2: n(12),
                c3: n(17),
                c4: n(22),
                ol: nv(60),
                olV: nv(30),
                inv: n(90),
                onInv: n(20),
                invPr: p(40)
            }
            : {
                pr: p(40),
                onPr: p(100),
                prC: p(90),
                onPrC: p(10),
                se: s(40),
                onSe: s(100),
                seC: s(90),
                onSeC: s(10),
                te: t(40),
                onTe: t(100),
                teC: t(90),
                onTeC: t(10),
                er: e(40),
                onEr: e(100),
                erC: e(90),
                onErC: e(10),
                su: n(98),
                onSu: n(10),
                suV: nv(90),
                onSuV: nv(30),
                dim: n(87),
                bright: n(98),
                c0: n(100),
                c1: n(96),
                c2: n(94),
                c3: n(92),
                c4: n(90),
                ol: nv(50),
                olV: nv(80),
                inv: n(20),
                onInv: n(95),
                invPr: p(80)
            };
        const m = {
            'primary': T.pr,
            'on-primary': T.onPr,
            'primary-container': T.prC,
            'on-primary-container': T.onPrC,
            'secondary': T.se,
            'on-secondary': T.onSe,
            'secondary-container': T.seC,
            'on-secondary-container': T.onSeC,
            'tertiary': T.te,
            'on-tertiary': T.onTe,
            'tertiary-container': T.teC,
            'on-tertiary-container': T.onTeC,
            'error': T.er,
            'on-error': T.onEr,
            'error-container': T.erC,
            'on-error-container': T.onErC,
            'surface': T.su,
            'on-surface': T.onSu,
            'surface-variant': T.suV,
            'on-surface-variant': T.onSuV,
            'surface-dim': T.dim,
            'surface-bright': T.bright,
            'surface-container-lowest': T.c0,
            'surface-container-low': T.c1,
            'surface-container': T.c2,
            'surface-container-high': T.c3,
            'surface-container-highest': T.c4,
            'outline': T.ol,
            'outline-variant': T.olV,
            'inverse-surface': T.inv,
            'inverse-on-surface': T.onInv,
            'inverse-primary': T.invPr,
            'surface-tint': T.pr,
            'shadow': '#000000',
            'scrim': '#000000'
        };
        const out = {};
        for (const k in m)
            out['--md-sys-color-' + k] = m[k];
        return out;
    }
    // Store only preferences the visitor changed. Other preferences can follow the device settings.
    const mq = q => {
        try {
            return matchMedia(q).matches;
        }
        catch {
            return false;
        }
    };
    const system = () => ({
        dark: mq('(prefers-color-scheme: dark)'),
        reduceMotion: mq('(prefers-reduced-motion: reduce)'),
        reduceTransparency: mq('(prefers-reduced-transparency: reduce)'),
        highContrast: mq('(prefers-contrast: more)') || mq('(forced-colors: active)')
    });
    const read = () => {
        try {
            return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
        }
        catch {
            return {};
        }
    };
    let saved = read(), prefs = {}, managed = [];
    const motionScales = { standard: 1, fast: .75, slow: 1.4 };
    function effective() {
        const sys = system(), p = { ...DEFAULTS, ...saved };
        if (p.motionSpeed === "default") p.motionSpeed = "standard";
        if (!Object.prototype.hasOwnProperty.call(motionScales, p.motionSpeed)) p.motionSpeed = DEFAULTS.motionSpeed;
        p.theme = saved.theme || (sys.dark ? 'dark' : 'light'); // can't tell? -> light
        p.themeIsAuto = !saved.theme;
        const deviceHasAccessibility = !!(sys.highContrast || sys.reduceMotion || sys.reduceTransparency);
        if (!Object.prototype.hasOwnProperty.call(saved, 'matchDevice'))
            p.matchDevice = deviceHasAccessibility;
        if (!deviceHasAccessibility)
            p.matchDevice = false;
        if (p.matchDevice) {
            p.highContrast = sys.highContrast;
            p.reduceMotion = sys.reduceMotion;
            p.reduceTransparency = sys.reduceTransparency;
        }
        if (p.boldText) p.fontWeight = "extra-bold";
        return p;
    }
    function apply() {
        prefs = effective();
        const root = document.documentElement, dark = prefs.theme === 'dark';
        root.dataset.motionScheme = prefs.motionScheme === 'standard' ? 'standard' : 'expressive';
        window.RaineWebsite.motionScale = motionScales[prefs.motionSpeed];
        root.style.setProperty('--motion-scale', window.RaineWebsite.motionScale);
        root.classList.toggle('dark', dark);
        root.classList.toggle('high-contrast', !!prefs.highContrast);
        root.classList.toggle('reduce-motion', !!prefs.reduceMotion);
        root.classList.toggle('reduce-transparency', !!prefs.reduceTransparency);
        root.classList.toggle('bold-text', !!prefs.boldText);
        const displayScales = { small: .82, default: .90, large: 1.00, largest: 1.10 };
        const displayScale = displayScales[prefs.displaySize] || displayScales.default;
        const fontScale = Math.max(.75, Math.min(1.5, (+prefs.fontScale || 100) / 100));
        root.style.fontSize = (16 * displayScale * fontScale).toFixed(3) + 'px';
        root.style.setProperty('--app-display-scale', String(displayScale));
        root.style.setProperty('--app-font-scale', prefs.fontScale + '%');
        const requestedWidth = prefs.pageWidth || 'default';
        const effectiveWidth = innerWidth < 1024 ? 'default' : requestedWidth;
        root.dataset.pageWidth = effectiveWidth;
        root.style.setProperty('--app-page-max', ({ default: '896px', wide: '1120px', wider: '1360px' }[effectiveWidth] || '896px'));
        // Font weight is relational: changing the base weight shifts body text, labels and
        // headings together instead of flattening everything to one weight. The accessibility
        // Extra bold option adds another step without touching Google Sans Flex ROND settings.
        const bases = { thin: 300, default: 400, bold: 600, 'extra-bold': 800 };
        const baseWeight = bases[prefs.fontWeight] || bases.default;
        const boost = prefs.boldText ? 160 : 0;
        const weight = offset => Math.min(1000, baseWeight + boost + offset);
        root.style.setProperty('--app-weight-body', weight(0));
        root.style.setProperty('--app-weight-medium', weight(100));
        root.style.setProperty('--app-weight-semibold', weight(200));
        root.style.setProperty('--app-weight-bold', weight(300));
        root.style.setProperty('--app-weight-extrabold', weight(420));
        root.style.setProperty('--app-weight-heading', weight(360));
        root.style.colorScheme = dark ? 'dark' : 'light';
        // The default purple palette is in app.css. Write overrides only for other accents.
        const isDefault = !validHex(prefs.accent) || prefs.accent.toUpperCase() === DEFAULT_SEED;
        const vars = isDefault ? {} : scheme(prefs.accent, dark);
        if (prefs.highContrast) {
            const c = dark ? '#FFFFFF' : '#000000';
            vars['--md-sys-color-on-surface'] = c;
            vars['--md-sys-color-on-surface-variant'] = c;
        }
        managed.forEach(n => {
            if (!(n in vars))
                root.style.removeProperty(n);
        });
        for (const n in vars)
            root.style.setProperty(n, vars[n]);
        managed = Object.keys(vars);
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta)
            meta.content = getComputedStyle(root).getPropertyValue('--md-sys-color-surface').trim() || meta.content;
    }
    function changed() {
        var root = document.documentElement;
        root.classList.add('theme-switching');
        apply();
        document.dispatchEvent(new CustomEvent('raine-website:prefs', { detail: prefs }));
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                root.classList.remove('theme-switching');
            });
        });
    }
    function set(patch) {
        saved = { ...saved, ...patch };
        try {
            localStorage.setItem(KEY, JSON.stringify(saved));
        }
        catch { }
        changed();
    }
    function reload() {
        saved = read();
        changed();
    } // pick up changes made on another page / tab
    window.RaineWebsiteTheme = {
        PRESETS,
        DEFAULT_SEED,
        DEFAULTS,
        validHex,
        scheme,
        apply,
        set,
        reload,
        system,
        get: () => ({ ...prefs })
    };
    apply();
    document.addEventListener('DOMContentLoaded', apply); // the theme-color <meta> exists by now
    // Refresh the theme when a cached page returns, another tab changes a preference, or the system theme changes.
    addEventListener('pageshow', reload);
    addEventListener('storage', e => {
        if (e.key === KEY)
            reload();
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden)
            reload();
    });
    addEventListener('resize', () => apply());
    ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)', '(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)', '(forced-colors: active)']
        .forEach(q => {
        try {
            const m = matchMedia(q);
            if (m.addEventListener)
                m.addEventListener('change', changed);
            else if (m.addListener)
                m.addListener(changed);
        }
        catch { }
    });
})();
