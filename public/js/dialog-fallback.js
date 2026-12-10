/* Safari 15.0–15.3 needs a modal surface for the site's native dialogs. */
(() => {
    if (typeof document.createElement('dialog').showModal === 'function') return;
    const stack = [];
    const controls = 'a[href], button, input, select, textarea, [tabindex]';
    function focusable(dialog) {
        return Array.from(dialog.querySelectorAll(controls)).filter(el =>
            el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
    }
    for (const dialog of document.querySelectorAll('dialog')) {
        let layer, marker, opener;
        Object.defineProperty(dialog, 'open', { get: () => dialog.hasAttribute('open') });
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.showModal = () => {
            if (dialog.open) return;
            opener = document.activeElement;
            marker = document.createComment('dialog');
            dialog.before(marker);
            layer = document.createElement('div');
            layer.className = 'legacy-dialog-layer';
            document.body.append(layer);
            layer.append(dialog);
            layer.addEventListener('click', e => {
                if (e.target === layer) dialog.dispatchEvent(new MouseEvent('click', {
                    bubbles: true, clientX: e.clientX, clientY: e.clientY
                }));
            });
            dialog.setAttribute('open', '');
            dialog.tabIndex = -1;
            stack.push(dialog);
            (dialog.querySelector('[autofocus]') || focusable(dialog)[0] || dialog).focus();
        };
        dialog.close = () => {
            if (!dialog.open) return;
            dialog.removeAttribute('open');
            stack.splice(stack.indexOf(dialog), 1);
            marker.replaceWith(dialog);
            layer.remove();
            if (!stack.length || stack[stack.length - 1].contains(opener)) opener?.focus();
            dialog.dispatchEvent(new Event('close'));
        };
    }
    document.addEventListener('submit', e => {
        const dialog = stack[stack.length - 1];
        if (e.defaultPrevented || e.target.getAttribute('method') !== 'dialog' || !dialog?.contains(e.target)) return;
        e.preventDefault();
        dialog.close();
    });
    document.addEventListener('focusin', e => {
        const dialog = stack[stack.length - 1];
        if (dialog && !dialog.contains(e.target)) (focusable(dialog)[0] || dialog).focus();
    });
    document.addEventListener('keydown', e => {
        const dialog = stack[stack.length - 1];
        if (!dialog) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
        } else if (e.key === 'Tab') {
            const items = focusable(dialog);
            const first = items[0], last = items[items.length - 1];
            if (!items.length || (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
                e.preventDefault();
                (e.shiftKey ? last : first)?.focus();
            }
        }
    });
})();
