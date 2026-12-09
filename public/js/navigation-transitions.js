(function () {
    const pendingKey = 'raine-website-nav-pending';
    function savePending(to, direction) {
        try {
            sessionStorage.setItem(pendingKey, JSON.stringify({ to, direction, at: Date.now() }));
        }
        catch { }
    }
    function isPrimaryClick(event) {
        return !event.defaultPrevented && event.button === 0
            && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    }
    function rememberLink(link, direction) {
        let url;
        try {
            url = new URL(link.href, location.href);
        }
        catch {
            return;
        }
        if (url.origin === location.origin && url.href !== location.href) {
            savePending(url.pathname + url.search, direction);
        }
    }
    document.addEventListener('click', event => {
        if (!isPrimaryClick(event))
            return;
        const tab = event.target.closest('#floating-pill-nav [data-nav-toolbar] [data-nav-tab]');
        if (!tab || tab.classList.contains('hidden'))
            return;
        const toolbar = tab.closest('[data-nav-toolbar]');
        const tabs = [...toolbar.querySelectorAll('[data-nav-tab]:not(.hidden)')];
        const active = toolbar.querySelector('.m3-tab.is-active:not(.hidden)');
        const currentIndex = tabs.indexOf(active);
        const targetIndex = tabs.indexOf(tab);
        rememberLink(tab, currentIndex >= 0 && targetIndex > currentIndex ? 'right' : 'left');
    });
    document.addEventListener('click', event => {
        if (!isPrimaryClick(event))
            return;
        const link = event.target.closest('a[href]');
        if (!link || link.closest('[data-nav-toolbar]') || link.id === 'back-btn')
            return;
        if (link.target === '_blank' || link.hasAttribute('download'))
            return;
        rememberLink(link, 'left');
    }, { capture: true });
    const root = document.documentElement;
    const historyIndexKey = 'raine-website-nav-index';
    const initialNavigationType = performance.getEntriesByType?.('navigation')?.[0]?.type;
    let activePageAnimation = null;
    let pendingFrame = 0;

    function isReducedMotion() {
        try {
            return root.classList.contains('reduce-motion')
                || matchMedia('(prefers-reduced-motion: reduce)').matches;
        }
        catch {
            return root.classList.contains('reduce-motion');
        }
    }

    function clearPageEnterState(content = document.querySelector('.page-enter')) {
        if (pendingFrame) {
            cancelAnimationFrame(pendingFrame);
            pendingFrame = 0;
        }
        if (activePageAnimation) {
            activePageAnimation.cancel();
            activePageAnimation = null;
        }
        if (content) {
            content.style.removeProperty('opacity');
            content.style.removeProperty('transform');
        }
        delete root.dataset.navDirection;
        delete root.dataset.navHistory;
        delete root.dataset.navAnimating;
    }

    function replayRestoredAnimation(forward) {
        const content = document.querySelector('.page-enter');
        clearPageEnterState(content);
        if (!content || isReducedMotion())
            return;

        const direction = forward ? 'left' : 'right';
        const startX = forward ? '1.5rem' : '-1.5rem';
        const startOpacity = content.classList.contains('collection-page') ? 1 : 0.65;

        if (typeof content.animate !== 'function') {
            void content.offsetWidth;
            pendingFrame = requestAnimationFrame(() => {
                pendingFrame = 0;
                if (!isReducedMotion())
                    root.dataset.navHistory = direction;
            });
            return;
        }

        // Hold the starting frame immediately on restore so Safari iOS does not
        // flash the settled layout before starting a fresh compositor animation.
        root.dataset.navAnimating = direction;
        content.style.opacity = String(startOpacity);
        content.style.transform = `translate3d(${startX}, 0, 0)`;

        pendingFrame = requestAnimationFrame(() => {
            pendingFrame = 0;
            content.style.removeProperty('opacity');
            content.style.removeProperty('transform');
            if (isReducedMotion()) {
                delete root.dataset.navAnimating;
                return;
            }
            const scale = Number(window.RaineWebsite?.motionScale);
            const duration = Math.round(340 * (Number.isFinite(scale) && scale > 0 ? scale : 1));
            const easing = root.dataset.motionScheme === 'standard'
                ? 'cubic-bezier(.2, 0, 0, 1)'
                : 'cubic-bezier(.22, 1.18, .42, 1)';
            const animation = content.animate([
                { opacity: startOpacity, transform: `translate3d(${startX}, 0, 0)` },
                { opacity: 1, transform: 'translate3d(0, 0, 0)' }
            ], {
                duration,
                easing,
                fill: 'backwards'
            });
            activePageAnimation = animation;
            const finish = () => {
                if (activePageAnimation === animation)
                    activePageAnimation = null;
                delete root.dataset.navAnimating;
            };
            animation.onfinish = finish;
            animation.oncancel = finish;
        });
    }

    // The Navigation API provides direction where available. Store an entry index
    // for older browsers, including ones that restore documents from their cache.
    addEventListener('pagehide', () => {
        clearPageEnterState();
        try {
            const index = history.state?.[historyIndexKey];
            if (Number.isInteger(index))
                sessionStorage.setItem(historyIndexKey, String(index));
        }
        catch { }
    });
    function applyHistoryDirection(restored) {
        const activation = window.navigation?.activation;
        const traversed = restored || activation?.navigationType === 'traverse'
            || initialNavigationType === 'back_forward';
        let index;
        let previous;
        try {
            const saved = sessionStorage.getItem(historyIndexKey);
            previous = saved === null ? undefined : Number(saved);
            index = history.state?.[historyIndexKey];
            if (!Number.isInteger(index)) {
                index = Number.isInteger(previous) ? previous + (traversed ? -1 : 1) : 0;
                const baseState = history.state && typeof history.state === 'object' ? history.state : {};
                history.replaceState({ ...baseState, [historyIndexKey]: index }, '');
            }
        }
        catch { }
        if (!traversed)
            return;
        const from = activation?.from?.index;
        const to = activation?.entry?.index;
        const forward = !restored && from >= 0 && to >= 0 && from !== to
            ? to > from
            : Number.isInteger(index) && Number.isInteger(previous) && index > previous;
        if (restored) {
            replayRestoredAnimation(forward);
            return;
        }
        root.dataset.navHistory = forward ? 'left' : 'right';
        delete root.dataset.navDirection;
    }
    // Fresh history loads can paint before pageshow, especially on image-heavy pages.
    applyHistoryDirection(false);
    addEventListener('pageshow', event => {
        if (event.persisted)
            applyHistoryDirection(true);
    });
    const finishCssPageEnter = event => {
        if (!event.animationName?.startsWith('page-enter-') || !event.target?.classList?.contains('page-enter'))
            return;
        delete root.dataset.navDirection;
        delete root.dataset.navHistory;
    };
    document.addEventListener('animationend', finishCssPageEnter);
    document.addEventListener('animationcancel', finishCssPageEnter);
    window.goBack = function () {
        try {
            const sameSiteReferrer = document.referrer
                && new URL(document.referrer).origin === location.origin;
            if (history.length > 1 && sameSiteReferrer) {
                sessionStorage.removeItem(pendingKey);
                history.back();
                return false;
            }
        }
        catch { }
        const fallback = document.getElementById('back-btn');
        if (fallback) {
            const url = new URL(fallback.href);
            if (url.origin === location.origin)
                savePending(url.pathname + url.search, 'right');
        }
        return true;
    };
})();
