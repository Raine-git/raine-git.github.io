(function () {
    for (const input of document.querySelectorAll('input.md-switch[type="checkbox"]')) {
        let gesture;
        let suppressClick = false;

        input.addEventListener('pointerdown', event => {
            if (event.button !== 0 || !event.isPrimary || input.disabled || gesture)
                return;

            suppressClick = false;
            const travel = parseFloat(getComputedStyle(input).getPropertyValue('--switch-travel'));
            gesture = {
                id: event.pointerId,
                startX: event.clientX,
                origin: input.checked ? travel : 0,
                travel,
                dragging: false,
            };
            input.setPointerCapture(event.pointerId);
        });

        function update(event) {
            const delta = event.clientX - gesture.startX;
            if (!gesture.dragging && Math.abs(delta) < 4)
                return;

            gesture.dragging = true;
            gesture.position = Math.max(0, Math.min(gesture.travel, gesture.origin + delta));
            input.classList.add('is-dragging');
            input.style.setProperty('--switch-position', gesture.position + 'px');
            input.style.setProperty('--switch-thumb-scale', .667 + .333 * gesture.position / gesture.travel);
        }

        input.addEventListener('pointermove', event => {
            if (gesture?.id === event.pointerId && !input.disabled)
                update(event);
        });

        function finish(event) {
            if (gesture?.id !== event.pointerId)
                return;

            const dropped = event.type === 'pointerup' && !input.disabled;
            if (dropped && gesture.dragging)
                update(event);

            if (gesture.dragging) {
                suppressClick = dropped;
                // Commit the preview position before letting CSS animate the thumb to its endpoint.
                getComputedStyle(input, '::before').transform;
                input.classList.remove('is-dragging');
                input.style.removeProperty('--switch-position');
                input.style.removeProperty('--switch-thumb-scale');
                if (dropped) {
                    const checked = gesture.position >= gesture.travel / 2;
                    if (checked !== input.checked) {
                        input.checked = checked;
                        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
                        input.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            }
            gesture = undefined;
        }

        input.addEventListener('pointerup', finish);
        input.addEventListener('pointercancel', finish);
        input.addEventListener('lostpointercapture', finish);
        input.addEventListener('click', event => {
            if (suppressClick && event.detail > 0) {
                suppressClick = false;
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, true);
    }
})();
