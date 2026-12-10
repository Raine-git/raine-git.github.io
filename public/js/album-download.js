// Photos are already compressed. Store their original bytes in the ZIP.
function albumZip(files) {
    const parts = [], directory = [];
    let offset = 0, directorySize = 0;
    function header(size, signature) {
        const view = new DataView(new ArrayBuffer(size));
        view.setUint32(0, signature, true);
        return view;
    }
    const table = Uint32Array.from({ length: 256 }, (_, value) => {
        for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
        return value;
    });
    for (const file of files) {
        const name = new TextEncoder().encode(file.name);
        const size = file.bytes.length;
        let crc = 0xffffffff;
        for (const byte of file.bytes) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
        const local = header(30, 0x04034b50);
        const central = header(46, 0x02014b50);
        central.setUint16(4, 20, true);
        for (const [view, shift] of [[local, 0], [central, 2]]) {
            view.setUint16(4 + shift, 20, true);
            view.setUint16(6 + shift, 0x800, true);
            view.setUint16(12 + shift, 33, true);
            view.setUint32(14 + shift, ~crc, true);
            view.setUint32(18 + shift, size, true);
            view.setUint32(22 + shift, size, true);
            view.setUint16(26 + shift, name.length, true);
        }
        central.setUint32(42, offset, true);
        parts.push(local.buffer, name, file.bytes);
        directory.push(central.buffer, name);
        offset += 30 + name.length + size;
        directorySize += 46 + name.length;
        if (offset + directorySize > 0xffffffff || files.length > 65535) throw Error('Album too large');
    }
    const end = header(22, 0x06054b50);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...directory, end.buffer], { type: 'application/zip' });
}

