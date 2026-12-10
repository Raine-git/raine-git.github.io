// Keep the device ID in both a cookie and local storage so either copy can restore the other.
(function () {
    const ID_RE = /^[0-9A-Z]{12}$/, LS = 'raine-website-device-id', ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const getCookie = n => {
        const m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)'));
        return m ? decodeURIComponent(m[1]) : '';
    };
    const putCookie = id => {
        document.cookie = `gdid=${id}; Path=/; Max-Age=${60 * 60 * 24 * 730}; SameSite=Lax`;
    };
    function newId() {
        let out = '';
        while (out.length < 12) {
            const a = new Uint8Array(24);
            crypto.getRandomValues(a);
            for (const b of a) {
                if (b < 252 && out.length < 12)
                    out += ALPHABET[b % 36];
            }
        } // unbiased
        return out;
    }
    function getId() {
        let ls = '';
        try {
            ls = localStorage.getItem(LS) || '';
        }
        catch { }
        const ck = getCookie('gdid');
        const id = ID_RE.test(ls) ? ls : ID_RE.test(ck) ? ck : newId();
        try {
            localStorage.setItem(LS, id);
        }
        catch { }
        if (ck !== id)
            putCookie(id);
        return id;
    }
    const format = id => id.replace(/(.{4})(?=.)/g, '$1-');
    function reset() {
        const id = newId();
        try {
            localStorage.setItem(LS, id);
        }
        catch { }
        putCookie(id);
        return id;
    }
    const MODELS = {
        'SM-N960': 'Samsung Galaxy Note9',
        'SM-N975': 'Samsung Galaxy Note10+',
        'SM-G991': 'Samsung Galaxy S21',
        'SM-G996': 'Samsung Galaxy S21+',
        'SM-G998': 'Samsung Galaxy S21 Ultra',
        'SM-S901': 'Samsung Galaxy S22',
        'SM-S906': 'Samsung Galaxy S22+',
        'SM-S908': 'Samsung Galaxy S22 Ultra',
        'SM-S911': 'Samsung Galaxy S23',
        'SM-S916': 'Samsung Galaxy S23+',
        'SM-S918': 'Samsung Galaxy S23 Ultra',
        'SM-S921': 'Samsung Galaxy S24',
        'SM-S926': 'Samsung Galaxy S24+',
        'SM-S928': 'Samsung Galaxy S24 Ultra',
        'SM-S931': 'Samsung Galaxy S25',
        'SM-S936': 'Samsung Galaxy S25+',
        'SM-S938': 'Samsung Galaxy S25 Ultra',
        'SM-A536': 'Samsung Galaxy A53 5G',
        'SM-A546': 'Samsung Galaxy A54 5G',
        'SM-A556': 'Samsung Galaxy A55 5G',
        'SM-F731': 'Samsung Galaxy Z Flip5',
        'SM-F741': 'Samsung Galaxy Z Flip6',
        'SM-F946': 'Samsung Galaxy Z Fold5',
        'SM-F956': 'Samsung Galaxy Z Fold6'
    };
    const IPHONE_BY_SCREEN = {
        // iPhone 5 series
        '320x568@2': 'iPhone 5 / 5c / 5s / SE (1st gen)',

        // iPhone 6–8 series
        '375x667@2': 'iPhone 6 / 6s / 7 / 8 / SE (2nd–3rd gen)',
        '414x736@3': 'iPhone 6 Plus / 6s Plus / 7 Plus / 8 Plus',

        // iPhone X series
        '375x812@3': 'iPhone X / XS / 11 Pro',
        '414x896@2': 'iPhone XR / 11',
        '414x896@3': 'iPhone XS Max / 11 Pro Max',

        // iPhone 12–13 series
        '360x780@3': 'iPhone 12 mini / 13 mini',
        '390x844@3': 'iPhone 12 / 12 Pro / 13 / 13 Pro / 14',
        '428x926@3': 'iPhone 12 Pro Max / 13 Pro Max / 14 Plus',

        // iPhone 14–18 series
        '393x852@3': 'iPhone 14 Pro / 15 / 15 Pro / 16',
        '430x932@3': 'iPhone 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus',
        '402x874@3': 'iPhone 16 Pro',
        '440x956@3': 'iPhone 16 Pro Max',
        '402x874@3': 'iPhone 16 Pro / 17 / 18 Pro',
        '402x868@3': 'iPhone 17 Pro',
        '440x956@3': 'iPhone 16 Pro Max / 17 Pro Max / 18 Pro Max',
        '420x912@3': 'iPhone Air'
    };
    function detectOS(ua, uad, hi, touch) {
        const plat = hi.platform || (uad && uad.platform) || '', pv = hi.platformVersion || '', major = parseInt(pv, 10);
        if (/Android/i.test(ua) || plat === 'Android') {
            const m = ua.match(/Android ([\d.]+)/);
            return { name: 'Android', version: pv && major > 0 ? pv.replace(/(\.0)+$/, '') : (m ? m[1] : '') };
        }
        if (/iPhone|iPod/.test(ua)) {
            const m = ua.match(/OS (\d+[_\d]*)/);
            return { name: 'iOS', version: m ? m[1].replace(/_/g, '.') : '' };
        }
        if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) {
            const m = ua.match(/OS (\d+[_\d]*)/) || ua.match(/Version\/([\d.]+)/);
            return { name: 'iPadOS', version: m ? m[1].replace(/_/g, '.') : '' };
        }
        if (/Windows/i.test(plat) || /Windows NT/.test(ua)) {
            if (pv)
                return { name: major >= 13 ? 'Windows 11' : 'Windows 10', version: pv };
            const nt = (ua.match(/Windows NT ([\d.]+)/) || [])[1];
            return {
                name: {
                    '10.0': 'Windows 10 / 11',
                    '6.3': 'Windows 8.1',
                    '6.2': 'Windows 8',
                    '6.1': 'Windows 7'
                }[nt] || 'Windows',
                version: nt ? 'NT ' + nt : ''
            };
        }
        if (/Mac/i.test(plat) || /Mac OS X/.test(ua)) {
            const m = ua.match(/Mac OS X ([\d_.]+)/);
            return { name: 'macOS', version: pv || (m ? m[1].replace(/_/g, '.') : '') };
        }
        if (/CrOS/.test(ua) || plat === 'Chrome OS')
            return { name: 'ChromeOS', version: '' };
        if (/Linux|X11/.test(ua) || /Linux/i.test(plat))
            return { name: 'Linux', version: '' };
        return { name: plat || navigator.platform || 'Unknown OS', version: '' };
    }
    async function detectBrowser(ua, uad, hi) {
        let name = '', version = '';
        const brands = (hi.fullVersionList || (uad && uad.brands) || []).filter(b => !/not.?a.?brand/i.test(b.brand));
        if (brands.length) {
            const pick = brands.find(b => !/^Chromium$/i.test(b.brand)) || brands[0];
            name = pick.brand.replace(/^Google /, '');
            version = pick.version;
        }
        try {
            if (navigator.brave && await navigator.brave.isBrave())
                name = 'Brave';
        }
        catch { }
        if (!name) {
            const t = [[/Edg(?:e|A|iOS)?\/([\d.]+)/, 'Edge'], [/OPR\/([\d.]+)/, 'Opera'], [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'], [/Firefox\/([\d.]+)/, 'Firefox'], [/FxiOS\/([\d.]+)/, 'Firefox'],
                [/CriOS\/([\d.]+)/, 'Chrome'], [/Chrome\/([\d.]+)/, 'Chrome'], [/Version\/([\d.]+).*Safari/, 'Safari']];
            for (const [re, n] of t) {
                const m = ua.match(re);
                if (m) {
                    name = n;
                    version = m[1];
                    break;
                }
            }
        }
        const engine = /Firefox|FxiOS/.test(ua) ? 'Gecko' : /iPhone|iPad|iPod/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) ? 'WebKit' : /Chrome|Chromium|Edg|OPR/.test(ua) ? 'Blink' : '';
        return { name: name || 'Unknown browser', version, engine };
    }
    function gpuName() {
        try {
            const gl = document.createElement('canvas').getContext('webgl') || document.createElement('canvas').getContext('experimental-webgl');
            if (!gl)
                return '';
            const e = gl.getExtension('WEBGL_debug_renderer_info');
            return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
        }
        catch {
            return '';
        }
    }
    function deviceName(ua, hi, os, scr) {
        const lookup = id => MODELS[(id.match(/^SM-[A-Z]\d{3}/) || [''])[0]];
        if (os.name === 'Android') {
            const m = (hi.model || (ua.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/) || [])[1] || '').trim();
            if (m && m !== 'K') {
                const known = lookup(m);
                if (known)
                    return { name: `${known} (${m})` };
                if (/^Pixel/i.test(m))
                    return { name: 'Google ' + m };
                return { name: `Android device (${m})` };
            }
            return { name: 'Android device', note: 'Device model unknown (hidden by browser)' };
        }
        if (os.name === 'iOS') {
            const g = IPHONE_BY_SCREEN[`${Math.min(scr.w, scr.h)}x${Math.max(scr.w, scr.h)}@${scr.dpr}`];
            return { name: g ? `${g}` : 'iPhone', note: 'Based on screen size/resolution' };
        }
        if (os.name === 'iPadOS')
            return { name: 'iPad', note: 'Device model unknown (hidden by browser)' };
        if (os.name === 'macOS')
            return { name: hi.architecture === 'arm' ? 'Mac (Apple silicon)' : 'Mac' };
        if (/^Windows/.test(os.name))
            return { name: 'Windows PC' };
        if (os.name === 'ChromeOS')
            return { name: 'Chromebook' };
        if (os.name === 'Linux')
            return { name: 'Linux PC' };
        return { name: hi.model || 'Unknown' };
    }
    async function collect() {
        const nav = navigator, ua = nav.userAgent || '', uad = nav.userAgentData;
        let hi = {};
        if (uad && uad.getHighEntropyValues) {
            try {
                hi = await uad.getHighEntropyValues(['architecture', 'bitness', 'model', 'platformVersion', 'fullVersionList', 'wow64', 'formFactors']);
            }
            catch { }
        }
        const touch = nav.maxTouchPoints || 0, scr = {
            w: screen.width,
            h: screen.height,
            dpr: Math.round((devicePixelRatio || 1) * 100) / 100
        };
        const os = detectOS(ua, uad, hi, touch), browser = await detectBrowser(ua, uad, hi), dev = deviceName(ua, hi, os, scr);
        const formFactor = (hi.formFactors || []).join(', ') || (uad && uad.mobile ? 'Mobile' : (/iPad|Tablet/.test(ua) ? 'Tablet' : touch > 0 && !/Windows|Linux|Mac/.test(os.name) ? 'Mobile' : 'Desktop / laptop'));
        let battery = '';
        try {
            if (nav.getBattery) {
                const b = await nav.getBattery();
                battery = `${Math.round(b.level * 100)}%${b.charging ? ' (charging)' : ''}`;
            }
        }
        catch { }
        const c = nav.connection || {};
        return {
            device: dev,
            os,
            browser,
            ua,
            formFactor,
            touch,
            battery,
            scr,
            arch: [hi.architecture, hi.bitness ? hi.bitness + '-bit' : ''].filter(Boolean).join(' · '),
            cores: nav.hardwareConcurrency || 0,
            memory: nav.deviceMemory || 0,
            gpu: gpuName(),
            viewport: `${innerWidth} × ${innerHeight}`,
            depth: screen.colorDepth,
            orientation: (screen.orientation && screen.orientation.type) || '',
            hdr: matchMedia('(dynamic-range: high)').matches,
            wideGamut: matchMedia('(color-gamut: p3)').matches,
            language: nav.languages && nav.languages.length ? nav.languages.join(', ') : nav.language || '',
            timezone: (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '',
            prefersDark: matchMedia('(prefers-color-scheme: dark)').matches,
            prefersReducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
            prefersContrast: matchMedia('(prefers-contrast: more)').matches,
            pointer: matchMedia('(pointer: coarse)').matches ? 'Touch (coarse)' : 'Mouse / trackpad (fine)',
            online: nav.onLine,
            connection: c.effectiveType ? `${c.effectiveType}${c.downlink ? ' · ' + c.downlink + ' Mbps' : ''}${c.rtt ? ' · ' + c.rtt + ' ms RTT' : ''}${c.saveData ? ' · data saver' : ''}` : '',
            cookies: nav.cookieEnabled
        };
    }
    window.RaineWebsiteDevice = { getId, format, reset, collect };
    async function recordVisit() {
        const config = window.RaineHostedConfig;
        if (!config || !window.RaineWebsite.hasDeviceNotice?.()) return;
        const ua = navigator.userAgent || '';
        const hints = navigator.userAgentData;
        const os = detectOS(ua, hints, {}, navigator.maxTouchPoints || 0);
        const browser = await detectBrowser(ua, hints, {});
        let type = 'Unknown';
        if (os.name === 'iPadOS' || /Tablet/i.test(ua) || (os.name === 'Android' && !/Mobile/i.test(ua))) type = 'Tablet';
        else if (os.name === 'iOS' || os.name === 'Android' || hints?.mobile) type = 'Phone';
        else if (/Windows|macOS|Linux|ChromeOS/.test(os.name)) type = 'Computer';
        await fetch(config.url + '/rest/v1/rpc/record_device_visit', {
            method: 'POST', headers: { apikey: config.publishableKey, 'Content-Type': 'application/json' },
            cache: 'no-store', credentials: 'omit',
            body: JSON.stringify({ p_device_id: getId(), p_device_type: type,
                p_operating_system: os.name.slice(0, 48), p_browser: browser.name.slice(0, 48) })
        });
    }
    const logVisit = () => recordVisit().catch(() => {});
    document.addEventListener('raine-website:notice-accepted', logVisit);
    logVisit();
    getId(); // make sure this browser has an ID from its very first visit
})();
