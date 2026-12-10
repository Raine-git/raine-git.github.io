(async function () {
    if (window.albumPageReady) await window.albumPageReady;
    if (window.articlePageReady) await window.articlePageReady;
    try {
        const root = document.documentElement;
        if (root.classList.contains('collection-loading') && !root.classList.contains('reduce-motion')
            && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const cards = [...document.querySelectorAll('.collection-results > div.collection-items > :not([hidden])')];
            // Keep the stagger visible near the top of the page and shorten the gaps in long galleries.
            const firstCards = 10;
            const laterStep = Math.min(85, 650 / Math.max(1, cards.length - firstCards));
            const animated = document.querySelector('.album-photo-grid') ? cards.slice(0, firstCards) : cards;
            animated.forEach((card, index) => {
                const delay = Math.min(index, firstCards) * 85 + Math.max(0, index - firstCards) * laterStep;
                card.style.setProperty('--collection-delay', delay + 'ms');
                card.classList.add('collection-enter');
                const finish = event => {
                    if (event.target !== card || event.animationName !== 'collection-float-in')
                        return;
                    card.removeEventListener('animationend', finish);
                    card.removeEventListener('animationcancel', finish);
                    card.classList.remove('collection-enter');
                    card.style.removeProperty('--collection-delay');
                };
                card.addEventListener('animationend', finish);
                card.addEventListener('animationcancel', finish);
            });
        }

        if (!root.classList.contains('collection-loading') && !document.querySelector('.album-photo-grid')) return;
        const images = [...document.querySelectorAll('.collection-items img')];
        const progress = document.querySelector('.collection-loader progress');
        const label = document.querySelector('.collection-progress-label');
        if (progress) {
            progress.max = images.length || 1;

        }
        const footer = document.getElementById('album-loading-footer');
        const footerBar = document.getElementById('album-loading-progress');
        const footerCount = document.getElementById('album-loading-count');
        let failed = 0;
        let settled = 0;
        function showMeasuredProgress() {
            if (!progress || !settled || !root.classList.contains('collection-progress')
                || root.classList.contains('collection-measured')) return;
            const ring = progress.parentElement.querySelector('svg');
            const arc = ring.querySelector('.loading-wave-window');
            const track = ring.querySelector('.loading-track');
            const stroke = element => ({
                strokeDasharray: getComputedStyle(element).strokeDasharray,
                strokeDashoffset: getComputedStyle(element).strokeDashoffset
            });
            const start = [[ring, { transform: getComputedStyle(ring).transform }],
                [arc, stroke(arc)], [track, stroke(track)]];
            root.classList.add('collection-measured');
            if (root.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const duration = 450 * (window.RaineWebsite.motionScale || 1);
            for (const [element, frame] of start) {
                element.animate([{ ...frame, offset: 0 }], { duration, easing: 'ease-out' });
            }
        }
        if (progress) document.addEventListener('collection-progress-due', showMeasuredProgress, { once: true });
        function updateProgress() {
            if (footer) {
                footerBar.max = images.length || 1;
                footerBar.value = settled;
                footer.style.setProperty('--album-progress', (100 * footerBar.position) + '%');
                footerCount.textContent = settled + ' / ' + images.length + (failed ? ' (' + failed + ' unavailable)' : '');
                if (settled < images.length) {
                    footer.hidden = false;
                } else if (!footer.hidden) {
                    const reduced = root.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
                    if (reduced || root.classList.contains('collection-loading')) {
                        footer.hidden = true;
                    } else {
                        const scale = window.RaineWebsite?.motionScale || 1;
                        const fade = footer.animate([{ opacity: 1 }, { opacity: 0 }], {
                            delay: 220 * scale, duration: 250 * scale, easing: 'ease-out', fill: 'forwards'
                        });
                        fade.onfinish = () => { footer.hidden = true; };
                    }
                }
            }
            if (!progress) return;

            progress.value = images.length ? settled : 1;
            const percent = progress.position * 100;
            progress.parentElement.style.setProperty('--loaded', percent);
            label.textContent = Math.round(percent) + '%';
            showMeasuredProgress();
        }
        updateProgress();
        async function loadImage(image) {
            image.loading = 'eager';
            try {
                await image.decode();
            } catch {
                failed++;
                image.classList.add('collection-image-unavailable');
            }
            settled++;
            updateProgress();
        }
        if (footer) {
            // Early Safari fetches every image with a src, even with loading="lazy".
            const completed = new WeakSet();
            const near = new Set();
            const queue = new Set();
            const loading = new Set();
            async function loadPhoto(image) {
                image.src = image.dataset.photoSrc;
                try {
                    await image.decode();
                } catch {
                    if (!image.hasAttribute('src')) return;
                    image.classList.add('collection-image-unavailable');
                    if (!completed.has(image)) failed++;
                }
                if (!completed.has(image)) {
                    completed.add(image);
                    settled++;
                    updateProgress();
                }
            }
            function drain() {
                while (loading.size < 2 && queue.size) {
                    const image = queue.values().next().value;
                    queue.delete(image);
                    loading.add(image);
                    loadPhoto(image).finally(() => {
                        if (!near.has(image)) image.removeAttribute('src');
                        loading.delete(image);
                        drain();
                    });
                }
            }
            await Promise.all(images.slice(0, 2).map(loadPhoto));
            window.finishCollectionLoading();
            const observer = new IntersectionObserver(entries => {
                for (const { target: tile, isIntersecting } of entries) {
                    const target = tile.querySelector('img');
                    if (isIntersecting) {
                        near.add(target);
                        if (!target.hasAttribute('src')) queue.add(target);
                    } else {
                        near.delete(target);
                        queue.delete(target);
                        if (!loading.has(target)) target.removeAttribute('src');
                    }
                }
                drain();
            }, { rootMargin: '160px 0px' });
            for (const image of images) observer.observe(image.parentElement);
        } else {
            await Promise.all(images.map(loadImage));
        }
    }
    finally {
        if (document.documentElement.classList.contains('collection-loading')) window.finishCollectionLoading();
    }
})();
