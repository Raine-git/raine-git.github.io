(() => {
    const el = id => document.getElementById('counter-' + id);
    const input = el('text');
    const makeSegmenter = granularity => typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter(undefined, { granularity }) : null;
    const graphemes = makeSegmenter('grapheme');
    const words = makeSegmenter('word');
    const sentences = makeSegmenter('sentence');
    let revision = 0;

    function setValue(field, value, changed) {
        if (field.textContent === value) return;
        field.textContent = value;
        field.classList.remove('counter-value-changed');
        changed.push(field);
    }

    function renderDensity(kind, frequency, total, changed) {
        const list = el(kind + '-density');
        const rows = new Map(Array.from(list.children, row => [row.firstElementChild.textContent, row]));
        for (const [label, row] of rows) {
            if (!frequency.has(label)) row.remove();
        }
        let next = list.firstElementChild;
        for (const [label, count] of [...frequency].sort((a, b) => b[1] - a[1])) {
            let row = rows.get(label);
            if (!row) {
                row = document.createElement('li');
                row.classList.add('counter-value-changed');
                const name = document.createElement('span');
                name.className = 'counter-frequency-label';
                name.textContent = label;
                const value = document.createElement('span');
                value.className = 'counter-frequency-value';
                row.append(name, value);
            }
            if (row !== next) list.insertBefore(row, next);
            next = row.nextElementSibling;
            setValue(row.lastElementChild, count.toLocaleString() + ' (' + Math.round(100 * count / total) + '%)', changed);
        }
        el(kind + '-empty').hidden = total > 0;
    }

    function update() {
        const changed = [];
        const text = input.value;
        const frequency = new Map();
        let total = 0, letters = 0, wordCount = 0, sentenceCount = 0;
        const countSpaces = el('spaces').checked;
        const countWhitespace = el('whitespace').checked;
        for (const entry of graphemes ? graphemes.segment(text) : text) {
            const character = graphemes ? entry.segment : entry;
            if (character === ' ' ? countSpaces : countWhitespace || /\S/u.test(character)) total++;
            if (/\p{L}/u.test(character)) {
                const letter = character.normalize('NFC').toLocaleUpperCase();
                frequency.set(letter, (frequency.get(letter) || 0) + 1);
                letters++;
            }
        }
        const wordFrequency = new Map();
        function countWord(word) {
            const key = word.normalize('NFC').toLocaleLowerCase();
            wordFrequency.set(key, (wordFrequency.get(key) || 0) + 1);
            wordCount++;
        }
        if (words) {
            for (const entry of words.segment(text)) if (entry.isWordLike) countWord(entry.segment);
        } else {
            for (const word of text.match(/[\p{L}\p{N}]+/gu) || []) countWord(word);
        }
        if (sentences) {
            for (const entry of sentences.segment(text)) if (entry.segment.trim()) sentenceCount++;
        } else sentenceCount = (text.match(/[^.!?\n]+/g) || []).filter(part => part.trim()).length;
        const counts = { total, words: wordCount, sentences: sentenceCount,
            paragraphs: text.trim() ? text.trim().split(/\n[^\S\n]*\n+/).length : 0,
            lines: text ? text.split('\n').length : 0 };
        for (const [id, count] of Object.entries(counts)) {
            setValue(el(id), count.toLocaleString(), changed);
        }
        const seconds = Math.ceil(wordCount * 60 / 200);
        const minutes = Math.floor(seconds / 60);
        const remainder = seconds % 60;
        const readTime = minutes ? minutes + ' min' + (remainder ? ' ' + remainder + ' s' : '') : seconds + ' s';
        setValue(el('read-time'), readTime, changed);
        renderDensity('letter', frequency, letters, changed);
        renderDensity('word', wordFrequency, wordCount, changed);
        if (changed.length) {
            void input.offsetWidth;
            for (const field of changed) field.classList.add('counter-value-changed');
        }
        el('clear').disabled = el('copy').disabled = !text;
    }

    const root = document.getElementById('character-counter');
    const side = el('side'), bottom = el('bottom');
    side.dataset.dropLabel = 'Place beside editor';
    bottom.dataset.dropLabel = 'Place below editor';
    const panels = Array.from(root.querySelectorAll('[data-density]'));
    const layout = root.querySelector('.counter-layout');
    function syncPanels() {
        for (const zone of [side, bottom]) {
            zone.classList.toggle('counter-zone-empty', !zone.querySelector('.counter-panel'));
        }
        layout.classList.toggle('counter-side-empty', side.classList.contains('counter-zone-empty'));
        for (const panel of panels) panel.classList.toggle('counter-panel-closed', !panel.querySelector('details[open]'));
    }
    const observer = new MutationObserver(syncPanels);
    for (const zone of [side, bottom]) observer.observe(zone, { childList: true });
    root.addEventListener('toggle', syncPanels, true);
    syncPanels();
    try {
        const order = JSON.parse(localStorage.getItem('counter-panel-order') || '[]');
        if (Array.isArray(order)) panels.sort((a, b) => order.indexOf(a.dataset.density) - order.indexOf(b.dataset.density));
    } catch {}
    for (const panel of panels) {
        const handle = panel.querySelector('.counter-handle');
        const key = 'counter-position-' + panel.dataset.density;
        function place(zone) {
            if (panel.parentElement !== zone) zone.append(panel);
            handle.setAttribute('aria-label', 'Move ' + panel.dataset.density + ' density ' +
                (zone === side ? 'below the editor' : 'back to the editor'));
        }
        try {
            const zone = localStorage.getItem(key) === 'bottom' ? bottom : side;
            zone.append(panel);
            place(zone);
        } catch {}
        function move(zone) {
            place(zone);
            handle.focus({ preventScroll: true });
            try {
                localStorage.setItem(key, zone === bottom ? 'bottom' : 'side');
                localStorage.setItem('counter-panel-order', JSON.stringify(Array.from(root.querySelectorAll('[data-density]'), item => item.dataset.density)));
            } catch {}
        }
        let start, preview, lastPoint, originalNext, originalZone, suppressClick = false;
        function position() {
            const { clientX, clientY } = lastPoint;
            const hit = document.elementFromPoint(clientX, clientY);
            const zone = hit?.closest('.counter-zone');
            if (!zone) return;
            const other = hit.closest('[data-density]');
            if (other === panel || (!other && zone === panel.parentElement)) return;
            if (other?.getAnimations().some(animation => animation.playState === 'running')) return;
            const previous = other?.getBoundingClientRect();
            const after = other && other.previousElementSibling === panel;
            zone.insertBefore(panel, other ? (after ? other.nextSibling : other) : null);
            if (other && !document.documentElement.classList.contains('reduce-motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
                const next = other.getBoundingClientRect();
                other.animate([{ transform: 'translate(' + (previous.left-next.left) + 'px,' + (previous.top-next.top) + 'px)' }, { transform: 'none' }],
                    { duration: 320, easing: 'cubic-bezier(.2,0,0,1)' });
            }
        }
        handle.onpointerdown = event => {
            if (!event.isPrimary || event.button !== 0) return;
            start = lastPoint = event;
            originalZone = panel.parentElement;
            originalNext = panel.nextSibling;
            suppressClick = false;
            handle.setPointerCapture(event.pointerId);
        };
        root.addEventListener('pointermove', event => {
            if (!start || event.pointerId !== start.pointerId) return;
            lastPoint = event;
            if (!preview) {
                if (Math.hypot(event.clientX-start.clientX, event.clientY-start.clientY) < 5) return;
                root.setPointerCapture(event.pointerId);
                preview = RaineWebsite.createCardDrag(panel, start);
                root.classList.add('counter-moving');
                document.documentElement.classList.add('tz-dragging');
            }
            preview.move(event);
            position();
            if (event.clientY > innerHeight - 60) window.scrollBy(0, 24);
            else if (event.clientY < 60) window.scrollBy(0, -24);
        });
        addEventListener('scroll', () => { if (preview) position(); }, { passive: true });
        function finish(event) {
            if (!start || event.pointerId !== start.pointerId) return;
            if (event.type === 'lostpointercapture' && preview && event.target !== root) return;
            start = null;
            if (!preview) return;
            suppressClick = true;
            if (event.type !== 'pointerup') originalZone.insertBefore(panel, originalNext);
            root.classList.remove('counter-moving');
            document.documentElement.classList.remove('tz-dragging');
            move(panel.parentElement);
            preview.settle(panel.getBoundingClientRect());
            preview = null;
        }
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(type, finish);
        handle.onclick = event => {
            if (!suppressClick || !event.detail) move(panel.parentElement === side ? bottom : side);
            suppressClick = false;
        };
    }

    // Observe the containers too: a panel can move without changing its own size.
    if (window.ResizeObserver && root.animate) {
        const cards = [...root.querySelectorAll('.m3-card')];
        const bounds = new Map();
        const motion = new Map();
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        function layoutBox(card) {
            let x = 0, y = 0;
            for (let node = card; node; node = node.offsetParent) {
                x += node.offsetLeft;
                y += node.offsetTop;
            }
            return { x, y, width: card.offsetWidth, height: card.offsetHeight };
        }
        function animateLayout() {
            const styles = getComputedStyle(root);
            const duration = 260 * (Number(styles.getPropertyValue('--motion-scale').trim()) || 1);
            const easing = styles.getPropertyValue('--motion-spatial').trim() || 'ease-out';
            const enabled = !reduced.matches && !document.documentElement.classList.contains('reduce-motion');
            for (const card of cards) {
                const before = bounds.get(card);
                const after = layoutBox(card);
                bounds.set(card, after);
                if (!before || !after.width || !after.height) continue;
                if (before.x === after.x && before.y === after.y &&
                    before.width === after.width && before.height === after.height) continue;
                const active = motion.get(card);
                const visual = card.getBoundingClientRect();
                active?.cancel();
                if (!enabled || card.matches('.tz-card-dropped,.tz-drag-placeholder') ||
                    (root.classList.contains('counter-moving') && card.matches('.counter-panel'))) continue;
                const natural = card.getBoundingClientRect();
                const dx = before.x - after.x + visual.left - natural.left;
                const dy = before.y - after.y + visual.top - natural.top;
                const sx = before.width / after.width * visual.width / natural.width;
                const sy = before.height / after.height * visual.height / natural.height;
                const animation = card.animate([
                    { transformOrigin: 'top left', transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')' },
                    { transformOrigin: 'top left', transform: 'none' }
                ], { duration, easing });
                motion.set(card, animation);
            }
        }
        const observer = new ResizeObserver(animateLayout);
        for (const node of [root, side, bottom, ...cards]) observer.observe(node);
    }

    const snapshot = () => ({ text: input.value, start: input.selectionStart, end: input.selectionEnd });
    const states = [snapshot()];
    let index = 0;

    function refreshEditor() {
        revision++;
        el('undo').disabled = index === 0;
        el('redo').disabled = index === states.length - 1;
        el('status').textContent = '';
        update();
    }
    function recordEdit() {
        if (states[index].text !== input.value) {
            states.splice(index + 1, states.length, snapshot());
            if (states.length > 100) states.shift();
            index = states.length - 1;
        }
        refreshEditor();
    }
    function replaceText(text) {
        states[index] = snapshot();
        input.value = text;
        recordEdit();
    }
    function step(direction) {
        const next = index + direction;
        if (!states[next]) return;
        states[index] = snapshot();
        index = next;
        const state = states[index];
        input.value = state.text;
        input.focus({ preventScroll: true });
        input.setSelectionRange(state.start, state.end);
        refreshEditor();
    }
    el('undo').onclick = () => step(-1);
    el('redo').onclick = () => step(1);
    input.addEventListener('beforeinput', event => {
        if (event.cancelable && ['historyUndo', 'historyRedo'].includes(event.inputType)) {
            event.preventDefault();
            step(event.inputType === 'historyUndo' ? -1 : 1);
        } else states[index] = snapshot();
    });
    input.addEventListener('keydown', event => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing) return;
        const key = event.key.toLowerCase();
        if (key !== 'z' && key !== 'y') return;
        event.preventDefault();
        step(key === 'y' || event.shiftKey ? 1 : -1);
    });
    input.addEventListener('input', recordEdit);
    el('spaces').onchange = el('whitespace').onchange = update;
    const edits = {
        upper: text => text.toLocaleUpperCase(),
        lower: text => text.toLocaleLowerCase(),
        title: text => text.toLocaleLowerCase().replace(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu,
            word => word.replace(/\p{L}/u, letter => letter.toLocaleUpperCase())),
        blank: text => text.split('\n').filter(line => line.trim()).join('\n'),
        trim: text => text.split('\n').map(line => line.trim()).join('\n'),
        spaces: text => text.replace(/ {2,}/g, ' ')
    };
    for (const button of root.querySelectorAll('[data-text-edit]')) {
        button.onclick = () => {
            const result = edits[button.dataset.textEdit](input.value);
            if (result === input.value) return;
            replaceText(result);
        };
    }
    el('clear').onclick = async () => {
        const confirmed = await window.RaineWebsiteUI.confirm('Clear text?', 'This will remove all the text you typed.', {
            icon: 'warning', confirmText: 'Clear', destructive: true
        });
        if (!confirmed) return;
        replaceText('');
        input.focus();
        el('status').textContent = 'Text cleared.';
    };
    el('copy').onclick = async () => {
        try {
            await navigator.clipboard.writeText(input.value);
            el('status').textContent = 'Text copied.';
        } catch {
            input.select();
            el('status').textContent = document.execCommand('copy') ? 'Text copied.' : 'Text selected. Use Copy on your device.';
        }
    };
    el('import').onclick = () => window.RaineWebsiteUI.confirm('Import file?', 'This will replace the text you typed', {
        icon: 'warning', confirmText: 'Select File',
        onConfirm: () => el('file').click()
    });
    el('file').onchange = async event => {
        const file = event.target.files[0];
        if (!file) return;
        const current = ++revision;
        event.target.value = '';
        try {
            const text = await file.text();
            if (current !== revision) return;
            replaceText(text);
            el('status').textContent = 'Imported ' + file.name;
        } catch { if (current === revision) el('status').textContent = 'Could not read this file.'; }
    };
    addEventListener('pageshow', () => {
        states[index] = snapshot();
        update();
    });
    update();
})();
