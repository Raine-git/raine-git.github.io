(function () {
    const $ = id => document.getElementById(id), canvas = $('qr-canvas'), status = $('qr-status');
    if (!canvas)
        return;
    let type = 'url', placeholderSets = [], lastPlaceholder = -1, selectedExport = 'png';
    let selectedPaper = 'a4';
    const preset = { horizontal: .5, vertical: .5 };
    let custom = null, draft, drag;
    const dialog = $('qr-position-dialog'), sheet = $('qr-position-paper'), code = $('qr-position-code');
    function place(element, position) {
        const x = position.horizontal * 100, y = position.vertical * 100;
        element.style.left = x + '%';
        element.style.top = y + '%';
        element.style.transform = `translate(-${x}%, -${y}%)`;
    }
    function updatePosition() {
        place(canvas, selectedExport === 'pdf' ? custom || preset : presetCenter);
        document.querySelectorAll('.qr-alignment').forEach(group => { group.disabled = Boolean(custom); });
        $('qr-custom-position').setAttribute('aria-pressed', String(Boolean(custom)));
        for (const id of ['qr-edit-position', 'qr-clear-position', 'qr-position-status'])
            $(id).hidden = !custom;
    }
    const presetCenter = { horizontal: .5, vertical: .5 };
    document.querySelectorAll('[data-align]').forEach(button => button.addEventListener('click', () => {
        preset[button.dataset.align] = Number(button.value);
        for (const peer of button.parentElement.children) {
            peer.setAttribute('aria-pressed', String(peer === button));
            peer.classList.toggle('is-selected', peer === button);
        }
        updatePosition();
    }));
    let dialogAnimation;
    let closing = false;
    function animatePosition(opening) {
        const style = getComputedStyle(dialog);
        const current = { opacity: style.opacity, transform: style.transform };
        dialogAnimation?.cancel();
        if (document.documentElement.classList.contains('reduce-motion') ||
            matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
        const small = { opacity: 0, transform: 'translateY(10px) scale(.96)' };
        const full = { opacity: 1, transform: 'none' };
        dialogAnimation = dialog.animate(opening ? [small, full] : [current, small], {
            duration: (opening ? 260 : 190) * window.RaineWebsite.motionScale,
            easing: style.getPropertyValue('--motion-spatial').trim(),
            fill: 'both'
        });
        return dialogAnimation;
    }
    async function closePosition(save) {
        if (closing) return;
        closing = true;
        const position = { ...draft };
        const animation = animatePosition(false);
        if (animation) await animation.finished.catch(() => {});
        if (save) {
            custom = position;
            updatePosition();
        }
        dialog.close();
        dialogAnimation?.cancel();
        closing = false;
    }
    function openPosition() {
        const { width, height, fraction } = dimensions();
        draft = { ...(custom || preset) };
        sheet.style.aspectRatio = width + ' / ' + height;
        sheet.style.width = `min(100%, ${54 * width / height}dvh)`;
        code.width = canvas.width;
        code.height = canvas.height;
        code.getContext('2d').drawImage(canvas, 0, 0);
        code.style.width = fraction * 100 + '%';
        place(code, draft);
        dialog.showModal();
        animatePosition(true);
        code.focus();
    }
    $('qr-custom-position').addEventListener('click', () => {
        if (!custom) return openPosition();
        custom = null;
        updatePosition();
    });
    $('qr-clear-position').addEventListener('click', () => {
        custom = null;
        updatePosition();
        $('qr-custom-position').focus();
    });
    $('qr-edit-position').addEventListener('click', openPosition);
    $('qr-position-cancel').addEventListener('click', () => closePosition(false));
    $('qr-position-ok').addEventListener('click', () => closePosition(true));
    dialog.addEventListener('cancel', event => {
        event.preventDefault();
        closePosition(false);
    });
    const clamp = value => Math.max(0, Math.min(1, value));
    code.addEventListener('pointerdown', event => {
        if (event.button !== 0 || drag) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, ...draft };
        code.setPointerCapture(event.pointerId);
    });
    code.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        const paper = sheet.getBoundingClientRect(), qr = code.getBoundingClientRect();
        if (paper.width > qr.width) draft.horizontal = clamp(drag.horizontal + (event.clientX - drag.x) / (paper.width - qr.width));
        if (paper.height > qr.height) draft.vertical = clamp(drag.vertical + (event.clientY - drag.y) / (paper.height - qr.height));
        place(code, draft);
    });
    code.addEventListener('lostpointercapture', () => { drag = null; });
    code.addEventListener('keydown', event => {
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (!step) return;
        event.preventDefault();
        draft.horizontal = clamp(draft.horizontal + step[0] * .01);
        draft.vertical = clamp(draft.vertical + step[1] * .01);
        place(code, draft);
    });
    const paperMillimetres = {
        a4: [210, 297], a5: [148, 210], letter: [215.9, 279.4], legal: [215.9, 355.6]
    };
    function dimensions() {
        const [width, height] = paperMillimetres[selectedPaper];
        const fraction = Number($('qr-size').value) / 100;
        return { width, height, fraction, ...(custom || preset), pixels: selectedExport === 'png' ? Number($('qr-pixels').value) : Math.round(width * fraction * 300 / 25.4) };
    }
    const contentTitles = { url: 'Website or text', wifi: 'Wi-Fi network', vcard: 'vCard contact' };
    const wifiEsc = s => String(s || '').replace(/([\\;,:])/g, '\\$1');
    const vcardEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,').trim();
    const phoneValue = s => {
        const raw = String(s || '').trim();
        const plus = raw.startsWith('+');
        const digits = raw.replace(/\D/g, '');
        return digits ? (plus ? '+' : '') + digits : '';
    };
    function fallbackPlaceholders() {
        return [
            { first: 'John', last: 'Smith', email: 'john@example.com' },
            { first: 'Anne', last: 'Serdafone', email: 'anne.serdafone@example.com' },
            { first: 'Taylor', last: 'Swift', email: 'taylorswift13@example.com' },
            { first: 'Raine', last: 'T.', email: 'thegoodnoodle1989@gmail.com' },
        ];
    }
    async function loadPlaceholders() {
        try {
            const url = (window.RaineWebsite && RaineWebsite.url) ? RaineWebsite.url('/data/qr-vcard-placeholders.json') : '/data/qr-vcard-placeholders.json';
            const r = await fetch(url, { cache: 'no-cache' });
            if (!r.ok)
                throw new Error('placeholder data');
            const data = await r.json();
            placeholderSets = Array.isArray(data) ? data.filter(x => x && x.first && x.last && x.email) : [];
        }
        catch {
            placeholderSets = [];
        }
        if (!placeholderSets.length)
            placeholderSets = fallbackPlaceholders();
        rotateVCardPlaceholders();
    }
    function rotateVCardPlaceholders() {
        if (!placeholderSets.length)
            return;
        let i = Math.floor(Math.random() * placeholderSets.length);
        if (placeholderSets.length > 1 && i === lastPlaceholder)
            i = (i + 1 + Math.floor(Math.random() * (placeholderSets.length - 1))) % placeholderSets.length;
        lastPlaceholder = i;
        const p = placeholderSets[i];
        $('qr-v-first').placeholder = p.first;
        $('qr-v-last').placeholder = p.last;
        $('qr-v-email').placeholder = p.email;
    }
    function syncColorValue(id) {
        const input = $(id), label = document.querySelector(`[data-color-hex="${id}"]`);
        if (input && label && document.activeElement !== label)
            label.value = input.value.toUpperCase();
    }
    const changedColors = new Set(), cssColor = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    function applyThemeColors() {
        [['qr-fg', '--md-sys-color-on-surface'], ['qr-bg', '--md-sys-color-surface-container-lowest']].forEach(([id, token]) => {
            const input = $(id), color = cssColor(token);
            if (input && !changedColors.has(id) && /^#[a-f0-9]{6}$/i.test(color)) {
                input.value = color;
                syncColorValue(id);
            }
        });
        render();
    }
    ['qr-fg', 'qr-bg'].forEach(id => {
        const input = $(id), hex = document.querySelector('[data-color-hex="' + id + '"]');
        if (input) {
            input.addEventListener('input', () => {
                changedColors.add(id);
                syncColorValue(id);
            });
            syncColorValue(id);
        }
        if (hex)
            hex.addEventListener('input', () => {
                const value = hex.value.trim();
                hex.classList.toggle('is-invalid', value.length > 0 && !/^#[a-f0-9]{6}$/i.test(value));
                if (!/^#[a-f0-9]{6}$/i.test(value))
                    return;
                input.value = value.toLowerCase();
                input.dispatchEvent(new Event('input', { bubbles: true }));
            });
        if (hex)
            hex.addEventListener('blur', () => {
                hex.classList.remove('is-invalid');
                hex.value = input.value.toUpperCase();
            });
    });
    document.addEventListener('raine-website:prefs', applyThemeColors);
    applyThemeColors();
    document.querySelectorAll('[data-qr-type]').forEach(b => b.addEventListener('click', () => {
        type = b.dataset.qrType;
        document.querySelectorAll('[data-qr-type]').forEach(x => x.classList.toggle('is-selected', x === b));
        document.querySelectorAll('[data-qr-panel]').forEach(x => x.classList.toggle('hidden', x.dataset.qrPanel !== type));
        const title = $('qr-content-title');
        if (title)
            title.textContent = contentTitles[type] || 'QR content';
        rotateVCardPlaceholders();
        render();
    }));
    document.addEventListener('click', function (e) {
        const paper = e.target.closest('[data-qr-paper]');
        if (paper) {
            selectedPaper = paper.dataset.qrPaper;
            document.querySelectorAll('[data-qr-paper]').forEach(button => {
                button.classList.toggle('is-selected', button === paper);
                button.setAttribute('aria-pressed', String(button === paper));
            });
            render();
            return;
        }
        const level = e.target.closest('[data-qr-level]');
        if (level) {
            document.querySelectorAll('[data-qr-level]').forEach(b => {
                const on = b === level;
                b.classList.toggle('is-selected', on);
                b.setAttribute('aria-pressed', String(on));
            });
            $('qr-level').value = level.dataset.qrLevel;
            render();
            return;
        }
        const selector = selectedExport === 'png' ? '[data-qr-pixels]' : '[data-qr-size]';
        const size = e.target.closest(selector);
        if (size) {
            document.querySelectorAll(selector).forEach(b => {
                const on = b === size;
                b.classList.toggle('is-selected', on);
                b.setAttribute('aria-pressed', String(on));
            });
            if (selectedExport === 'png') $('qr-pixels').value = size.dataset.qrPixels;
            else $('qr-size').value = size.dataset.qrSize;
            render();
        }
    });
    function payload() {
        if (type === 'url')
            return $('qr-url').value.trim();
        if (type === 'wifi') {
            const t = $('qr-wifi-type').value, s = wifiEsc($('qr-wifi-ssid').value), p = wifiEsc($('qr-wifi-pass').value), h = $('qr-wifi-hidden').checked ? 'true' : 'false';
            return `WIFI:T:${t};S:${s};${t === 'nopass' ? '' : `P:${p};`}H:${h};;`;
        }
        const first = $('qr-v-first').value.trim(), last = $('qr-v-last').value.trim(), fn = [first, last].filter(Boolean).join(' ');
        const phone = phoneValue($('qr-v-phone').value);
        return [
            'BEGIN:VCARD', 'VERSION:3.0', `N:${vcardEsc(last)};${vcardEsc(first)};;;`, `FN:${vcardEsc(fn)}`,
            phone ? `TEL;TYPE=CELL:${phone}` : '',
            $('qr-v-email').value ? `EMAIL:${vcardEsc($('qr-v-email').value)}` : '',
            $('qr-v-org').value ? `ORG:${vcardEsc($('qr-v-org').value)}` : '',
            $('qr-v-url').value ? `URL:${String($('qr-v-url').value).trim()}` : '', 'END:VCARD'
        ].filter(Boolean).join('\r\n');
    }
    function render() {
        const { width, height, fraction, pixels } = dimensions();
        const paperPreview = selectedExport === 'pdf';
        updatePosition();
        canvas.parentElement.style.aspectRatio = paperPreview ? width + ' / ' + height : '1 / 1';
        canvas.parentElement.classList.toggle('qr-paper-preview', paperPreview);
        canvas.style.width = paperPreview ? fraction * 100 + '%' : '100%';
        $('qr-export-main').disabled = true;
        if (typeof qrcode !== 'function') {
            status.textContent = 'QR library is still loading…';
            return;
        }
        try {
            const data = payload() || ' ', qr = qrcode(0, $('qr-level').value);
            qr.addData(data, 'Byte');
            qr.make();
            const n = qr.getModuleCount(), quiet = 4;
            const edge = index => Math.round((index + quiet) * pixels / (n + 2 * quiet));
            canvas.width = canvas.height = pixels;
            const c = canvas.getContext('2d');
            c.fillStyle = $('qr-bg').value;
            c.fillRect(0, 0, pixels, pixels);
            c.fillStyle = $('qr-fg').value;
            for (let r = 0; r < n; r++)
                for (let col = 0; col < n; col++)
                    if (qr.isDark(r, col))
                        c.fillRect(edge(col), edge(r), edge(col + 1) - edge(col), edge(r + 1) - edge(r));
            status.textContent = `QR: ${pixels} × ${pixels} px` + (paperPreview ? ' · 300 ppi' : '');
            $('qr-export-main').disabled = false;
        }
        catch (e) {
            status.textContent = 'This content is too large for the selected QR settings.';
        }
    }
    document.querySelectorAll('#qr-utility input').forEach(x => x.addEventListener('input', render));
    function doExport(kind) {
        if (kind === 'pdf')
            ExportUtils.canvasPdf(canvas, 'qr-code.pdf', dimensions());
        else
            ExportUtils.canvasPng(canvas, 'qr-code.png');
    }
    const exportIcons = { png: 'image', pdf: 'picture_as_pdf' };
    function setExport(kind) {
        selectedExport = kind;
        $('qr-paper-field').inert = kind !== 'pdf';
        $('qr-png-size-field').hidden = kind !== 'png';
        $('qr-pdf-size-field').hidden = kind !== 'pdf';
        render();
        const main = $('qr-export-main');
        if (!main)
            return;
        main.querySelector('[data-export-label]').textContent = 'Export as ' + kind.toUpperCase();
        main.querySelector('[data-export-icon]').textContent = exportIcons[kind];
        document.querySelectorAll('#qr-export-options [data-export-type]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.exportType === kind)));
    }
    const menuHome = $('qr-export-options').parentElement;
    function closeExport() {
        const menu = $('qr-export-options');
        if (!menu || menu.hidden)
            return;
        const b = $('qr-export-menu');
        if (b)
            b.setAttribute('aria-expanded', 'false');
        clearTimeout(menu._closeTimer);
        menu.classList.add('is-closing');
        menu._closeTimer = setTimeout(() => {
            menu.hidden = true;
            menu.classList.remove('is-closing');
            if (menu.parentElement !== menuHome)
                menuHome.appendChild(menu);
            menu.style.cssText = '';
        }, RaineWebsiteUI.menuExitTime());
    }
    function openExport() {
        const menu = $('qr-export-options');
        clearTimeout(menu._closeTimer);
        menu.classList.remove('is-closing');
        document.body.appendChild(menu);
        menu.hidden = false;
        const r = $('qr-export-menu').getBoundingClientRect(), w = 180, h = menu.offsetHeight || 120;
        let top = r.bottom + 6;
        if (top + h > innerHeight - 8)
            top = Math.max(8, r.top - h - 6);
        menu.style.position = 'fixed';
        menu.style.zIndex = '2147483300';
        menu.style.width = w + 'px';
        menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
        menu.style.top = top + 'px';
        $('qr-export-menu').setAttribute('aria-expanded', 'true');
    }
    $('qr-export-main').addEventListener('click', () => doExport(selectedExport));
    $('qr-export-menu').addEventListener('click', e => {
        e.stopPropagation();
        const menu = $('qr-export-options');
        if (!menu.hidden)
            closeExport();
        else
            openExport();
    });
    $('qr-export-options').addEventListener('click', e => {
        const b = e.target.closest('[data-export-type]');
        if (!b)
            return;
        setExport(b.dataset.exportType);
        closeExport();
    });
    document.addEventListener('click', e => {
        if (!e.target.closest('[data-export-split="qr"]') && !e.target.closest('#qr-export-options'))
            closeExport();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape')
            closeExport();
    });
    setExport('png');
    loadPlaceholders();
    let tries = 0;
    (function wait() {
        if (typeof qrcode === 'function')
            render();
        else if (tries++ < 80)
            setTimeout(wait, 50);
        else
            status.textContent = 'Could not load the QR generator library.';
    })();
})();