(async () => {
    if (window.albumPageReady) await window.albumPageReady;
    const byId = id => document.getElementById(id);
    const start = byId('album-download');
    if (!start) return;
    const dialog = byId('album-transfer'), status = byId('transfer-status-button');
    const hint = byId('transfer-hint'), background = byId('transfer-background');
    const cancel = byId('transfer-cancel'), title = byId('transfer-title'), detail = byId('transfer-detail');
    const images = [...document.querySelectorAll('.album-photo-grid img')];
    const ring = document.querySelector('.collection-loader svg').cloneNode(true);
    for (const host of [dialog.querySelector('.transfer-ring'), status]) {
        const svg = ring.cloneNode(true);
        const maskId = host === status ? 'status-wave-mask' : 'download-wave-mask';
        svg.querySelector('mask').id = maskId;
        svg.querySelector('g').setAttribute('mask', 'url(#' + maskId + ')');
        host.prepend(svg);
    }
    const rateLabel = byId('transfer-speed');
    let request, resume, pausedAt, pausedTime;
    let controller, hintShown = false;
    function progress(percent) {
        for (const el of [dialog, status]) el.style.setProperty('--loaded', percent);
        title.textContent = 'Downloading · ' + percent + '%';
        status.setAttribute('aria-label', title.textContent + '. Show download details');
    }
    function show() {
        hint.hidden = true;
        dialog.showModal();
    }
    function animateResult() {
        if (!dialog.open || document.documentElement.classList.contains('reduce-motion') ||
            matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const panel = byId('transfer-panel');
        panel.animate([
            { opacity: 0, transform: 'translateY(6px)' },
            { opacity: 1, transform: 'translateY(0)' }
        ], {
            duration: 220 * window.RaineWebsite.motionScale,
            easing: getComputedStyle(panel).getPropertyValue('--motion-spatial').trim()
        });
    }
    function minimize() {
        dialog.close();
        status.parentElement.hidden = false;
        status.focus();
    }
    background.onclick = () => {
        minimize();
        try { hintShown ||= localStorage.getItem('album-download-hint') === 'seen'; } catch {}
        if (!hintShown) {
            hintShown = true;
            hint.hidden = false;
            try { localStorage.setItem('album-download-hint', 'seen'); } catch {}
            setTimeout(() => { hint.hidden = true; }, 8000);
        }
    };
    status.onclick = show;
    dialog.addEventListener('cancel', event => {
        event.preventDefault();
        if (controller) minimize(); else cancel.click();
    });
    const confirm = byId('transfer-confirm');
    const ringHost = dialog.querySelector('.transfer-ring');
    function stop(job, reason) {
        if (!job || job.signal.aborted) return;
        job.stopReason = reason;
        job.abort();
    }
    window.addEventListener('offline', () => stop(controller, 'offline'));
    cancel.onclick = () => {
        if (controller) {
            pausedAt = performance.now();
            confirm.showModal();
            stop(request, 'paused');
        }
        else dismissTransfer();
    };
    confirm.addEventListener('close', () => {
        if (pausedAt != null) pausedTime += performance.now() - pausedAt;
        pausedAt = null;
        resume?.();
        resume = null;
    });
    byId('transfer-keep').onclick = () => confirm.close();
    byId('transfer-stop').onclick = () => {
        stop(controller, 'cancelled');
        confirm.close();
        dismissTransfer();
    };
    const retrySave = byId('transfer-retry-save');
    let completedZip;
    function saveZip() {
        const link = document.createElement('a');
        link.href = completedZip;
        link.download = (new URLSearchParams(location.search).get('slug') || location.pathname.split('/').filter(Boolean).pop()) + '.zip';
        document.body.append(link);
        link.click();
        link.remove();
    }
    function releaseZip() {
        if (completedZip) {
            const url = completedZip;
            setTimeout(() => URL.revokeObjectURL(url), 60000);
            completedZip = null;
        }
        retrySave.hidden = true;
    }
    retrySave.onclick = () => {
        if (!completedZip) return;
        saveZip();
        byId('transfer-handoff').showModal();
    };
    function dismissTransfer() {
        releaseZip();
        controller = null;
        dialog.close();
        status.parentElement.hidden = true;
        hint.hidden = true;
    }
    start.onclick = async () => {
        if (controller) return show();
        releaseZip();
        const job = new AbortController();
        controller = job;
        pausedTime = 0;
        pausedAt = null;
        job.signal.addEventListener('abort', () => {
            stop(request, job.stopReason);
            resume?.();
        }, { once: true });
        dialog.classList.remove('transfer-complete');
        status.classList.remove('transfer-complete');
        byId('transfer-symbol').textContent = 'download';
        ringHost.hidden = false;
        rateLabel.hidden = true;
        background.hidden = false;
        cancel.textContent = 'Cancel';
        detail.textContent = 'Preparing your album download.';
        progress(0);
        show();
        const files = [];
        const started = performance.now();
        let received = 0, completedBytes = 0, fileSize = 0, currentBytes = 0;
        function updateStats() {
            if (confirm.open || controller !== job) return;
            const elapsed = performance.now() - started - pausedTime;
            const rate = received * 1000 / Math.max(1, elapsed);
            const average = files.length ? completedBytes / files.length : fileSize;
            const remainingFiles = images.length - files.length;
            const remaining = remainingFiles ? Math.max(0, (fileSize || average) - currentBytes) + average * (remainingFiles - 1) : 0;
            const measured = received > 0 && elapsed >= 500;
            let eta = '';
            if (measured && average && remaining > 0) {
                const seconds = Math.ceil(remaining / rate);
                const minutes = Math.ceil(seconds / 60);
                eta = (seconds < 60 ? seconds + ' sec' : minutes < 60 ? minutes + ' min' :
                    Math.floor(minutes / 60) + ' hr ' + minutes % 60 + ' min') + ' remaining';
            }
            detail.textContent = files.length + ' out of ' + images.length + ' items downloaded' + (eta ? ' · ' + eta : '');
            rateLabel.hidden = !measured;
            rateLabel.textContent = (rate / 1e6).toFixed(1) + ' MB/s (' + (rate * 8 / 1e6).toFixed(1) + ' Mb/s)';
            const fraction = fileSize ? Math.min(.99, currentBytes / fileSize) : 0;
            progress(Math.min(99, Math.floor(100 * (files.length + fraction) / images.length)));
        }
        updateStats();
        const timer = setInterval(updateStats, 250);
        try {
            if (!navigator.onLine) throw Error('Offline');
            for (const image of images) {
                const chunks = [];
                while (true) {
                    if (confirm.open) await new Promise(resolve => { resume = resolve; });
                    job.signal.throwIfAborted();
                    request = new AbortController();
                    try {
                        const headers = currentBytes ? { Range: 'bytes=' + currentBytes + '-' } : {};
                        const response = await fetch(image.src, { headers, signal: request.signal });
                        if (response.status === 416 && currentBytes && currentBytes === fileSize) break;
                        if (!response.ok) throw Error('Photo unavailable');
                        if (response.status === 206) {
                            const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range'));
                            if (!range || Number(range[1]) !== currentBytes) throw Error('Invalid photo range');
                            fileSize = Number(range[3]);
                        } else {
                            chunks.length = 0;
                            currentBytes = 0;
                            fileSize = Number(response.headers.get('Content-Length')) || 0;
                        }
                        const reader = response.body.getReader();
                        while (true) {
                            const { done, value } = await reader.read();
                            request.signal.throwIfAborted();
                            if (done) break;
                            chunks.push(value);
                            currentBytes += value.length;
                            received += value.length;
                        }
                        break;
                    } catch (error) {
                        if (request.stopReason !== 'paused' || job.signal.aborted) throw error;
                    }
                }
                const bytes = new Uint8Array(currentBytes);
                let offset = 0;
                for (const chunk of chunks) {
                    bytes.set(chunk, offset);
                    offset += chunk.length;
                }
                completedBytes += currentBytes;
                currentBytes = fileSize = 0;
                const filename = image.src.startsWith('data:') ? 'photo.' + (image.src.match(/^data:image\/(\w+)/)?.[1] || 'jpg') : new URL(image.src).pathname.split('/').pop() || 'photo';
                files.push({ name: (files.length + 1) + '-' + filename, bytes });
                updateStats();
            }
            const url = URL.createObjectURL(albumZip(files));
            completedZip = url;
            saveZip();
            retrySave.hidden = false;
            progress(100);
            ringHost.hidden = true;
            dialog.classList.add('transfer-complete');
            status.classList.add('transfer-complete');
            byId('transfer-symbol').textContent = 'download_done';
            title.textContent = 'Downloaded';
            detail.textContent = 'Your ZIP file is ready to save.';
            animateResult();
        } catch {
            if (controller !== job || job.stopReason === 'cancelled') return;
            confirm.close();
            ringHost.hidden = true;
            byId('transfer-symbol').textContent = 'error';
            title.textContent = 'Download failed';
            detail.textContent = 'The album could not be downloaded. Check your connection and try again.';
            if (dialog.open) animateResult();
            else show();
        } finally {
            clearInterval(timer);
            if (controller === job) {
                confirm.close();
                rateLabel.hidden = true;
                controller = null;
                status.setAttribute('aria-label', title.textContent + '. Show download details');
                background.hidden = true;
                cancel.textContent = 'Close';
            }
        }
    };
})();
