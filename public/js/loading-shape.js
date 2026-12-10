import { CONSTANT_ROTATION_DEG, DURATION_PER_SHAPE_MS, M3Animator, drawIndicator, getMorphedShape, setupCanvas } from '../vendor/m3-loading.js';

const root = document.documentElement;
const startup = document.querySelector('#startup-indicator .loading-shape');
let collection = document.querySelector('.collection-loader .loading-shape');
const size = 72;
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');

if (ctx) {
    setupCanvas(canvas, size);
    const animator = new M3Animator();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = null;
    let host;
    let previous;
    let clock = 1;
    animator.update(clock);

    function paint() {
        // CSS owns the continuous spin. Canvas adds only the spring rotation.
        const spin = animator.elapsed * CONSTANT_ROTATION_DEG / DURATION_PER_SHAPE_MS;
        drawIndicator(ctx, size, getMorphedShape(animator.morph), animator.rotation - spin, {
            color: getComputedStyle(host).color
        });
    }

    function tick(time) {
        // Avoid skipping the opening morph when a startup task delays a frame.
        if (previous !== undefined) clock += Math.max(0, Math.min(32, time - previous));
        previous = time;
        animator.speed = 1 / (window.RaineWebsite?.motionScale || 1);
        animator.update(clock);
        paint();
        frame = requestAnimationFrame(tick);
    }

    function refresh() {
        const target = root.classList.contains('site-starting') ? startup
            : root.classList.contains('collection-loading') ? collection : null;
        if (target !== host) {
            if (target) target.append(canvas);
            else canvas.remove();
            host = target;
        }
        if (host) paint();
        if (!host || document.hidden || root.classList.contains('reduce-motion') || reduced.matches) {
            cancelAnimationFrame(frame);
            frame = null;
            previous = undefined;
        } else if (frame === null) {
            previous = performance.now();
            frame = requestAnimationFrame(tick);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            collection = document.querySelector('.collection-loader .loading-shape');
            refresh();
        }, { once: true });
    }
    document.addEventListener('visibilitychange', refresh);
    new MutationObserver(refresh).observe(root, { attributes: true, attributeFilter: ['class'] });
    reduced.addEventListener('change', refresh);
    refresh();
}
