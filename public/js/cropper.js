(function () {
    if (window.RaineWebsiteCropper)
        return;
    const reduced = () => document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    function sourceUrl(src) {
        if (src instanceof Blob)
            return Promise.resolve({ url: URL.createObjectURL(src), revoke: true, name: src.name || 'cover.jpg' });
        return fetch(String(src), { cache: 'no-store' }).then(r => {
            if (!r.ok)
                throw new Error('Could not load that image for cropping.');
            return r.blob();
        })
            .then(b => ({
            url: URL.createObjectURL(b),
            revoke: true,
            name: (String(src).split('/').pop() || 'cover.jpg').split('?')[0]
        }));
    }
    async function open(src, opts = {}) {
        const loaded = await sourceUrl(src);
        return new Promise((resolve, reject) => {
            const host = document.createElement('div');
            host.className = 'raine-website-crop-scrim';
            host.innerHTML = `<section class="raine-website-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="raine-website-crop-title">
        <div class="raine-website-crop-head"><div><p class="utility-card-eyebrow">Cover image</p><h2 id="raine-website-crop-title">${opts.title || 'Crop cover image'}</h2></div></div>
        <div class="raine-website-crop-stage"><canvas width="960" height="540" aria-label="Crop preview"></canvas></div>
        <label class="raine-website-crop-zoom"><span>Zoom</span><input type="range" min="100" max="300" value="100" step="1" /></label>
        <p class="raine-website-crop-help">Drag the image to reposition it inside the 16:9 cover frame.</p>
        <div class="raine-website-crop-actions">
          <button type="button" data-crop-cancel>Cancel</button>
          <button type="button" data-crop-original>Use original</button>
          <button type="button" data-crop-apply class="raine-website-crop-primary">Crop & use</button>
        </div>
      </section>`;
            document.body.appendChild(host);
            document.documentElement.classList.add('raine-website-dialog-open');
            const canvas = host.querySelector('canvas'), ctx = canvas.getContext('2d'), range = host.querySelector('input[type="range"]'), img = new Image();
            let base = 1, zoom = 1, x = 0, y = 0, drag = false, lastX = 0, lastY = 0, done = false;
            function cleanup(result, error) {
                if (done)
                    return;
                done = true;
                if (loaded.revoke)
                    URL.revokeObjectURL(loaded.url);
                host.classList.add('is-closing');
                const finish = () => {
                    host.remove();
                    document.documentElement.classList.remove('raine-website-dialog-open');
                    error ? reject(error) : resolve(result);
                };
                reduced() ? finish() : setTimeout(finish, 160);
            }
            function draw() {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.fillStyle = '#111';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                const s = base * zoom, w = img.naturalWidth * s, h = img.naturalHeight * s;
                const minX = canvas.width - w, minY = canvas.height - h;
                x = Math.min(0, Math.max(minX, x));
                y = Math.min(0, Math.max(minY, y));
                ctx.drawImage(img, x, y, w, h);
            }
            img.onload = () => {
                base = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
                const w = img.naturalWidth * base, h = img.naturalHeight * base;
                x = (canvas.width - w) / 2;
                y = (canvas.height - h) / 2;
                draw();
            };
            img.onerror = () => cleanup(null, new Error('Could not load that image for cropping.'));
            img.src = loaded.url;
            range.addEventListener('input', () => {
                const old = zoom;
                zoom = (+range.value || 100) / 100;
                const cx = canvas.width / 2, cy = canvas.height / 2;
                x = cx - (cx - x) * (zoom / old);
                y = cy - (cy - y) * (zoom / old);
                draw();
            });
            function point(e) {
                const r = canvas.getBoundingClientRect();
                return {
                    x: (e.clientX - r.left) * canvas.width / r.width,
                    y: (e.clientY - r.top) * canvas.height / r.height
                };
            }
            canvas.addEventListener('pointerdown', e => {
                drag = true;
                canvas.setPointerCapture(e.pointerId);
                const p = point(e);
                lastX = p.x;
                lastY = p.y;
                canvas.classList.add('is-dragging');
            });
            canvas.addEventListener('pointermove', e => {
                if (!drag)
                    return;
                const p = point(e);
                x += p.x - lastX;
                y += p.y - lastY;
                lastX = p.x;
                lastY = p.y;
                draw();
            });
            canvas.addEventListener('pointerup', e => {
                drag = false;
                canvas.classList.remove('is-dragging');
                try {
                    canvas.releasePointerCapture(e.pointerId);
                }
                catch { }
            });
            canvas.addEventListener('pointercancel', () => {
                drag = false;
                canvas.classList.remove('is-dragging');
            });
            host.addEventListener('click', async (e) => {
                if (e.target === host || e.target.closest('[data-crop-cancel]'))
                    return cleanup(false);
                if (e.target.closest('[data-crop-original]'))
                    return cleanup({ mode: 'original' });
                if (e.target.closest('[data-crop-apply]')) {
                    try {
                        const out = document.createElement('canvas');
                        out.width = 1280;
                        out.height = 720;
                        const o = out.getContext('2d');
                        o.drawImage(canvas, 0, 0, out.width, out.height);
                        const blob = await new Promise(r => out.toBlob(r, 'image/jpeg', .92));
                        if (!blob)
                            throw new Error('Could not create the cropped image.');
                        const file = new File([blob], (loaded.name || 'cover').replace(/\.[^.]+$/, '') + '-cover.jpg', { type: 'image/jpeg' });
                        cleanup({ mode: 'crop', file });
                    }
                    catch (err) {
                        cleanup(null, err);
                    }
                }
            });
            document.addEventListener('keydown', function esc(e) {
                if (done) {
                    document.removeEventListener('keydown', esc);
                    return;
                }
                if (e.key === 'Escape') {
                    document.removeEventListener('keydown', esc);
                    cleanup(false);
                }
            });
            requestAnimationFrame(() => host.classList.add('is-open'));
        });
    }
    window.RaineWebsiteCropper = { open };
})();
