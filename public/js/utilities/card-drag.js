window.RaineWebsite.createCardDrag = function (card, event) {
    let dragOffsetX, dragOffsetY, lastDragX, lastDragAt;
    function createGhost(card, e) {
        var r = card.getBoundingClientRect(), g = card.cloneNode(true);
        g.removeAttribute('data-zone');
        g.removeAttribute('id');
        g.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
        g.inert = true;
        g.setAttribute('aria-hidden', 'true');
        ['tz-card-enter', 'tz-card-leave', 'tz-card-dropped', 'tz-drag-placeholder'].forEach(function (c) { g.classList.remove(c); });
        g.style.animation = 'none';
        g.classList.add('tz-drag-ghost');
        g.querySelectorAll('button,input').forEach(function (x) { x.tabIndex = -1; });
        g.style.width = r.width + 'px';
        g.style.height = r.height + 'px';
        g.style.left = r.left + 'px';
        g.style.top = r.top + 'px';
        document.body.appendChild(g);
        dragOffsetX = e.clientX - r.left;
        dragOffsetY = e.clientY - r.top;
        lastDragX = e.clientX;
        lastDragAt = performance.now();
        requestAnimationFrame(function () { g.classList.add('is-active'); });
        return g;
    }
    function moveGhost(e) {
        if (!dragGhost)
            return;
        var now = performance.now(), dt = Math.max(8, now - lastDragAt), vx = (e.clientX - lastDragX) / dt;
        lastDragX = e.clientX;
        lastDragAt = now;
        var tilt = Math.max(-4.5, Math.min(4.5, vx * 22));
        dragGhost.style.left = (e.clientX - dragOffsetX) + 'px';
        dragGhost.style.top = (e.clientY - dragOffsetY) + 'px';
        dragGhost.style.transform = 'rotate(' + tilt + 'deg) scale(1.018)';
    }
    const dragGhost = createGhost(card, event);
    moveGhost(event);
    card.classList.add('tz-drag-placeholder');
    function settle(target) {
        const g = dragGhost;
        var reveal = function () {
            if (g)
                g.remove();
            card.classList.remove('tz-drag-placeholder');
            card.classList.add('tz-card-dropped');
            setTimeout(function () {
                card.classList.remove('tz-card-dropped');
            }, 240);
        };
        if (!g) {
            reveal();
            return;
        }
        var current = g.getBoundingClientRect(), startLeft = parseFloat(g.style.left) || current.left, startTop = parseFloat(g.style.top) || current.top;
        if (document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches || !g.animate) {
            reveal();
            return;
        }
        g.classList.remove('is-active');
        var finished = false, done = function () {
            if (finished)
                return;
            finished = true;
            reveal();
        };
        g.animate([
            {
                left: startLeft + 'px',
                top: startTop + 'px',
                width: g.offsetWidth + 'px',
                height: g.offsetHeight + 'px',
                transform: getComputedStyle(g).transform,
                opacity: .8
            },
            {
                left: target.left + 'px',
                top: target.top + 'px',
                width: target.width + 'px',
                height: target.height + 'px',
                transform: 'rotate(0deg) scale(1)',
                opacity: .96,
                offset: .84
            },
            {
                left: target.left + 'px',
                top: target.top + 'px',
                width: target.width + 'px',
                height: target.height + 'px',
                transform: 'rotate(0deg) scale(1)',
                opacity: 0
            }
        ], { duration: 330, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' }).finished.then(done).catch(done);
    }
    return { move: moveGhost, settle };
};
