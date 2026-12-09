import { M3Animator, drawIndicator, getMorphedShape, setupCanvas } from '../vendor/m3-loading.js';

const host = document.querySelector('.loading-shape');
const root = document.documentElement;
if (host && root.classList.contains('collection-loading')) {
    const canvas = document.createElement('canvas');
    const size = 48;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        setupCanvas(canvas, size);
        const animator = new M3Animator();
        animator.speed = 1 / (window.RaineWebsite?.motionScale || 1);
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        function draw(time) {
            if (!root.classList.contains('collection-loading') || !host.isConnected) return;
            const animate = !root.classList.contains('reduce-motion') && !reduced.matches;
            if (animate) animator.update(time);
            drawIndicator(ctx, size, getMorphedShape(animator.morph), animator.rotation, {
                color: getComputedStyle(host).color
            });
            if (animate) requestAnimationFrame(draw);
        }
        host.append(canvas);
        host.classList.add('has-canvas');
        draw(performance.now());
    }
}
