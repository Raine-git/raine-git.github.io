(() => {
    const enabled = matchMedia('(pointer: fine) and (forced-colors: none)');
    const root = document.documentElement;
    root.classList.toggle('overlay-scrolling', enabled.matches);

    document.addEventListener('DOMContentLoaded', () => {
        const page = document.scrollingElement;
        let target = page;
        let frame = 0;
        let drag = null;
        let idleTimer;
        function showBars() {
            if (!enabled.matches) return;
            root.classList.add('overlay-scroll-active');
            clearTimeout(idleTimer);
            idleTimer = setTimeout(() => {
                if (!drag && !bars.some(bar => bar.matches(':hover'))) root.classList.remove('overlay-scroll-active');
            }, 850);
        }
        const bars = ['vertical', 'horizontal'].map(axis => {
            const bar = document.createElement('div');
            bar.className = 'overlay-scroll-thumb';
            bar.dataset.axis = axis;
            bar.setAttribute('aria-hidden', 'true');
            bar.hidden = true;
            document.body.append(bar);
            return bar;
        });

        function render() {
            frame = 0;
            if (!target.isConnected) target = page;
            const host = target.closest('dialog[open]') || document.body;
            const rect = target === page ? { left: 0, top: 0 } : target.getBoundingClientRect();
            bars.forEach((bar, index) => {
                if (bar.parentNode !== host) host.append(bar);
                const vertical = index === 0;
                const size = vertical ? target.clientHeight : target.clientWidth;
                const total = vertical ? target.scrollHeight : target.scrollWidth;
                const overflow = getComputedStyle(target)[vertical ? 'overflowY' : 'overflowX'];
                bar.hidden = !enabled.matches || total <= size || !size ||
                    ['clip', 'hidden'].includes(overflow) || (target !== page && overflow === 'visible');
                if (bar.hidden) return;
                const length = Math.min(size, Math.max(28, size * size / total));
                const offset = (vertical ? target.scrollTop : target.scrollLeft) * (size - length) / (total - size);
                bar.style.width = (vertical ? 12 : length) + 'px';
                bar.style.height = (vertical ? length : 12) + 'px';
                bar.style.left = (rect.left + (vertical ? target.clientWidth - 12 : offset)) + 'px';
                bar.style.top = (rect.top + (vertical ? offset : target.clientHeight - 12)) + 'px';
            });
        }
        function schedule() {
            if (!frame) frame = requestAnimationFrame(render);
        }
        function select(event) {
            if (drag || !(event.target instanceof Element) || event.target.closest('.overlay-scroll-thumb')) return;
            let next = event.target;
            while (next && next !== page) {
                const style = getComputedStyle(next);
                if (!next.matches('.blog-category-filter') &&
                    ((/auto|scroll/.test(style.overflowY) && next.scrollHeight > next.clientHeight) ||
                     (/auto|scroll/.test(style.overflowX) && next.scrollWidth > next.clientWidth))) break;
                next = next.parentElement;
            }
            target = next || page;
            showBars();
            schedule();
        }
        for (const bar of bars) {
            bar.addEventListener('pointerenter', showBars);
            bar.addEventListener('pointerleave', showBars);
            bar.addEventListener('pointerdown', event => {
                if (event.button !== 0) return;
                const vertical = bar.dataset.axis === 'vertical';
                const space = vertical ? target.clientHeight - bar.offsetHeight : target.clientWidth - bar.offsetWidth;
                if (!space) return;
                const range = vertical ? target.scrollHeight - target.clientHeight : target.scrollWidth - target.clientWidth;
                drag = { vertical, start: vertical ? event.clientY : event.clientX,
                    offset: vertical ? target.scrollTop : target.scrollLeft, ratio: range / space };
                bar.setPointerCapture(event.pointerId);
                event.preventDefault();
            });
            bar.addEventListener('pointermove', event => {
                if (!drag || !bar.hasPointerCapture(event.pointerId)) return;
                const point = drag.vertical ? event.clientY : event.clientX;
                const offset = drag.offset + (point - drag.start) * drag.ratio;
                target.scrollTo(drag.vertical ? { top: offset, behavior: 'instant' } : { left: offset, behavior: 'instant' });
            });
            bar.addEventListener('lostpointercapture', () => { drag = null; showBars(); });
        }
        document.addEventListener('pointerover', select);
        document.addEventListener('focusin', select);
        document.addEventListener('pointermove', showBars, { passive: true });
        document.addEventListener('scroll', event => {
            if (!drag) target = event.target instanceof Element ? event.target : page;
            showBars();
            schedule();
        }, true);
        window.addEventListener('resize', schedule);
        new ResizeObserver(schedule).observe(document.body);
        enabled.addEventListener('change', () => {
            root.classList.toggle('overlay-scrolling', enabled.matches);
            schedule();
        });
        render();
    });
})();
