(function () {
    var byId = function (id) { return document.getElementById(id); };
    var dateInput = byId('tz-date'), timeInput = byId('tz-time'), dateTrigger = byId('tz-date-trigger'), timeTrigger = byId('tz-time-trigger');
    var sourceButton = byId('tz-source'), list = byId('tz-list'), add = byId('tz-add'), count = byId('tz-count');
    var popup = byId('tz-popup'), search = byId('tz-search'), popupOptions = byId('tz-popup-options');
    var dateDialog = byId('tz-date-dialog'), timeDialog = byId('tz-time-dialog');
    if (!dateInput || !timeInput || !dateTrigger || !timeTrigger || !sourceButton || !list || !popup)
        return;
    var utility = byId('timezone-utility');
    var topBar = byId('top-bar');
    var bottomNav = byId('floating-pill-nav');
    var fallback = ['UTC', 'Asia/Manila', 'Asia/Tokyo', 'Asia/Singapore', 'Australia/Sydney', 'Europe/London', 'Europe/Paris', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles'];
    var zones = fallback.slice(), local = (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'), sourceZone = 'UTC', selected = [], format = '12', activePicker = null;
    var common = [
        { label: 'Central European Time', zone: 'Europe/Paris' },
        { label: 'Central Standard Time', zone: 'America/Chicago' },
        { label: 'Eastern Standard Time', zone: 'America/New_York' },
        { label: 'Pacific Standard Time', zone: 'America/Los_Angeles' }
    ];
    var dtfCache = {}, timePeriod = 'am', justAdded = '', clockPart = 'hour', dialMode = true, pendingAdd = false, editingZone = '';
    var calendar = createRaineWebsiteCalendar(dateDialog);
    [dateDialog, timeDialog, popup].forEach(function (el) {
        if (el && el.parentElement !== document.body)
            document.body.appendChild(el);
    });
    function showPopupElement(el) {
        if (!el)
            return;
        clearTimeout(el._closeTimer);
        el._closeTimer = null;
        el.classList.remove('is-closing');
        el.hidden = false;
    }
    function hidePopupElement(el, done) {
        if (!el)
            return;
        if (el.hidden) {
            if (done)
                done();
            return;
        }
        if (document.documentElement.classList.contains('reduce-motion')) {
            el.hidden = true;
            if (done)
                done();
            return;
        }
        el.classList.add('is-closing');
        clearTimeout(el._closeTimer);
        el._closeTimer = setTimeout(function () {
            el.hidden = true;
            el.classList.remove('is-closing');
            el._closeTimer = null;
            if (done)
                done();
        }, RaineWebsiteUI.menuExitTime());
    }
    function pad(n) { return String(n).padStart(2, '0'); }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[c];
        });
    }
    function captureLayout() {
        var out = {};
        [].slice.call(list.querySelectorAll('[data-zone]')).forEach(function (el) {
            out[el.dataset.zone] = el.getBoundingClientRect();
        });
        return out;
    }
    function animateLayout(before) {
        if (!before || document.documentElement.classList.contains('reduce-motion'))
            return;
        requestAnimationFrame(function () {
            [].slice.call(list.querySelectorAll('[data-zone]')).forEach(function (el) {
                el.getAnimations().forEach(function (an) { an.cancel(); });
            });
            [].slice.call(list.querySelectorAll('[data-zone]')).forEach(function (el) {
                var a = before[el.dataset.zone], b = el.getBoundingClientRect();
                if (!a || !b.width || !b.height)
                    return;
                var dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height;
                if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < .01 && Math.abs(sy - 1) < .01)
                    return;
                el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')' }, { transform: 'none' }], {
                    duration: 320,
                    easing: 'cubic-bezier(.2,0,0,1)'
                });
            });
        });
    }
    var partsFormatters = new Map();
    function partsFormatter(zone) {
        if (!zone || typeof zone !== 'string')
            return null;
        if (!partsFormatters.has(zone)) {
            var formatter = null;
            try {
                formatter = new Intl.DateTimeFormat('en-GB', {
                    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
                    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
                });
            }
            catch { }
            partsFormatters.set(zone, formatter);
        }
        return partsFormatters.get(zone);
    }
    function validZone(zone) {
        return partsFormatter(zone) !== null;
    }
    function safeZone(z) { return validZone(z) ? z : 'UTC'; }
    function niceZone(z) {
        z = safeZone(z);
        var p = z.split('/');
        return (p[p.length - 1] || z).split('_').join(' ');
    }
    function dtf(zone, opts) {
        zone = safeZone(zone);
        var k = zone + JSON.stringify(opts || {});
        if (!dtfCache[k])
            dtfCache[k] = new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: zone }, opts || {}));
        return dtfCache[k];
    }
    function zoneParts(ms, zone) {
        var parts = (partsFormatter(zone) || partsFormatter('UTC')).formatToParts(new Date(ms)), o = {};
        parts.forEach(function (p) {
            if (p.type !== 'literal')
                o[p.type] = p.value;
        });
        return [+o.year, +o.month, +o.day, +o.hour, +o.minute, +o.second];
    }
    function offsetMinutes(ms, zone) {
        var q = zoneParts(ms, zone), rounded = Math.floor(ms / 1000) * 1000;
        return Math.round((Date.UTC(q[0], q[1] - 1, q[2], q[3], q[4], q[5]) - rounded) / 60000);
    }
    function formatOffset(minutes) {
        var sign = minutes < 0 ? '-' : '+';
        var absolute = Math.abs(minutes);
        return 'UTC' + sign + Math.floor(absolute / 60) + ':' + pad(absolute % 60);
    }
    function offsetLabel(ms, zone) {
        return formatOffset(offsetMinutes(ms, zone));
    }
    function parseDate(v) {
        var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
    }
    function parseTime(v) {
        var m = String(v || '').match(/^(\d{2}):(\d{2})$/);
        return m ? { h: +m[1], m: +m[2] } : null;
    }
    function currentMs() {
        var d = parseDate(dateInput.value), t = parseTime(timeInput.value);
        if (!d || !t)
            return NaN;
        var desired = Date.UTC(d.y, d.m - 1, d.d, t.h, t.m, 0), guess = desired, zone = safeZone(sourceZone);
        for (var i = 0; i < 4; i++) {
            var q = zoneParts(guess, zone), seen = Date.UTC(q[0], q[1] - 1, q[2], q[3], q[4], q[5] || 0);
            guess += desired - seen;
        }
        return guess;
    }
    function displayLabel(zone, ms, label) {
        zone = safeZone(zone);
        return (label || niceZone(zone)) + ' (' + offsetLabel(Number.isFinite(ms) ? ms : Date.now(), zone) + ')';
    }
    function pretty(ms, zone) {
        var d = new Date(ms), opts = { hour: 'numeric', minute: '2-digit' };
        if (format === '24') {
            opts.hour12 = false;
            opts.hourCycle = 'h23';
        }
        else
            opts.hour12 = true;
        var tm = dtf(zone, opts).format(d).replace(/\bAM\b/gi, 'am').replace(/\bPM\b/gi, 'pm');
        return { time: tm, date: dtf(zone, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d) };
    }
    function updateDateTimeLabels() {
        var d = parseDate(dateInput.value), t = parseTime(timeInput.value), de = dateTrigger.querySelector('[data-date-label]'), te = timeTrigger.querySelector('[data-time-label]');
        if (de)
            de.textContent = d ? (pad(d.d) + '/' + pad(d.m) + '/' + d.y) : 'Select date';
        if (te) {
            if (!t)
                te.textContent = 'Select time';
            else if (format === '24')
                te.textContent = pad(t.h) + ':' + pad(t.m);
            else {
                var p = t.h >= 12 ? 'pm' : 'am', h = t.h % 12 || 12;
                te.textContent = h + ':' + pad(t.m) + ' ' + p;
            }
        }
    }
    function updateSourceLabel() {
        var el = sourceButton.querySelector('[data-zone-label]');
        if (el)
            el.textContent = displayLabel(sourceZone, currentMs(), niceZone(sourceZone));
    }
    function setNow() {
        var d = new Date();
        dateInput.value = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
        timeInput.value = pad(d.getHours()) + ':' + pad(d.getMinutes());
        render();
    }
    function zoneButton(zone, extra) {
        zone = safeZone(zone);
        return '<button type="button" class="tz-picker-trigger" data-zone-picker ' + (extra || '') + ' data-zone="' + esc(zone) + '" aria-haspopup="listbox" aria-expanded="false"><span data-zone-label>' + esc(displayLabel(zone, currentMs(), niceZone(zone))) + '</span><span class="material-symbols-rounded">arrow_drop_down</span></button>';
    }
    function newZoneCard() {
        var el = document.createElement('div');
        el.className = 'utility-section-card m3-card p-5 space-y-4 tz-new-card';
        el.innerHTML = '<div class="md3-field"><span class="md3-field-label">Time zone</span><button type="button" class="tz-picker-trigger" data-zone-picker data-new-zone-picker="1" aria-haspopup="listbox" aria-expanded="false"><span data-zone-label>Select a time zone</span><span class="material-symbols-rounded">arrow_drop_down</span></button></div><p class="text-sm text-md-on-surface-variant">Choose the time zone to add.</p>';
        return el;
    }
    function zoneCard(zone, ms) {
        zone = safeZone(zone);
        var p = pretty(ms, zone), el = document.createElement('div');
        el.className = 'utility-section-card m3-card p-5 tz-converted-card';
        el.dataset.zone = zone;
        var editing = editingZone === zone;
        var editor = editing ? '<div class="md3-field tz-card-editor"><span class="md3-field-label">Time zone</span>' + zoneButton(zone) + '</div>' : '';
        el.innerHTML = '<div class="tz-card-actions">' +
            '<button type="button" class="bar-btn tz-drag-handle" data-drag-zone aria-label="Drag to reorder" data-tooltip="Drag to reorder"><span class="material-symbols-rounded">drag_indicator</span></button>' +
            '<button type="button" class="bar-btn" data-edit-zone aria-label="Change time zone" title="Change time zone"><span class="material-symbols-rounded">edit</span></button>' +
            '<button type="button" class="bar-btn" data-remove-zone aria-label="Remove time zone" title="Remove"><span class="material-symbols-rounded">close</span></button>' +
            '</div>' + editor +
            '<div class="tz-result"><p class="tz-time">' + esc(p.time) + '</p><p class="tz-date">' + esc(p.date) + '</p><p class="tz-zone">' + esc(displayLabel(zone, ms, niceZone(zone))) + '</p></div>';
        return el;
    }
    function render(before) {
        var ms = currentMs();
        list.innerHTML = '';
        updateDateTimeLabels();
        updateSourceLabel();
        if (!Number.isFinite(ms)) {
            list.innerHTML = '<div class="m3-card p-6 text-md-on-surface-variant">Choose a valid reference date and time.</div>';
            return;
        }
        selected = selected.filter(function (z, i, a) {
            return validZone(z) && a.indexOf(z) === i;
        });
        if (!selected.length && !pendingAdd) {
            list.innerHTML = '<div class="tz-empty-state m3-card p-8"><span class="material-symbols-rounded tz-empty-arrow" aria-hidden="true">north_east</span><h3>Add time zones to compare</h3><p>Click the “Add time zone” button</p></div>';
        }
        else {
            selected.forEach(function (z) {
                var card = zoneCard(z, ms);
                if (z === justAdded)
                    card.classList.add('tz-card-enter');
                list.appendChild(card);
            });
            if (pendingAdd)
                list.appendChild(newZoneCard());
        }
        justAdded = '';
        count.textContent = selected.length ? selected.length + ' time zone' + (selected.length === 1 ? '' : 's') : '';
        add.disabled = pendingAdd || selected.length >= zones.length;
        var clear = byId('tz-clear');
        if (clear)
            clear.disabled = !selected.length && !pendingAdd;
        syncFormatButtons();
        if (before)
            animateLayout(before);
    }
    function addZone() {
        if (pendingAdd)
            return;
        pendingAdd = true;
        editingZone = '';
        render();
        requestAnimationFrame(function () {
            var b = list.querySelector('[data-new-zone-picker]');
            if (b)
                openPicker(b);
        });
    }
    function syncFormatButtons() {
        document.querySelectorAll('[data-time-format]').forEach(function (b) {
            var on = b.dataset.timeFormat === format;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
        updateDateTimeLabels();
        if (!timeDialog.hidden) {
            syncPeriod();
            renderClock();
        }
    }
    function positionPopup(trigger) {
        var field = trigger.getBoundingClientRect();
        var width = Math.min(Math.max(220, Math.round(field.width)), innerWidth - 16);
        var left = Math.max(8, Math.min(Math.round(field.left), innerWidth - width - 8));
        popup.style.width = width + 'px';
        popup.style.left = left + 'px';
        popup.style.top = Math.round(field.bottom + 6) + 'px';
        popup.style.bottom = 'auto';
    }
    function fitPopup(reveal) {
        positionPopup(activePicker);
        var navTop = bottomNav && bottomNav.offsetHeight ? bottomNav.getBoundingClientRect().top : innerHeight;
        var visibleBottom = Math.min(innerHeight, navTop) - 8;
        var visibleTop = topBar ? topBar.getBoundingClientRect().bottom : 0;
        popup.style.maxHeight = Math.max(100, visibleBottom - visibleTop - 8) + 'px';
        var popupBottom = parseFloat(popup.style.top) + popup.offsetHeight;
        var extraSpace = Math.max(0, Math.ceil(popupBottom + 8 - list.getBoundingClientRect().bottom));
        utility.style.paddingBottom = extraSpace + 'px';
        if (reveal && popupBottom > visibleBottom) {
            var reduceMotion = document.documentElement.classList.contains('reduce-motion') ||
                matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollBy({ top: Math.ceil(popupBottom - visibleBottom), behavior: reduceMotion ? 'instant' : 'smooth' });
            positionPopup(activePicker);
        }
    }
    var zoneIndex = null;
    var searchFrame = 0;
    var optionsPending = true;
    function openPicker(trigger) {
        closePicker();
        activePicker = trigger;
        trigger.setAttribute('aria-expanded', 'true');
        search.value = '';
        showPopupElement(popup);
        renderPopup();
        fitPopup(true);
        requestAnimationFrame(function () {
            if (activePicker !== trigger)
                return;
            popup.classList.add('is-opening');
            setTimeout(function () { popup.classList.remove('is-opening'); }, 220);
            search.focus({ preventScroll: true });
        });
    }
    function closePicker() {
        if (activePicker)
            activePicker.setAttribute('aria-expanded', 'false');
        activePicker = null;
        utility.style.removeProperty('padding-bottom');
        cancelAnimationFrame(searchFrame);
        searchFrame = 0;
        popup.classList.remove('is-opening');
        hidePopupElement(popup);
    }
    function indexOption(index, zone, label) {
        if (!validZone(zone))
            return null;
        if (!index.offsets.has(zone)) {
            index.offsets.set(zone, offsetMinutes(index.ms, zone));
        }
        var offset = index.offsets.get(zone);
        var offsetText = formatOffset(offset);
        return {
            zone: zone,
            label: label,
            offset: offset,
            title: label + ' (' + offsetText + ')',
            searchText: (label + ' ' + zone + ' ' + offsetText).toLowerCase()
        };
    }
    function compareOptions(a, b) {
        return a.offset - b.offset || a.label.localeCompare(b.label);
    }
    function prepareOptions(index) {
        if (zoneIndex !== index)
            return;
        // Yield between batches so the menu, focus, and typing stay responsive.
        var deadline = performance.now() + 6;
        do {
            var zone = index.zones[index.next++];
            if (typeof zone === 'string') {
                var label = zone.slice(zone.lastIndexOf('/') + 1).replace(/_/g, ' ');
                var option = indexOption(index, zone, label);
                if (option)
                    index.options.push(option);
            }
        } while (index.next < index.zones.length && performance.now() < deadline);
        if (index.next < index.zones.length) {
            setTimeout(function () { prepareOptions(index); }, 0);
            return;
        }
        index.options.sort(compareOptions);
        index.ready = true;
        if (activePicker) {
            renderPopup();
            fitPopup(!search.value.trim());
        }
    }
    function getZoneIndex() {
        var ms = currentMs();
        if (!Number.isFinite(ms))
            ms = Math.floor(Date.now() / 60000) * 60000;
        if (zoneIndex && zoneIndex.ms === ms && zoneIndex.zones === zones)
            return zoneIndex;
        var index = { ms: ms, zones: zones, offsets: new Map(), options: [], next: 0, ready: false };
        index.common = common.map(function (item) {
            return indexOption(index, item.zone, item.label);
        }).filter(Boolean).sort(compareOptions);
        zoneIndex = index;
        // Start after the picker has had a chance to paint its common options.
        requestAnimationFrame(function () {
            setTimeout(function () { prepareOptions(index); }, 0);
        });
        return index;
    }
    function optionHtml(option, selectedZone) {
        var isSelected = option.zone === selectedZone;
        return '<button type="button" class="m3-popup-option m3-list-item" role="option" data-zone-option="'
            + esc(option.zone) + '" aria-selected="' + isSelected + '">'
            + '<span class="tz-option-main"><span class="tz-option-title">' + esc(option.title)
            + '</span><span class="tz-option-sub">' + esc(option.zone) + '</span></span>'
            + (isSelected ? '<span class="material-symbols-rounded">check</span>' : '') + '</button>';
    }
    function renderPopup() {
        if (!activePicker)
            return;
        var query = search.value.trim().toLowerCase();
        var index = getZoneIndex();
        var selectedZone = activePicker === sourceButton ? sourceZone : activePicker.dataset.zone;
        var commonHits = index.common.filter(function (option) {
            return !query || option.searchText.includes(query);
        });
        var html = commonHits.length ? '<div class="m3-popup-label" role="presentation">Common</div>' : '';
        commonHits.forEach(function (option) {
            html += optionHtml(option, selectedZone);
        });
        if (index.ready) {
            var limit = 300;
            var hits = [];
            for (var i = 0; i < index.options.length && hits.length < limit; i++) {
                var option = index.options[i];
                if (!query || option.searchText.includes(query))
                    hits.push(optionHtml(option, selectedZone));
            }
            if (hits.length) {
                html += '<div class="m3-popup-label" role="presentation">'
                    + (query ? 'Results' : 'All time zones') + '</div>' + hits.join('');
            }
        }
        if (optionsPending || !index.ready) {
            html += '<div role="status" class="p-4 text-sm text-md-on-surface-variant">Loading time zones…</div>';
        }
        else if (!html) {
            html = '<div class="p-4 text-sm text-md-on-surface-variant">No matching time zones.</div>';
        }
        popupOptions.innerHTML = html;
    }
    function chooseZone(zone) {
        var before = captureLayout();
        if (!validZone(zone)) {
            RaineWebsite.toast('This time zone is not supported by this browser.');
            return;
        }
        if (activePicker === sourceButton)
            sourceZone = zone;
        else if (activePicker && activePicker.hasAttribute('data-new-zone-picker')) {
            if (selected.indexOf(zone) >= 0) {
                RaineWebsite.toast('That time zone is already shown.');
                closePicker();
                return;
            }
            selected.push(zone);
            pendingAdd = false;
            justAdded = zone;
        }
        else if (activePicker) {
            var old = activePicker.dataset.zone, idx = selected.indexOf(old);
            if (idx >= 0) {
                if (selected.indexOf(zone) >= 0 && zone !== old) {
                    RaineWebsite.toast('That time zone is already shown.');
                    closePicker();
                    return;
                }
                selected[idx] = zone;
                editingZone = '';
            }
        }
        closePicker();
        render(before);
    }
    var hInput = byId('tz-picker-hour'), mInput = byId('tz-picker-minute'), periodBox = byId('tz-picker-period'), clock = byId('tz-clock'), dialButton = byId('tz-dial-mode'), keyboardButton = byId('tz-keyboard-mode'), dialReadout = byId('tz-dial-readout'), keyboardEntry = byId('tz-keyboard-entry'), dialHour = byId('tz-dial-hour'), dialMinute = byId('tz-dial-minute');
    function syncPeriod() {
        periodBox.hidden = format === '24';
        periodBox.querySelectorAll('[data-period]').forEach(function (b) {
            var on = b.dataset.period === timePeriod;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
    }
    function openTimePicker() {
        closePicker();
        calendar.close();
        var t = parseTime(timeInput.value) || { h: 0, m: 0 };
        if (format === '12') {
            timePeriod = t.h >= 12 ? 'pm' : 'am';
            hInput.value = String(t.h % 12 || 12);
        }
        else
            hInput.value = pad(t.h);
        mInput.value = pad(t.m);
        syncPeriod();
        clockPart = 'hour';
        dialMode = true;
        renderClock();
        showPopupElement(timeDialog);
        document.documentElement.classList.add('raine-website-dialog-open');
        requestAnimationFrame(function () {
            timeDialog.classList.add('is-opening');
        });
    }
    function closeTimePicker() {
        timeDialog.classList.remove('is-opening');
        hidePopupElement(timeDialog, function () {
            document.documentElement.classList.remove('raine-website-dialog-open');
        });
    }
    function commitTime() {
        var h = parseInt(hInput.value, 10), m = parseInt(mInput.value, 10);
        if (format === '24') {
            if (!(h >= 0 && h <= 23 && m >= 0 && m <= 59)) {
                RaineWebsite.toast('Enter a valid 24-hour time.');
                hInput.focus();
                return;
            }
            timeInput.value = pad(h) + ':' + pad(m);
        }
        else {
            if (!(h >= 1 && h <= 12 && m >= 0 && m <= 59)) {
                RaineWebsite.toast('Enter a valid time.');
                hInput.focus();
                return;
            }
            var hh = h % 12 + (timePeriod === 'pm' ? 12 : 0);
            timeInput.value = pad(hh) + ':' + pad(m);
        }
        closeTimePicker();
        render();
    }
    function clockAngle(value) {
        return clockPart === 'hour' ? (format === '24' ? (value % 12) * 30 : (value % 12) * 30) : value * 6;
    }
    function clockRadius(value) {
        if (clockPart === 'hour' && format === '24' && value >= 12)
            return 27;
        return 40;
    }
    function syncDialReadout() {
        if (dialHour)
            dialHour.textContent = format === '24' ? pad(Number(hInput.value) || 0) : String(Number(hInput.value) || 12);
        if (dialMinute)
            dialMinute.textContent = pad(Math.max(0, Math.min(59, Number(mInput.value) || 0)));
        if (dialReadout)
            dialReadout.querySelectorAll('[data-clock-part]').forEach(function (b) {
                b.classList.toggle('is-selected', b.dataset.clockPart === clockPart);
            });
    }
    function renderClock() {
        if (!clock)
            return;
        var choices = [], current = clockPart === 'hour' ? Number(hInput.value) : Number(mInput.value);
        if (clockPart === 'hour') {
            if (format === '24') {
                for (var a = 0; a < 12; a++)
                    choices.push({ n: a, label: pad(a), angle: a * 30, inner: false });
                for (var b = 12; b < 24; b++)
                    choices.push({ n: b, label: String(b), angle: (b - 12) * 30, inner: true });
            }
            else
                for (var h = 1; h <= 12; h++)
                    choices.push({ n: h, label: String(h), angle: (h % 12) * 30, inner: false });
        }
        else
            for (var mm = 0; mm < 60; mm += 5)
                choices.push({ n: mm, label: pad(mm), angle: mm * 6, inner: false });
        var angle = clockAngle(current), radius = clockRadius(current);
        var hand = '<span class="m3-clock-hand" style="--clock-angle:' + angle + 'deg;--clock-length:' + radius + '%"></span>';
        var ticks = clockPart === 'minute' ? Array.from({ length: 60 }, function (_, n) {
            var rad = (n * 6 - 90) * Math.PI / 180, left = 50 + Math.cos(rad) * 45, top = 50 + Math.sin(rad) * 45;
            return '<span class="m3-clock-minute-tick' + (n % 5 === 0 ? ' is-major' : '') + '" style="left:' + left + '%;top:' + top + '%" aria-hidden="true"></span>';
        }).join('') : '';
        clock.innerHTML = hand + ticks + choices.map(function (x) {
            var r = x.inner ? 27 : 40, rad = (x.angle - 90) * Math.PI / 180, left = 50 + Math.cos(rad) * r, top = 50 + Math.sin(rad) * r, selected = x.n === current;
            return '<button type="button" class="m3-clock-number' + (selected ? ' is-selected' : '') + (x.inner ? ' is-inner' : '') + '" data-clock-value="' + x.n + '" style="left:' + left + '%;top:' + top + '%" aria-label="' + (clockPart === 'hour' ? 'Hour ' : 'Minute ') + x.label + '" aria-pressed="' + String(selected) + '">' + x.label + '</button>';
        }).join('');
        clock.parentElement.hidden = !dialMode;
        if (dialReadout)
            dialReadout.hidden = !dialMode;
        if (keyboardEntry)
            keyboardEntry.hidden = dialMode;
        keyboardButton.hidden = !dialMode;
        dialButton.hidden = dialMode;
        hInput.classList.toggle('is-selected', clockPart === 'hour');
        mInput.classList.toggle('is-selected', clockPart === 'minute');
        syncDialReadout();
    }
    var dialPointer = null, suppressClockClick = 0;
    function valueFromPointer(e) {
        var r = clock.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, x = e.clientX - cx, y = e.clientY - cy;
        var deg = (Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360, dist = Math.sqrt(x * x + y * y) / (r.width / 2);
        if (clockPart === 'minute')
            return Math.round(deg / 6) % 60;
        var n = Math.round(deg / 30) % 12;
        if (format === '24')
            return dist < .67 ? n + 12 : n;
        return n === 0 ? 12 : n;
    }
    function setClockValue(v, animate) {
        var old = clockPart === 'hour' ? Number(hInput.value) : Number(mInput.value), oldAngle = clockAngle(old);
        if (clockPart === 'hour') {
            hInput.value = format === '24' ? pad(v) : String(v);
        }
        else
            mInput.value = pad(v);
        renderClock();
        if (animate) {
            clock.style.setProperty('--clock-from-angle', oldAngle + 'deg');
            clock.classList.remove('is-jumping');
            void clock.offsetWidth;
            clock.classList.add('is-jumping');
            setTimeout(function () { clock.classList.remove('is-jumping'); }, 240);
        }
    }
    clock.addEventListener('pointerdown', function (e) {
        if (e.button != null && e.button !== 0)
            return;
        e.preventDefault();
        dialPointer = e.pointerId;
        try {
            clock.setPointerCapture(e.pointerId);
        }
        catch (_) { }
        setClockValue(valueFromPointer(e), false);
    });
    clock.addEventListener('pointermove', function (e) {
        if (dialPointer !== e.pointerId)
            return;
        e.preventDefault();
        setClockValue(valueFromPointer(e), false);
    });
    function finishDial(e) {
        if (dialPointer !== e.pointerId)
            return;
        e.preventDefault();
        setClockValue(valueFromPointer(e), false);
        dialPointer = null;
        suppressClockClick = Date.now() + 250;
        try {
            clock.releasePointerCapture(e.pointerId);
        }
        catch (_) { }
    }
    clock.addEventListener('pointerup', finishDial);
    clock.addEventListener('pointercancel', function () { dialPointer = null; });
    clock.addEventListener('click', function (e) {
        if (Date.now() < suppressClockClick)
            return;
        var b = e.target.closest('[data-clock-value]');
        if (!b)
            return;
        var v = Number(b.dataset.clockValue);
        setClockValue(v, true);
    });
    dialReadout?.addEventListener('click', function (e) {
        var b = e.target.closest('[data-clock-part]');
        if (!b)
            return;
        clockPart = b.dataset.clockPart;
        renderClock();
    });
    hInput.addEventListener('focus', function () {
        clockPart = 'hour';
        renderClock();
    });
    mInput.addEventListener('focus', function () {
        clockPart = 'minute';
        renderClock();
    });
    hInput.addEventListener('input', renderClock);
    mInput.addEventListener('input', renderClock);
    keyboardButton.addEventListener('click', function () {
        dialMode = false;
        renderClock();
        hInput.focus();
        hInput.select();
    });
    dialButton.addEventListener('click', function () {
        dialMode = true;
        renderClock();
    });
    sourceZone = safeZone(local);
    zones = Array.from(new Set(['UTC', sourceZone].concat(fallback)));
    setNow();
    function setZoneCatalog(data) {
        var catalog = Array.isArray(data) ? data : fallback;
        zones = Array.from(new Set(['UTC', safeZone(local)].concat(catalog)));
        optionsPending = false;
        zoneIndex = null;
        if (activePicker)
            renderPopup();
    }
    fetch(RaineWebsite.url('/data/timezones.json'), { cache: 'force-cache' })
        .then(function (response) {
        return response.ok ? response.json() : fallback;
    })
        .then(setZoneCatalog, function () { setZoneCatalog(fallback); });
    document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-zone-picker]');
        if (trigger) {
            e.preventDefault();
            openPicker(trigger);
            return;
        }
        var opt = e.target.closest('[data-zone-option]');
        if (opt) {
            chooseZone(opt.dataset.zoneOption);
            return;
        }
        var fmt = e.target.closest('[data-time-format]');
        if (fmt) {
            format = fmt.dataset.timeFormat;
            syncFormatButtons();
            render();
            return;
        }
        var per = e.target.closest('[data-period]');
        if (per) {
            timePeriod = per.dataset.period;
            syncPeriod();
            return;
        }
        if (e.target.closest('[data-picker-cancel="time"]')) {
            closeTimePicker();
            return;
        }
        if (e.target.closest('[data-picker-ok="time"]')) {
            commitTime();
            return;
        }
        if (!popup.hidden && !e.target.closest('#tz-popup'))
            closePicker();
    });
    byId('tz-clear').addEventListener('click', async function () {
        if (!selected.length && !pendingAdd)
            return;
        var ok = await RaineWebsiteUI.confirm('Clear all time zones?', 'This will remove every converted time zone card.', {
            confirmText: 'Clear all',
            cancelText: 'Cancel',
            destructive: true
        });
        if (!ok)
            return;
        var before = captureLayout(), cards = [].slice.call(list.querySelectorAll('[data-zone]'));
        var finish = function () {
            selected = [];
            pendingAdd = false;
            editingZone = '';
            render(before);
            RaineWebsite.toast('Time zones cleared');
        };
        if (document.documentElement.classList.contains('reduce-motion') || !cards.length)
            return finish();
        cards.forEach(function (c, i) {
            c.style.animationDelay = (i * 25) + 'ms';
            c.classList.add('tz-card-leave');
        });
        setTimeout(finish, 230 + Math.min(cards.length, 6) * 25);
    });
    dateTrigger.addEventListener('click', function (e) {
        e.stopPropagation();
        closePicker();
        calendar.open(dateTrigger, dateInput.value, function (value) {
            dateInput.value = value;
            render();
        });
    });
    timeTrigger.addEventListener('click', openTimePicker);
    timeDialog.addEventListener('click', function (e) {
        if (e.target === timeDialog)
            closeTimePicker();
    });
    list.addEventListener('click', function (e) {
        var edit = e.target.closest('[data-edit-zone]');
        if (edit) {
            var editCard = edit.closest('[data-zone]');
            editingZone = editCard && editCard.dataset.zone || '';
            render();
            requestAnimationFrame(function () {
                var b = list.querySelector('[data-zone="' + editingZone + '"] [data-zone-picker]');
                if (b)
                    openPicker(b);
            });
            return;
        }
        var b = e.target.closest('[data-remove-zone]');
        if (!b)
            return;
        var card = b.closest('[data-zone]'), z = card && card.dataset.zone;
        if (!z)
            return;
        var before = captureLayout(), finish = function () {
            selected = selected.filter(function (x) { return x !== z; });
            if (editingZone === z)
                editingZone = '';
            render(before);
        };
        if (document.documentElement.classList.contains('reduce-motion'))
            return finish();
        card.classList.add('tz-card-leave');
        setTimeout(finish, 210);
    });
    var dragging = null, dragPointer = null, preview = null, lastPointer = null;
    function dragCards() { return Array.from(list.querySelectorAll('[data-zone]')); }
    var slots = null;
    function cardsIdle(cards) {
        return cards.every(function (el) {
            return el.getAnimations().length === 0;
        });
    }
    function measureSlots() {
        var lr = list.getBoundingClientRect();
        slots = dragCards().map(function (el) {
            var r = el.getBoundingClientRect();
            return {
                left: r.left - lr.left,
                top: r.top - lr.top,
                right: r.right - lr.left,
                bottom: r.bottom - lr.top,
                width: r.width,
                height: r.height
            };
        });
    }
    function slotRectViewport(i) {
        var lr = list.getBoundingClientRect(), s = slots && slots[i];
        if (!s)
            return null;
        return { left: lr.left + s.left, top: lr.top + s.top, width: s.width, height: s.height };
    }
    // Use fixed grid cells to find the drop slot. Keep the current slot in gaps and use the last slot past the final card.
    function slotIndexForPointer(x, y, cards) {
        var lr = list.getBoundingClientRect(), px = x - lr.left, py = y - lr.top;
        if (!slots || slots.length !== cards.length)
            measureSlots();
        for (var i = 0; i < slots.length; i++) {
            var r = slots[i];
            if (px >= r.left && px < r.right && py >= r.top && py < r.bottom)
                return i;
        }
        var last = slots[slots.length - 1];
        if (py >= last.bottom || (py >= last.top && px >= last.right))
            return slots.length - 1;
        return -1;
    }
    function movePlaceholder(x, y) {
        if (!dragging)
            return;
        var cards = dragCards(), from = cards.indexOf(dragging);
        if (from < 0)
            return;
        if (cardsIdle(cards))
            measureSlots();
        var to = slotIndexForPointer(x, y, cards);
        if (to < 0 || to === from)
            return;
        var before = captureLayout(), target = cards[to];
        if (to > from)
            list.insertBefore(dragging, target.nextSibling);
        else
            list.insertBefore(dragging, target);
        animateLayout(before);
    }
    function settleDrag(e, cancelled) {
        if (!dragging || e.pointerId !== dragPointer)
            return;
        var card = dragging, idx = dragCards().indexOf(card), target = slotRectViewport(idx) || card.getBoundingClientRect();
        selected = dragCards().map(function (el) { return el.dataset.zone; });
        dragging = null;
        dragPointer = null;
        lastPointer = null;
        slots = null;
        document.documentElement.classList.remove('tz-dragging');
        preview.settle(target);
        preview = null;
    }
    list.addEventListener('pointerdown', function (e) {
        if (dragging)
            return;
        if (e.button != null && e.button !== 0)
            return;
        var h = e.target.closest('[data-drag-zone]');
        if (!h)
            return;
        var card = h.closest('[data-zone]');
        if (!card)
            return;
        dragCards().forEach(function (el) {
            el.getAnimations().forEach(function (an) { an.cancel(); });
        });
        dragging = card;
        dragPointer = e.pointerId;
        lastPointer = { x: e.clientX, y: e.clientY };
        measureSlots();
        preview = RaineWebsite.createCardDrag(card, e);
        document.documentElement.classList.add('tz-dragging');
        /* Capture the pointer on the list so moving a card does not interrupt the drag. */
        try {
            list.setPointerCapture(e.pointerId);
        }
        catch (_) { }
        e.preventDefault();
    });
    list.addEventListener('pointermove', function (e) {
        if (!dragging || e.pointerId !== dragPointer)
            return;
        lastPointer = { x: e.clientX, y: e.clientY };
        preview.move(e);
        movePlaceholder(e.clientX, e.clientY);
    });
    list.addEventListener('pointerup', function (e) { settleDrag(e, false); });
    list.addEventListener('pointercancel', function (e) { settleDrag(e, true); });
    list.addEventListener('lostpointercapture', function (e) { settleDrag(e, true); });
    /* Check the drop slot again when the grid scrolls under a stationary pointer. */
    addEventListener('scroll', function () {
        if (dragging && lastPointer)
            movePlaceholder(lastPointer.x, lastPointer.y);
    }, { passive: true });
    search.addEventListener('input', function () {
        if (searchFrame)
            return;
        searchFrame = requestAnimationFrame(function () {
            searchFrame = 0;
            renderPopup();
        });
    });
    add.addEventListener('click', addZone);
    byId('tz-now').addEventListener('click', setNow);
    addEventListener('resize', function () {
        if (activePicker)
            fitPopup(true);
    });
    addEventListener('scroll', function () {
        if (activePicker)
            positionPopup(activePicker);
    }, { passive: true });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            if (!popup.hidden)
                closePicker();
            else if (!timeDialog.hidden)
                closeTimePicker();
        }
    });
})();
