(async function () {
    if (window.albumPageReady) await window.albumPageReady;
    const photos = JSON.parse(document.getElementById('album-data').textContent || '[]').map(p => ({
        ...p,
        src: RaineWebsite.url(p.src)
    }));
    function photoName(src, index) {
        if (src.startsWith('data:image/')) return 'photo-' + (index + 1) + '.' + (src.match(/^data:image\/(\w+)/)?.[1] || 'jpg');
        const name = (src.split('/').pop() || 'image').split('?')[0];
        try { return decodeURIComponent(name); } catch { return name; }
    }
    const $ = id => document.getElementById(id);
    const box = $('lightbox'), img = $('lb-img'), cap = $('lb-caption'), count = $('lb-count'), open = $('lb-open');
    const detailsShade = $('lb-details-scrim');
    const detailsBtn = $('lb-details'), downloadBtn = $('lb-download'), detailsPanel = $('lb-details-panel'), detailsContent = $('lb-details-content');
    let i = 0, zoomed = false, startX = null, metadataToken = 0, changeToken = 0, closing = false, detailTimer = 0;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
    const fmtBytes = n => !Number.isFinite(n) ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
    const reduced = () => document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    function hideDetails(immediate = false) {
        detailsBtn.setAttribute('aria-expanded', 'false');
        clearTimeout(detailTimer);
        if (detailsPanel.classList.contains('hidden'))
            return;
        if (immediate || reduced()) {
            detailsPanel.classList.add('hidden');
            detailsPanel.classList.remove('lb-details-leaving');
            if (detailsShade)
                detailsShade.hidden = true;
            return;
        }
        detailsPanel.classList.add('lb-details-leaving');
        detailTimer = setTimeout(() => {
            detailsPanel.classList.add('hidden');
            detailsPanel.classList.remove('lb-details-leaving');
            if (detailsShade)
                detailsShade.hidden = true;
        }, 200);
    }
    function openDetails() {
        clearTimeout(detailTimer);
        detailsPanel.classList.remove('hidden', 'lb-details-leaving');
        if (detailsShade)
            detailsShade.hidden = false;
        detailsBtn.setAttribute('aria-expanded', 'true');
    }
    function detailsOpen() {
        return !detailsPanel.classList.contains('hidden');
    }
    function touchIsViewerGesture(e) {
        if (detailsOpen())
            return false;
        const t = e.target;
        if (t && t.closest && t.closest('#lb-details-panel,.lb-topbar,button,a'))
            return false;
        return true;
    }
    function rows(obj) {
        const groups = [
            ['File', ['Dimensions', 'File name', 'File type', 'File size']],
            ['Camera', ['Camera maker', 'Camera model', 'Lens model', 'Software']],
            ['Capture', ['Captured', 'Modified', 'Exposure time', 'Aperture', 'ISO', 'Focal length', '35 mm focal length']],
            ['Other', ['Source', 'Metadata']]
        ];
        const used = new Set();
        const section = (title, entries) => entries.length ? `<section class="lb-meta-section"><h4 class="lb-meta-heading">${esc(title)}</h4><div class="lb-meta-list">${entries.map(([k, v]) => `<div class="lb-meta-row"><div class="lb-meta-label">${esc(k)}</div><div class="lb-meta-value">${esc(v)}</div></div>`).join('')}</div></section>` : '';
        let html = '';
        for (const [title, keys] of groups) {
            const entries = keys.filter(k => obj[k] !== '' && obj[k] != null).map(k => {
                used.add(k);
                return [k, obj[k]];
            });
            html += section(title, entries);
        }
        const rest = Object.entries(obj).filter(([k, v]) => !used.has(k) && v !== '' && v != null);
        html += section('Additional', rest);
        detailsContent.innerHTML = html || '<div class="lb-meta-empty">No embedded metadata was found for this image.</div>';
    }
    function readExif(buffer) {
        const view = new DataView(buffer);
        if (view.byteLength < 4 || view.getUint16(0) !== 0xFFD8)
            return {};
        const tags = {
            0x010F: 'Camera maker',
            0x0110: 'Camera model',
            0x0131: 'Software',
            0x0132: 'Modified',
            0x829A: 'Exposure time',
            0x829D: 'Aperture',
            0x8827: 'ISO',
            0x9003: 'Captured',
            0x920A: 'Focal length',
            0xA405: '35 mm focal length',
            0xA434: 'Lens model'
        };
        const out = {};
        let off = 2;
        const val = (v, pos, type, count, little) => {
            const get16 = o => v.getUint16(o, little), get32 = o => v.getUint32(o, little);
            if (type === 2) {
                let t = '';
                for (let j = 0; j < count - 1 && pos + j < v.byteLength; j++) {
                    const c = v.getUint8(pos + j);
                    if (!c)
                        break;
                    t += String.fromCharCode(c);
                }
                return t.trim();
            }
            if (type === 3 && count === 1)
                return get16(pos);
            if (type === 4 && count === 1)
                return get32(pos);
            if (type === 5 && count === 1) {
                const d = get32(pos + 4);
                return d ? get32(pos) / d : '';
            }
            return '';
        };
        while (off + 4 < view.byteLength) {
            if (view.getUint8(off) !== 0xFF)
                break;
            const marker = view.getUint8(off + 1), len = view.getUint16(off + 2);
            if (len < 2)
                break;
            if (marker === 0xE1 && off + 4 + len <= view.byteLength) {
                const exif = off + 4;
                if (String.fromCharCode(...new Uint8Array(buffer, exif, 4)) === 'Exif') {
                    const tiff = exif + 6, little = view.getUint16(tiff) === 0x4949;
                    const parseIfd = (ifdOff, depth = 0) => {
                        if (depth > 2 || ifdOff + 2 > view.byteLength)
                            return;
                        const n = view.getUint16(ifdOff, little);
                        for (let x = 0; x < n; x++) {
                            const e = ifdOff + 2 + x * 12;
                            if (e + 12 > view.byteLength)
                                break;
                            const tag = view.getUint16(e, little), type = view.getUint16(e + 2, little), cnt = view.getUint32(e + 4, little);
                            const unit = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }[type] || 0, size = unit * cnt;
                            const pos = size <= 4 ? e + 8 : tiff + view.getUint32(e + 8, little);
                            if (pos < 0 || pos + Math.max(size, 1) > view.byteLength)
                                continue;
                            if (tag === 0x8769) {
                                parseIfd(tiff + view.getUint32(e + 8, little), depth + 1);
                                continue;
                            }
                            if (tags[tag]) {
                                let z = val(view, pos, type, cnt, little);
                                if (z !== '' && z != null) {
                                    if (tag === 0x829A && typeof z === 'number')
                                        z = z < 1 ? `1/${Math.round(1 / z)} s` : `${z.toFixed(2)} s`;
                                    if (tag === 0x829D && typeof z === 'number')
                                        z = `f/${z.toFixed(1)}`;
                                    if (tag === 0x920A && typeof z === 'number')
                                        z = `${z.toFixed(1)} mm`;
                                    if (tag === 0xA405)
                                        z = `${z} mm`;
                                    out[tags[tag]] = z;
                                }
                            }
                        }
                    };
                    parseIfd(tiff + view.getUint32(tiff + 4, little));
                    break;
                }
            }
            off += 2 + len;
        }
        return out;
    }
    async function loadMetadata() {
        const token = ++metadataToken, p = photos[i];
        rows({ 'File': photoName(p.src, i) });
        const base = { 'Dimensions': img.naturalWidth && img.naturalHeight ? `${img.naturalWidth} × ${img.naturalHeight} px` : '' };
        try {
            const res = await fetch(p.src);
            if (!res.ok)
                throw new Error('unavailable');
            const blob = await res.blob(), buffer = await blob.arrayBuffer();
            if (token !== metadataToken)
                return;
            const type = blob.type || (p.src.toLowerCase().match(/\.jpe?g(?:$|\?)/) ? 'image/jpeg' : '');
            Object.assign(base, {
                'File name': photoName(p.src, i),
                'File type': type || 'Unknown',
                'File size': fmtBytes(blob.size)
            });
            if (/jpe?g/i.test(type) || /\.jpe?g(?:$|\?)/i.test(p.src))
                Object.assign(base, readExif(buffer));
            rows(base);
        }
        catch {
            if (token !== metadataToken)
                return;
            rows({ ...base, 'Source': p.src, 'Metadata': 'Unavailable (the image host may block metadata access)' });
        }
    }
    async function downloadCurrent() {
        const src = photos[i].src, fallbackName = photoName(src, i);
        try {
            const res = await fetch(src);
            if (!res.ok)
                throw new Error();
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fallbackName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        catch {
            const a = document.createElement('a');
            a.href = src;
            a.download = fallbackName;
            a.target = '_blank';
            a.rel = 'noopener';
            a.click();
        }
    }
    function show(n, push) {
        if (!photos.length)
            return;
        const next = (n + photos.length) % photos.length, prior = i, wasOpen = isOpen();
        const direction = n > i ? 1 : -1, oldSrc = img.src;
        if (wasOpen && next !== prior && !detailsOpen() && !reduced() && oldSrc) {
            const frame = img.getBoundingClientRect();
            if (frame.width && frame.height) {
                const clone = img.cloneNode(false);
                clone.removeAttribute('id');
                clone.className = 'lb-ghost-image';
                clone.style.cssText = 'position:fixed;left:' + frame.left + 'px;top:' + frame.top + 'px;width:' + frame.width + 'px;height:' + frame.height + 'px;object-fit:contain;z-index:2147483645;pointer-events:none;';
                box.appendChild(clone);
                clone.animate([{ opacity: 1, transform: 'translateX(0)' }, {
                        opacity: 0,
                        transform: 'translateX(' + (-direction * 36) + 'px)'
                    }], {
                    duration: 235 * window.RaineWebsite.motionScale,
                    easing: 'cubic-bezier(.2,0,0,1)'
                }).finished.then(() => clone.remove()).catch(() => clone.remove());
            }
            img.classList.remove('lb-image-enter');
            void img.offsetWidth;
            img.style.setProperty('--lb-direction', direction > 0 ? '36px' : '-36px');
            img.classList.add('lb-image-enter');
        }
        i = next;
        zoomed = false;
        hideDetails(true);
        img.style.transform = '';
        img.classList.add('cursor-zoom-in');
        img.classList.remove('cursor-zoom-out');
        img.src = photos[i].src;
        img.alt = photos[i].caption || '';
        cap.textContent = photos[i].caption || '';
        count.textContent = `${i + 1} / ${photos.length}`;
        open.href = photos[i].src;
        [photos[(i + 1) % photos.length], photos[(i - 1 + photos.length) % photos.length]].forEach(p => {
            const pre = new Image();
            pre.src = p.src;
        });
        $('lb-prev').style.visibility = $('lb-next').style.visibility = photos.length > 1 ? 'visible' : 'hidden';
        if (push)
            history.replaceState(null, '', '#' + (i + 1));
    }
    function openAt(n) {
        if (box.parentElement !== document.body)
            document.body.appendChild(box);
        closing = false;
        box.classList.remove('lb-closing', 'lb-opened');
        document.documentElement.classList.add('lightbox-open');
        box.classList.remove('hidden');
        box.classList.add('flex');
        if (!box.open) box.showModal();
        $('lb-close').focus({ preventScroll: true });
        show(n, true);
        requestAnimationFrame(() => box.classList.add('lb-opened'));
    }
    function close() {
        if (closing)
            return;
        closing = true;
        hideDetails(true);
        const finish = () => {
            box.close();
            box.classList.add('hidden');
            box.classList.remove('flex', 'lb-closing', 'lb-opened');
            document.documentElement.classList.remove('lightbox-open');
            closing = false;
            history.replaceState(null, '', location.pathname + location.search);
        };
        if (reduced())
            return finish();
        box.classList.add('lb-closing');
        setTimeout(finish, 230);
    }
    const isOpen = () => !box.classList.contains('hidden');
    document.querySelectorAll('[data-index]').forEach(b => b.addEventListener('click', () => openAt(+b.dataset.index)));
    box.addEventListener('cancel', event => {
        event.preventDefault();
        if (detailsOpen()) hideDetails();
        else close();
    });
    $('lb-close').addEventListener('click', close);
    $('lb-prev').addEventListener('click', () => show(i - 1, true));
    $('lb-next').addEventListener('click', () => show(i + 1, true));
    $('lb-details-close').addEventListener('click', () => hideDetails());
    if (detailsShade)
        detailsShade.addEventListener('click', () => hideDetails());
    detailsBtn.addEventListener('click', async () => {
        const opening = detailsPanel.classList.contains('hidden');
        if (opening)
            openDetails();
        else
            hideDetails();
        if (opening)
            await loadMetadata();
    });
    downloadBtn.addEventListener('click', downloadCurrent);
    img.addEventListener('load', () => {
        if (!detailsPanel.classList.contains('hidden'))
            loadMetadata();
    });
    box.addEventListener('click', e => {
        if (e.target === box || e.target.id === 'lb-caption')
            close();
    });
    img.addEventListener('click', () => {
        zoomed = !zoomed;
        img.style.transform = zoomed ? 'scale(2)' : '';
        img.classList.toggle('cursor-zoom-in', !zoomed);
        img.classList.toggle('cursor-zoom-out', zoomed);
    });
    document.addEventListener('keydown', e => {
        if (!isOpen())
            return;
        if (e.key === 'Escape') {
            e.preventDefault();
            if (detailsOpen())
                hideDetails();
            else
                close();
        }
        else if (!detailsOpen() && e.key === 'ArrowLeft')
            show(i - 1, true);
        else if (!detailsOpen() && e.key === 'ArrowRight')
            show(i + 1, true);
    });
    box.addEventListener('touchstart', e => {
        if (!touchIsViewerGesture(e)) {
            startX = null;
            return;
        }
        startX = e.touches[0].clientX;
    }, { passive: true });
    box.addEventListener('touchend', e => {
        if (startX == null || zoomed || closing || !touchIsViewerGesture(e)) {
            startX = null;
            return;
        }
        const dx = e.changedTouches[0].clientX - startX;
        startX = null;
        if (Math.abs(dx) > 50)
            show(dx < 0 ? i + 1 : i - 1, true);
    }, { passive: true });
    detailsPanel.addEventListener('touchstart', e => {
        startX = null;
        e.stopPropagation();
    }, { passive: true });
    detailsPanel.addEventListener('touchend', e => {
        startX = null;
        e.stopPropagation();
    }, { passive: true });
    const m = location.hash.match(/^#(\d+)$/);
    if (m && photos[+m[1] - 1])
        openAt(+m[1] - 1);
})();
