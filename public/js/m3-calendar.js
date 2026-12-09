(function () {
    window.createRaineWebsiteCalendar = function (dateDialog) {
        let dateTrigger, onCommit, calState, closeTimer;
        let calendarChoice = '', yearRangeStart, yearRangeEnd;
        const pad = value => String(value).padStart(2, '0');
        function parseDate(value) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
                return null;
            const [y, m, d] = value.split('-').map(Number);
            return { y, m, d };
        }
        var calMonth = dateDialog.querySelector('[data-cal-month]'), calYear = dateDialog.querySelector('[data-cal-year]'), calGrid = dateDialog.querySelector('[data-cal-grid]');
        var calMenu = document.createElement('div');
        calMenu.className = 'm3-calendar-choice-menu';
        calMenu.hidden = true;
        dateDialog.querySelector('.m3-date-picker').appendChild(calMenu);
        let choiceTimer;
        function closeChoices() {
            if (calMenu.hidden) return;
            calMenu.classList.add('is-closing');
            clearTimeout(choiceTimer);
            choiceTimer = setTimeout(() => {
                calMenu.hidden = true;
                calMenu.classList.remove('is-closing');
            }, RaineWebsiteUI.menuExitTime());
        }
        function renderCalendar() {
            if (!calState)
                return;
            var y = calState.viewY, m = calState.viewM, first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate(), offset = (first.getDay() + 6) % 7;
            calMonth.textContent = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(first);
            calYear.textContent = String(y);
            var chosen = calState.chosen, html = '';
            for (var i = 0; i < offset; i++)
                html += '<span class="m3-calendar-empty"></span>';
            for (var d = 1; d <= days; d++) {
                var on = chosen.y === y && chosen.m === m && chosen.d === d;
                html += '<button type="button" role="gridcell" data-cal-day="' + d + '" class="' + (on ? 'is-selected' : '') + '" aria-selected="' + String(on) + '">' + d + '</button>';
            }
            calGrid.innerHTML = html;
        }
        function positionDatePicker() {
            const rect = dateTrigger.getBoundingClientRect();
            const width = Math.min(Math.max(330, rect.width), innerWidth - 16);
            const below = innerHeight - rect.bottom - 14;
            const above = rect.top - 14;
            const height = Math.min(360, innerHeight - 16);
            const useAbove = below < height && above > below;
            dateDialog.style.width = width + 'px';
            dateDialog.style.left = Math.max(8, Math.min(rect.left, innerWidth - width - 8)) + 'px';
            dateDialog.style.top = useAbove ? 'auto' : Math.max(8, rect.bottom + 6) + 'px';
            dateDialog.style.bottom = useAbove ? Math.max(8, innerHeight - rect.top + 6) + 'px' : 'auto';
            dateDialog.style.maxHeight = Math.max(100, useAbove ? above : below) + 'px';
        }
        function open(button, value, commit) {
            if (dateTrigger && dateTrigger !== button)
                close(false);
            clearTimeout(closeTimer);
            dateDialog.classList.remove('is-closing');
            dateTrigger = button;
            onCommit = commit;
            var d = parseDate(value) || {
                y: new Date().getFullYear(),
                m: new Date().getMonth() + 1,
                d: new Date().getDate()
            };
            calState = { chosen: { y: d.y, m: d.m, d: d.d }, viewY: d.y, viewM: d.m };
            renderCalendar();
            positionDatePicker();
            dateDialog.hidden = false;
            dateTrigger.setAttribute('aria-expanded', 'true');
            dateDialog.classList.add('is-opening');
            setTimeout(function () {
                dateDialog.classList.remove('is-opening');
            }, 220);
            setTimeout(function () {
                if (dateDialog.hidden)
                    return;
                var b = calGrid.querySelector('.is-selected') || calGrid.querySelector('button');
                if (b)
                    b.focus();
            }, 0);
        }
        function close(restoreFocus = false) {
            if (!dateTrigger)
                return;
            dateDialog.classList.remove('is-opening');
            calMenu.hidden = true;
            dateTrigger.setAttribute('aria-expanded', 'false');
            const trigger = dateTrigger;
            dateTrigger = null;
            if (document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches) {
                dateDialog.hidden = true;
            }
            else {
                dateDialog.classList.add('is-closing');
                closeTimer = setTimeout(() => {
                    dateDialog.hidden = true;
                    dateDialog.classList.remove('is-closing');
                }, RaineWebsiteUI.menuExitTime());
            }
            if (restoreFocus)
                trigger.focus();
        }
        function shiftMonth(delta) {
            var x = new Date(calState.viewY, calState.viewM - 1 + delta, 1);
            calState.viewY = x.getFullYear();
            calState.viewM = x.getMonth() + 1;
            renderCalendar();
        }
        function shiftYear(delta) {
            calState.viewY += delta;
            renderCalendar();
        }
        function renderYearRange(prepend) {
            var html = '';
            for (var y = yearRangeStart; y <= yearRangeEnd; y++)
                html += '<button type="button" data-cal-year-value="' + y + '">' + y + '</button>';
            var oldHeight = calMenu.scrollHeight, oldTop = calMenu.scrollTop;
            calMenu.innerHTML = html;
            if (prepend)
                calMenu.scrollTop = oldTop + (calMenu.scrollHeight - oldHeight);
        }
        function openCalendarChoice(kind) {
            calendarChoice = kind;
            calMenu.classList.toggle('is-year-list', kind === 'year');
            var html = '';
            if (kind === 'month') {
                for (var i = 1; i <= 12; i++)
                    html += '<button type="button" data-cal-month-value="' + i + '">' + new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(2020, i - 1, 1)) + '</button>';
                calMenu.innerHTML = html;
                clearTimeout(choiceTimer);
                calMenu.classList.remove('is-closing');
                calMenu.hidden = false;
            }
            else {
                yearRangeStart = calState.viewY - 30;
                yearRangeEnd = calState.viewY + 30;
                renderYearRange(false);
                clearTimeout(choiceTimer);
                calMenu.classList.remove('is-closing');
                calMenu.hidden = false;
                requestAnimationFrame(function () {
                    var current = calMenu.querySelector('[data-cal-year-value="' + calState.viewY + '"]');
                    if (current)
                        current.scrollIntoView({ block: 'center' });
                });
            }
        }
        calMenu.addEventListener('scroll', function () {
            if (calendarChoice !== 'year' || calMenu.hidden)
                return;
            if (calMenu.scrollTop < 48) {
                yearRangeStart -= 30;
                renderYearRange(true);
            }
            else if (calMenu.scrollHeight - calMenu.scrollTop - calMenu.clientHeight < 48) {
                yearRangeEnd += 30;
                renderYearRange(false);
            }
        });
        dateDialog.addEventListener('click', e => {
            var day = e.target.closest('[data-cal-day]');
            if (day) {
                calState.chosen = { y: calState.viewY, m: calState.viewM, d: +day.dataset.calDay };
                renderCalendar();
                calGrid.querySelector('.is-selected').focus();
                return;
            }
            if (e.target.closest('[data-cal-prev]')) {
                shiftMonth(-1);
                return;
            }
            if (e.target.closest('[data-cal-next]')) {
                shiftMonth(1);
                return;
            }
            if (e.target.closest('[data-cal-prev-year]')) {
                shiftYear(-1);
                return;
            }
            if (e.target.closest('[data-cal-next-year]')) {
                shiftYear(1);
                return;
            }
            if (e.target.closest('[data-cal-month-button]')) {
                openCalendarChoice('month');
                return;
            }
            if (e.target.closest('[data-cal-year-button]')) {
                openCalendarChoice('year');
                return;
            }
            var cm = e.target.closest('[data-cal-month-value]');
            if (cm) {
                calState.viewM = +cm.dataset.calMonthValue;
                closeChoices();
                renderCalendar();
                return;
            }
            var cy = e.target.closest('[data-cal-year-value]');
            if (cy) {
                calState.viewY = +cy.dataset.calYearValue;
                closeChoices();
                renderCalendar();
                return;
            }
            if (e.target.closest('[data-picker-cancel="date"]')) {
                close(true);
                return;
            }
            if (e.target.closest('[data-picker-ok="date"]')) {
                var d = calState.chosen;
                const value = String(d.y).padStart(4, '0') + '-' + pad(d.m) + '-' + pad(d.d);
                const commit = onCommit;
                close(true);
                commit(value);
                return;
            }
        });
        document.addEventListener('click', e => {
            if (dateTrigger && !dateDialog.contains(e.target) && !dateTrigger.contains(e.target))
                close();
        });
        document.addEventListener('keydown', e => {
            if (dateTrigger && e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                close(true);
            }
        }, true);
        const reposition = () => {
            if (dateTrigger)
                positionDatePicker();
        };
        addEventListener('resize', reposition);
        addEventListener('scroll', reposition, { passive: true });
        return { open, close };
    };
})();
