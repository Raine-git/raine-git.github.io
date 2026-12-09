/* Material-style in-site alerts, confirmations, prompt, and accessible tooltips. */
(function () {
    var ui = {}, active = null, originalFocus = null;
    var host = document.createElement('div');
    host.id = 'raine-website-dialog-root';
    host.setAttribute('aria-live', 'off');
    (document.body || document.documentElement).appendChild(host);
    var esc = function (s) {
        return String(s || '').replace(/[&<>"']/g, function (c) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[c];
        });
    };
    function dialog(cfg) {
        if (active)
            active(false, true);
        return new Promise(function (resolve) {
            var done = false;
            originalFocus = document.activeElement;
            function finish(value, immediate) {
                if (done)
                    return;
                done = true;
                var complete = function () {
                    host.innerHTML = '';
                    document.documentElement.classList.remove('raine-website-dialog-open');
                    document.removeEventListener('keydown', onKey);
                    active = null;
                    if (originalFocus && originalFocus.focus)
                        originalFocus.focus();
                    resolve(value);
                };
                var scrim = host.querySelector('.raine-website-dialog-scrim');
                if (!immediate && scrim && !document.documentElement.classList.contains('reduce-motion')) {
                    scrim.classList.add('is-closing');
                    setTimeout(complete, 170);
                }
                else
                    complete();
            }
            active = finish;
            document.documentElement.classList.add('raine-website-dialog-open');
            var input = cfg.input ? '<label class="md3-field raine-website-dialog-input"><span class="md3-field-label">' + esc(cfg.label || 'Value') + '</span><input id="raine-website-dialog-value" class="field" value="' + esc(cfg.value || '') + '" /></label>' : '';
            host.innerHTML = '<div class="raine-website-dialog-scrim" data-dialog-dismiss><section class="raine-website-dialog-surface" role="dialog" aria-modal="true" aria-labelledby="raine-website-dialog-title" aria-describedby="raine-website-dialog-message"><span class="material-symbols-rounded raine-website-dialog-symbol">' + esc(cfg.icon || 'info') + '</span><h2 id="raine-website-dialog-title">' + esc(cfg.title || 'Information') + '</h2><p id="raine-website-dialog-message">' + esc(cfg.message || '') + '</p>' + input + '<div class="raine-website-dialog-actions">' + (cfg.dismissible !== false ? '<button type="button" data-dialog-cancel class="' + (cfg.criticalCancel ? 'raine-website-danger' : '') + '">' + esc(cfg.cancelText || 'Cancel') + '</button>' : '') + '<button type="button" data-dialog-confirm class="' + (cfg.destructive ? 'raine-website-danger' : '') + '">' + esc(cfg.confirmText || 'OK') + '</button></div></section></div>';
            host.querySelector('[data-dialog-dismiss]').addEventListener('click', function (e) {
                if (e.target === this)
                    finish(false);
            });
            host.querySelector('[data-dialog-cancel]')?.addEventListener('click', function () { finish(false); });
            host.querySelector('[data-dialog-confirm]').addEventListener('click', function () {
                if (done) return;
                cfg.onConfirm?.();
                finish(cfg.input ? host.querySelector('#raine-website-dialog-value').value : true);
            });
            function onKey(e) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    finish(false);
                }
                else if (e.key === 'Enter' && !e.shiftKey && e.target.tagName !== 'TEXTAREA') {
                    e.preventDefault();
                    finish(cfg.input ? host.querySelector('#raine-website-dialog-value').value : true);
                }
            }
            document.addEventListener('keydown', onKey);
            requestAnimationFrame(function () {
                (host.querySelector('#raine-website-dialog-value') || host.querySelector('[data-dialog-confirm]')).focus();
            });
        });
    }
    ui.confirm = function (title, message, options) {
        return dialog(Object.assign({
            title: title,
            message: message,
            icon: 'help'
        }, options || {}));
    };
    ui.info = function (title, message) {
        return dialog({
            title: title,
            message: message,
            icon: 'info',
            confirmText: 'Got it',
            dismissible: false
        });
    };
    ui.prompt = function (title, value, options) {
        var o = options || {};
        return dialog({
            title: title,
            message: o.message || '',
            icon: o.icon || 'edit',
            input: true,
            label: o.label || 'Value',
            value: value || '',
            confirmText: o.confirmText || 'OK'
        });
    };
    ui.menuExitTime = () => document.documentElement.classList.contains('reduce-motion') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160 * (window.RaineWebsite.motionScale || 1);
    window.RaineWebsiteUI = ui;
    var tip = document.createElement('div');
    tip.id = 'raine-website-tooltip';
    tip.setAttribute('role', 'tooltip');
    tip.inert = true;
    document.body.appendChild(tip);
    const controls = 'button,a[href],input,select,textarea,[role="button"],[role="switch"],[tabindex]';
    const labelledControls = controls.split(',').map(selector => selector + '[aria-label]').join(',');
    function migrateTitle(node) {
        if (!(node instanceof HTMLElement) || !node.hasAttribute('title')) return;
        const title = node.title;
        node.removeAttribute('title');
        if (!title) return;
        node.dataset.tooltipTitle = title;
        if (node.matches(controls) && !node.hasAttribute('aria-label') && !node.hasAttribute('aria-labelledby')) {
            const text = node.cloneNode(true);
            text.querySelectorAll('.material-symbols-rounded,[aria-hidden="true"]').forEach(icon => icon.remove());
            if (!text.textContent.trim()) node.setAttribute('aria-label', title);
        }
    }
    function migrateTree(node) {
        if (node.nodeType !== 1) return;
        migrateTitle(node);
        node.querySelectorAll('[title]').forEach(migrateTitle);
    }
    migrateTree(document.body);
    new MutationObserver(records => {
        for (const record of records) {
            if (record.type === 'attributes') migrateTitle(record.target);
            else record.addedNodes.forEach(migrateTree);
        }
        if (anchor && !anchor.isConnected) dismiss();
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    function targetFor(node) {
        return node.closest('[data-lock-pref][data-tooltip]') ||
            node.closest('[data-tooltip],[data-tooltip-title],' + labelledControls);
    }
    let anchor;
    function unlink() {
        if (!anchor) return;
        const ids = (anchor.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== tip.id);
        if (ids.length) anchor.setAttribute('aria-describedby', ids.join(' '));
        else anchor.removeAttribute('aria-describedby');
        anchor = null;
    }
    let owner;
    let hideTimer;
    const destinations = { boldText: 'bold-text', reduceMotion: 'reduce-motion' };
    function dismiss() {
        clearTimeout(hideTimer);
        clearTimeout(tipTimer);
        tip.classList.remove('show');
        tip.inert = true;
        owner = null;
        unlink();
    }
    function leave(event) {
        if (event.type === 'pointerout' && event.pointerType === 'touch') return;
        if (anchor && event.relatedTarget instanceof Element && targetFor(event.relatedTarget) === anchor) return;
        clearTimeout(tipTimer);
        if (owner && (tip.contains(event.relatedTarget) || owner.contains(event.relatedTarget))) return;
        clearTimeout(hideTimer);
        if (owner) hideTimer = setTimeout(dismiss, 450);
        else dismiss();
    }
    var tipTimer;
    let mousePoint = null;
    function rememberPointer(event) {
        mousePoint = event.pointerType === 'mouse' ? { x: event.clientX, y: event.clientY } : null;
    }
    function positionAtMouse() {
        const { x, y } = mousePoint;
        const above = y - tip.offsetHeight - 12;
        tip.style.top = (above >= 8 ? above : Math.max(8, Math.min(y + 12, innerHeight - tip.offsetHeight - 8))) + 'px';
        tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x - tip.offsetWidth / 2)) + 'px';
    }
    document.addEventListener('pointermove', rememberPointer, { passive: true });
    function showTip(target, useMouse = false) {
        if (target && target === anchor) { clearTimeout(hideTimer); return; }
        if (!target || !target.isConnected)
            return;
        var label = target.getAttribute('data-tooltip') || target.dataset.tooltipTitle || target.getAttribute('aria-label');
        if (!label)
            return;
        clearTimeout(hideTimer);
        const destination = destinations[target.dataset.lockPref];
        owner = destination ? target : null;
        unlink();
        anchor = target;
        const descriptions = target.getAttribute('aria-describedby');
        target.setAttribute('aria-describedby', descriptions ? descriptions + ' ' + tip.id : tip.id);
        tip.textContent = label;
        tip.classList.toggle('actionable', Boolean(owner));
        tip.setAttribute('role', owner ? 'group' : 'tooltip');
        if (owner) {
            const link = document.createElement('a');
            link.href = RaineWebsite.url('/settings/accessibility/#' + destination);
            link.textContent = 'Take me there';
            tip.appendChild(link);
        }
        tip.inert = false;
        tip.classList.add('show');
        if (useMouse && mousePoint) {
            positionAtMouse();
            return;
        }
        var r = target.getBoundingClientRect(), w = tip.offsetWidth, top = r.top - tip.offsetHeight - 8;
        tip.style.top = (top > 8 ? top : r.bottom + 9) + 'px';
        tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    }
    document.addEventListener('click', function (event) {
        const card = event.target.closest('[data-lock-pref][data-tooltip]');
        clearTimeout(tipTimer);
        if (card) {
            if (event.pointerType) rememberPointer(event);
            showTip(card, event.detail > 0);
        }
        else if (!tip.contains(event.target)) dismiss();
    });
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Tab' && !event.shiftKey && owner === event.target) {
            event.preventDefault();
            tip.querySelector('a').focus();
        }
        if (event.key === 'Escape') {
            if (tip.contains(document.activeElement)) owner?.focus();
            dismiss();
        }
    });
    document.addEventListener('pointerover', function (e) {
        if (tip.contains(e.target) || owner?.contains(e.target)) { clearTimeout(hideTimer); return; }
        if (e.pointerType === 'touch') return;
        rememberPointer(e);
        var t = targetFor(e.target);
        if (!t || t === anchor || t === document.body)
            return;
        clearTimeout(tipTimer);
        tipTimer = setTimeout(function () { showTip(t, e.pointerType === 'mouse'); }, 540);
    }, { passive: true });
    document.addEventListener('pointerout', leave, { passive: true });
    document.addEventListener('focusin', function (e) {
        if (tip.contains(e.target)) { clearTimeout(hideTimer); return; }
        var t = targetFor(e.target);
        if (t) {
            clearTimeout(tipTimer);
            showTip(t);
        }
    });
    let touch;
    let held;
    document.addEventListener('pointerdown', event => {
        held = null;
        if (event.pointerType !== 'touch') return;
        const target = targetFor(event.target);
        if (!target) return;
        touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
        clearTimeout(tipTimer);
        tipTimer = setTimeout(() => { held = target; showTip(target); }, 550);
    }, { passive: true });
    function cancelTouch() {
        touch = null;
        clearTimeout(tipTimer);
    }
    document.addEventListener('pointermove', event => {
        if (touch?.id === event.pointerId && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 10) cancelTouch();
    }, { passive: true });
    document.addEventListener('pointerup', () => {
        if (!touch) return;
        cancelTouch();
        if (held && !owner) hideTimer = setTimeout(dismiss, 1800);
    });
    document.addEventListener('pointercancel', cancelTouch);
    document.addEventListener('click', event => {
        if (!held || !held.contains(event.target) || !event.detail) return;
        held = null;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);
    document.addEventListener('focusout', leave);
    addEventListener('pagehide', dismiss);
    addEventListener('scroll', dismiss, { passive: true });
})();
