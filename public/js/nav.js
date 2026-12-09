(function () {
    const pill = document.getElementById('floating-pill-nav');
    const toolbar = pill?.querySelector('[data-nav-toolbar]');
    const indicator = toolbar?.querySelector('.m3-nav-indicator');
    const hover = toolbar?.querySelector('.m3-nav-hover');
    const tabs = toolbar ? [...toolbar.querySelectorAll('[data-nav-tab]')] : [];
    const handoffKey = 'raine-website-nav-highlight';
    const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const consentNotice = document.getElementById('consent');
    const consentKey = 'raine-website-consent';
    const prefetchedPaths = new Set();
    let toastTimer;
    let indicatorFrame = 0;
    let handoff;
    let pointer;
    let hoveredTab;
    let gesture;
    let suppressClick = false;
    let lastScrollY = Math.max(0, scrollY);
    let lastScrollTime = 0;
    let scrollVelocity = 0;
    let isCompact = false;
    let scrolledDown = 0;
    let scrolledUp = 0;
    let scrollFramePending = false;
    const activeTab = () => toolbar?.querySelector('.m3-tab.is-active:not(.hidden)');
    const reducedMotion = () => systemMotion.matches || document.documentElement.classList.contains('reduce-motion');
    function tabRect(tab, bounds) {
        const rect = tab.getBoundingClientRect();
        return {
            x: rect.left - bounds.left - toolbar.clientLeft,
            y: rect.top - bounds.top - toolbar.clientTop,
            width: rect.width,
            height: rect.height,
        };
    }

    function tabAt(x, y, bounds = toolbar.getBoundingClientRect()) {
        if (y < bounds.top || y > bounds.bottom)
            return null;
        return tabs.find(tab => {
            const rect = tab.getBoundingClientRect();
            return rect.width && x >= rect.left && x <= rect.right;
        }) || null;
    }

    function paint(pillElement, rect) {
        pillElement.style.width = rect.width + 'px';
        pillElement.style.height = rect.height + 'px';
        pillElement.style.transform = `translate3d(${rect.x}px,${rect.y}px,0)`;
        pillElement.style.opacity = '1';
    }

    function queueIndicator() {
        if (indicator && !indicatorFrame)
            indicatorFrame = requestAnimationFrame(now => {
                indicatorFrame = 0;
                syncIndicator(now);
            });
    }

    function syncIndicator(now) {
        const bounds = toolbar.getBoundingClientRect();
        const tab = activeTab();
        const rect = tab && tabRect(tab, bounds);
        const ready = Boolean(rect?.width && bounds.width);
        toolbar.classList.toggle('nav-indicator-ready', Boolean(bounds.width && hover));

        if (ready) {
            paint(indicator, rect);
            if (handoff && !reducedMotion()) {
                indicator.animate([
                    { clipPath: 'inset(0% 50% round 999px)' },
                    { clipPath: 'inset(0% 0% round 999px)' }
                ], {
                    duration: 300 * window.RaineWebsite.motionScale,
                    easing: 'cubic-bezier(.2, 0, 0, 1)'
                });
            }
            handoff = false;
        }
        else {
            indicator.style.opacity = '0';
        }
        document.documentElement.removeAttribute('data-nav-handoff');

        if (!hover)
            return;
        const target = gesture?.dragging ? tabAt(gesture.x, gesture.y, bounds)
            : pointer && tabAt(pointer.x, pointer.y, bounds);
        if (target && target !== tab) {
            if (target !== hoveredTab) {
                const nearby = hoveredTab && Math.abs(tabs.indexOf(target) - tabs.indexOf(hoveredTab)) === 1;
                hover.classList.toggle('is-sliding', Boolean(nearby));
            }
            paint(hover, tabRect(target, bounds));
            hoveredTab = target;
        }
        else {
            hover.style.opacity = '0';
            hoveredTab = null;
        }
    }

    function takeHandoff() {
        try {
            const saved = JSON.parse(sessionStorage.getItem(handoffKey) || 'null');
            sessionStorage.removeItem(handoffKey);
            if (saved && saved.to === location.pathname + location.search
                && Date.now() - saved.at < 4000) {
                handoff = true;
            }
        }
        catch { }
    }

    function rememberHighlight(link) {
        const from = activeTab();
        if (!from || from === link || reducedMotion())
            return;
        const destination = new URL(link.href, location.href);
        if (destination.origin !== location.origin || destination.href === location.href)
            return;
        try {
            sessionStorage.setItem(handoffKey, JSON.stringify({
                to: destination.pathname + destination.search, at: Date.now(),
            }));
        }
        catch { }
    }
    function setCompact(next, speed = 0) {
        if (!pill || isCompact === next)
            return;
        // Map roughly 0 to 2 CSS pixels/ms onto a 460 to 140 ms transition.
        const duration = Math.round(Math.max(140, 460 - speed * 160));
        pill.style.setProperty('--nav-resize-duration', duration * window.RaineWebsite.motionScale + 'ms');
        isCompact = next;
        pill.classList.toggle('nav-compact', isCompact);
        queueIndicator();
    }
    function updateCompact(syncOnly = false, now = performance.now()) {
        if (!pill)
            return;
        const y = Math.max(0, scrollY);
        const delta = y - lastScrollY;
        lastScrollY = y;
        if (syncOnly) {
            lastScrollTime = 0;
            scrollVelocity = 0;
        }
        else if (delta !== 0) {
            const elapsed = now - lastScrollTime;
            const sameGesture = lastScrollTime > 0 && elapsed < 100;
            const velocity = delta / (sameGesture ? Math.max(8, elapsed) : 1000 / 60);
            scrollVelocity = sameGesture && Math.sign(velocity) === Math.sign(scrollVelocity)
                ? scrollVelocity * .55 + velocity * .45
                : velocity;
            lastScrollTime = now;
        }
        const speed = Math.abs(scrollVelocity);
        if (document.documentElement.scrollHeight <= innerHeight + 32 || y < 28) {
            setCompact(false, speed);
            scrolledDown = 0;
            scrolledUp = 0;
        }
        else if (!syncOnly) {
            if (delta > 1) {
                scrolledDown += delta;
                scrolledUp = 0;
                if (!isCompact && y > 72 && scrolledDown >= 30)
                    setCompact(true, speed);
            }
            else if (delta < -1) {
                scrolledUp -= delta;
                scrolledDown = 0;
                if (isCompact && scrolledUp >= 88)
                    setCompact(false, speed);
            }
        }
    }
    function applyAdminState(authenticated) {
        document.documentElement.classList.toggle('admin-nav-active', authenticated);
        document.body?.classList.toggle('admin-authenticated', authenticated);
        document.querySelectorAll('[data-admin-only]').forEach(element => {
            element.classList.toggle('hidden', !authenticated);
            if (authenticated) {
                element.style.display = element.matches('.site-management-pill') ? 'inline-flex' : 'flex';
            }
            else {
                element.style.display = '';
            }
            element.setAttribute('aria-hidden', authenticated ? 'false' : 'true');
        });
        queueIndicator();
    }
    async function refreshAdmin(authOverride) {
        let authenticated = authOverride;
        if (typeof authenticated !== 'boolean') {
            authenticated = false;
            try {
                if (window.RaineHostedAdmin) {
                    applyAdminState(await window.RaineHostedAdmin.checkSession());
                    return;
                }
                const response = await fetch('/api/local/session', {
                    credentials: 'same-origin',
                    cache: 'no-store',
                });
                if (response.ok)
                    authenticated = Boolean((await response.json()).authenticated);
            }
            catch { }
        }
        applyAdminState(authenticated);
    }
    function activate(event) {
        if (event?.persisted) {
            handoff = null;
            pointer = gesture = null;
            suppressClick = false;
        }
        updateCompact(true);
        queueIndicator();
        refreshAdmin();
    }
    function prefetch(link) {
        let url;
        try {
            url = new URL(link.href, location.href);
        }
        catch {
            return;
        }
        if (url.origin !== location.origin || url.pathname === location.pathname)
            return;
        if (prefetchedPaths.has(url.pathname))
            return;
        prefetchedPaths.add(url.pathname);
        const resource = document.createElement('link');
        resource.rel = 'prefetch';
        resource.href = url.href;
        document.head.appendChild(resource);
    }
    function hasConsent() {
        try {
            if (localStorage.getItem(consentKey) === '2')
                return true;
        }
        catch { }
        return /(?:^|; )gconsent=2(?:;|$)/.test(document.cookie);
    }
    window.RaineWebsite.hasDeviceNotice = hasConsent;
    function dismissConsent() {
        try {
            localStorage.setItem(consentKey, '2');
        }
        catch { }
        document.cookie = 'gconsent=2; Max-Age=31536000; SameSite=Lax; Path=/';
        document.dispatchEvent(new Event('raine-website:notice-accepted'));
        consentNotice?.classList.remove('show');
        setTimeout(() => consentNotice?.classList.add('hidden'), 250);
    }
    function toast(message) {
        let snackbar = document.getElementById('snackbar');
        if (!snackbar) {
            snackbar = document.createElement('div');
            snackbar.id = 'snackbar';
            snackbar.setAttribute('role', 'status');
            document.body.appendChild(snackbar);
        }
        snackbar.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">info</span><span></span>';
        snackbar.lastChild.textContent = message;
        requestAnimationFrame(() => snackbar.classList.add('show'));
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => snackbar.classList.remove('show'), 3200);
    }
    function roundGroups() {
        document.querySelectorAll('.m3-group').forEach(group => {
            const children = [...group.children];
            children.forEach((child, index) => {
                let position = 'middle';
                if (children.length === 1)
                    position = 'only';
                else if (index === 0)
                    position = 'first';
                else if (index === children.length - 1)
                    position = 'last';
                child.dataset.pos = position;
            });
        });
    }
    if (toolbar && indicator) {
        takeHandoff();
        queueIndicator();
        if (typeof ResizeObserver === 'function') {
            const observer = new ResizeObserver(() => syncIndicator(performance.now()));
            observer.observe(toolbar);
            tabs.forEach(tab => observer.observe(tab));
        }

        addEventListener('pagehide', () => {
            handoff = null;
            pointer = gesture = null;
            syncIndicator(performance.now());
        });

        function moveHover(event) {
            if (event.pointerType === 'touch')
                return;
            pointer = { x: event.clientX, y: event.clientY };
            queueIndicator();
        }

        toolbar.addEventListener('pointerenter', moveHover);
        toolbar.addEventListener('pointermove', moveHover);
        toolbar.addEventListener('pointerleave', () => {
            pointer = null;
            queueIndicator();
        });
        toolbar.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                return;
            suppressClick = false;
            if (event.pointerType === 'touch') {
                pointer = null;
                queueIndicator();
            }
            if (event.target.closest('[data-nav-tab]')) {
                gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
            }
        });
        toolbar.addEventListener('dragstart', event => {
            if (gesture)
                event.preventDefault();
        });
        addEventListener('pointermove', event => {
            if (gesture?.id !== event.pointerId)
                return;
            if (!gesture.dragging) {
                const dx = Math.abs(event.clientX - gesture.x);
                const dy = Math.abs(event.clientY - gesture.y);
                if (dx < 8 || dx < dy)
                    return;
                gesture.dragging = true;
                toolbar.setPointerCapture(event.pointerId);
            }
            gesture.x = event.clientX;
            gesture.y = event.clientY;
            queueIndicator();
        }, { passive: true });

        function endGesture(event) {
            if (gesture?.id !== event.pointerId)
                return;
            const dropped = event.type === 'pointerup' && gesture.dragging;
            gesture = null;
            queueIndicator();
            if (dropped) {
                suppressClick = true;
                // Use the normal link path so the destination still receives the page transition.
                tabAt(event.clientX, event.clientY)?.click();
            }
        }

        addEventListener('pointerup', endGesture);
        addEventListener('pointercancel', endGesture);
        toolbar.addEventListener('lostpointercapture', endGesture);
        toolbar.addEventListener('click', event => {
            if (suppressClick && event.detail > 0) {
                suppressClick = false;
                event.preventDefault();
                event.stopImmediatePropagation();
                return;
            }
            const tab = event.target.closest('[data-nav-tab]');
            if (tab && !event.defaultPrevented && event.button === 0
                && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                rememberHighlight(tab);
            }
        }, true);
    }
    window.RaineWebsite.toast = toast;
    window.RaineWebsite.copy = (text, message) => navigator.clipboard.writeText(text).then(() => RaineWebsite.toast(message || 'Copied'), () => RaineWebsite.toast('Copy failed'));
    window.RaineWebsite.roundGroups = roundGroups;
    roundGroups();
    addEventListener('scroll', () => {
        if (scrollFramePending)
            return;
        scrollFramePending = true;
        requestAnimationFrame(now => {
            scrollFramePending = false;
            updateCompact(false, now);
        });
    }, { passive: true });
    addEventListener('resize', () => {
        updateCompact(true);
        queueIndicator();
    });
    addEventListener('pageshow', activate);
    if (document.readyState === 'complete')
        activate();
    document.addEventListener('raine-website:admin-session', event => refreshAdmin(Boolean(event.detail?.authenticated)));
    document.addEventListener('pointerover', event => {
        const link = event.target.closest('a[href]');
        if (link)
            prefetch(link);
    }, { passive: true });
    if ('requestIdleCallback' in window) {
        requestIdleCallback(() => {
            toolbar?.querySelectorAll('[data-nav-tab]:not(.hidden)').forEach(prefetch);
        }, { timeout: 1800 });
    }
    if (consentNotice && !hasConsent()) {
        consentNotice.classList.remove('hidden');
        requestAnimationFrame(() => consentNotice.classList.add('show'));
    }
    const privacyDialog = document.getElementById('consent-details');
    document.getElementById('consent-more')?.addEventListener('click', () => privacyDialog.showModal());
    privacyDialog?.addEventListener('click', event => {
        if (event.target !== privacyDialog) return;
        const box = privacyDialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) privacyDialog.close();
    });
    document.getElementById('consent-ok')?.addEventListener('click', dismissConsent);
})();
