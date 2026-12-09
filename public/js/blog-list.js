(async function () {
    if (window.articlePageReady) await window.articlePageReady;
    const byId = id => document.getElementById(id);
    const calendarElement = byId('blog-calendar');
    if (!calendarElement || (window.articlePageReady && !document.querySelector('[data-blog-card]')))
        return;

    const calendar = createRaineWebsiteCalendar(calendarElement);
    const filters = byId('blog-filters');
    const surface = filters.querySelector('.blog-filters-surface');
    let exit;
    function closeFilters() {
        if (exit) return;
        const duration = RaineWebsiteUI.menuExitTime();
        if (!duration) return filters.close();
        exit = surface.animate([{ opacity: 1, translate: '0' }, { opacity: 0, translate: '0 10px' }],
            { duration, easing: 'ease-in' });
        exit.finished.then(() => { filters.close(); exit = null; });
    }
    byId('blog-filters-open').addEventListener('click', () => {
        filters.showModal();
        if (RaineWebsiteUI.menuExitTime()) surface.animate([{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0' }],
            { duration: 220 * RaineWebsite.motionScale, easing: getComputedStyle(surface).getPropertyValue('--motion-spatial').trim() });
    });
    filters.addEventListener('click', event => {
        if (event.target === filters) closeFilters();
    });
    for (const eventName of ['cancel', 'submit']) filters.addEventListener(eventName, event => {
        event.preventDefault();
        closeFilters();
    });
    filters.addEventListener('close', () => calendar.close());
    filters.querySelector('.blog-filters-surface').addEventListener('scroll', () => calendar.close(), { passive: true });
    const list = byId('blog-list');
    const results = list.parentElement;
    const count = byId('blog-count');
    const empty = byId('blog-filter-empty');
    const defaults = { tag: '', length: '', image: 'all', order: 'newest', dateMode: '' };
    const selection = { ...defaults };
    const filterButtons = [...document.querySelectorAll('[data-blog-filter] > button')];
    const dates = { start: '', end: '' };
    const dateFields = [...document.querySelectorAll('[data-blog-date]')];
    const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
    const cards = [...list.querySelectorAll('[data-blog-card]')].map(element => {
        const { tags, readMinutes, posted, image } = element.dataset;
        const minutes = Number(readMinutes);
        const readLength = minutes <= 5 ? 'short' : minutes <= 15 ? 'medium' : minutes <= 30 ? 'long' : 'rant';
        return { element, tags: JSON.parse(tags), readLength, posted: /^\d{4}-\d{2}-\d{2}$/.test(posted) ? posted : '', image };
    });
    let currentOrder = 'newest';
    let fadeOut, fadeIn;

    function apply(animate = false) {
        for (const button of filterButtons) {
            const selected = button.dataset.blogValue === selection[button.parentElement.dataset.blogFilter];
            button.classList.toggle('is-selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        }

        const mode = selection.dateMode;
        const { start, end } = dates;
        const invalidRange = mode === 'between' && start && end && start > end;
        byId('blog-start-field').hidden = !mode;
        byId('blog-end-field').hidden = mode !== 'between';
        byId('blog-start-label').textContent = mode === 'between' ? 'Start date' : 'Date';
        byId('blog-date-error').hidden = !invalidRange;

        const root = document.documentElement;
        if (!animate || !results.animate || root.classList.contains('collection-loading')
            || root.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            fadeOut?.cancel();
            fadeIn?.cancel();
            fadeOut = fadeIn = null;
            renderResults();
            return;
        }
        // Rapid changes share the current fade-out. Render the latest selection when it finishes.
        if (fadeOut)
            return;
        const opacity = fadeIn ? Number(getComputedStyle(results).opacity) : 1;
        fadeIn?.cancel();
        const outgoing = results.animate([{ opacity }, { opacity: 0 }], { duration: 130 * window.RaineWebsite.motionScale, easing: 'ease-in', fill: 'forwards' });
        fadeOut = outgoing;
        outgoing.finished.then(() => {
            if (fadeOut !== outgoing)
                return;
            renderResults();
            outgoing.cancel();
            fadeOut = null;
            fadeIn = results.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 * window.RaineWebsite.motionScale, easing: 'ease-out' });
            const incoming = fadeIn;
            incoming.finished.then(() => {
                if (fadeIn === incoming)
                    fadeIn = null;
            }, () => {});
        }, () => {});
    }

    function renderResults() {
        const { tag, length, image, order, dateMode: mode } = selection;
        const { start, end } = dates;
        if (currentOrder !== order) {
            currentOrder = order;
            const sorted = [...cards].sort((a, b) => {
                if (!a.posted || !b.posted)
                    return Number(Boolean(b.posted)) - Number(Boolean(a.posted));
                return currentOrder === 'oldest' ? a.posted.localeCompare(b.posted) : b.posted.localeCompare(a.posted);
            });
            list.append(...sorted.map(card => card.element));
        }

        function matchesDate(posted) {
            if (!mode || !start || (mode === 'between' && (!end || start > end)))
                return true;
            if (!posted)
                return false;
            if (mode === 'before')
                return posted < start;
            if (mode === 'after')
                return posted > start;
            return posted >= start && posted <= end;
        }

        let shown = 0;
        for (const card of cards) {
            const visible = (!tag || card.tags.includes(tag))
                && (!length || card.readLength === length)
                && (image === 'all' || card.image === image)
                && matchesDate(card.posted);
            card.element.hidden = !visible;
            shown += Number(visible);
        }
        count.textContent = shown + (shown === 1 ? ' Article' : ' Articles');
        empty.classList.toggle('hidden', shown > 0);
    }

    function updateTagLink() {
        try {
            const url = new URL(location.href);
            if (selection.tag)
                url.searchParams.set('category', selection.tag);
            else
                url.searchParams.delete('category');
            history.replaceState(history.state, '', url);
        }
        catch { }
    }

    function updateDate(button) {
        const value = dates[button.dataset.blogDate];
        button.querySelector('[data-date-label]').textContent = value
            ? dateFormatter.format(new Date(value + 'T00:00:00Z'))
            : 'Select date';
    }

    for (const button of filterButtons) {
        button.addEventListener('click', () => {
            const filter = button.parentElement.dataset.blogFilter;
            if (selection[filter] === button.dataset.blogValue)
                return;
            selection[filter] = button.dataset.blogValue;
            if (filter === 'tag')
                updateTagLink();
            apply(true);
        });
    }

    for (const button of dateFields) {
        button.addEventListener('click', () => {
            const key = button.dataset.blogDate;
            calendar.open(button, dates[key] || dates.start, value => {
                if (dates[key] === value)
                    return;
                dates[key] = value;
                updateDate(button);
                apply(true);
            });
        });
    }

    byId('blog-reset').addEventListener('click', () => {
        Object.assign(selection, defaults);
        dates.start = dates.end = '';
        dateFields.forEach(updateDate);
        updateTagLink();
        apply(true);
    });

    try {
        const requested = new URL(location.href).searchParams.get('category')?.toLowerCase();
        if (cards.some(card => card.tags.includes(requested)))
            selection.tag = requested;
    }
    catch { }
    apply();
})();
