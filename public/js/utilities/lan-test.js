(() => {
    const el = name => document.getElementById('lan-' + name);
    function updateLabel(name, message, animate = true) {
        const node = el(name);
        if (node.textContent === message) return;
        const hadText = Boolean(node.textContent);
        node.textContent = message;
        if (!animate || !hadText || !node.getClientRects().length) return;
        const style = getComputedStyle(node);
        const duration = style.getPropertyValue('--lan-fade') ? 180 * Number(style.getPropertyValue('--motion-scale').trim() || 1) : 0;
        if (duration > 0 && node.animate && node.getAnimations) {
            node.getAnimations().filter(animation => animation.id === 'lan-label').forEach(animation => animation.cancel());
            node.animate([{ opacity: .55 }, { opacity: 1 }], { id: 'lan-label', duration, easing: 'ease-out' });
        }
    }
    const status = message => updateLabel('status', message, !message.startsWith('Ping '));
    const packet = new Uint8Array(16384);
    crypto.getRandomValues(packet);
    const batchSize = 64 * packet.length;
    let session;
    const options = { kind: 'full', packet: '64', count: '40', transfer: 'speed', size: '16', stress: 'off' };
    const groups = [...el('controls').querySelectorAll('[data-option]')];
    const fields = [...el('controls').querySelectorAll('[data-field]')];
    const durations = { off: 'Run the test once.', multiple: 'Run the test a set number of times, with an interval between runs.', on: 'Run continuously until either device stops the test.' };
    function activeField(key, settings) {
        if (settings.kind === 'full') return false;
        if (key === 'runs' || key === 'interval') return settings.stress === 'multiple';
        if (key === 'size') return settings.kind === 'transfer' && settings.transfer === 'amount' && settings.size === 'custom';
        return settings.kind === 'ping' && settings[key] === 'custom';
    }
    function amount(settings, key) {
        return Number(settings[key] === 'custom' ? settings.custom[key] : settings[key]);
    }
    function renderOptions(locked = false) {
        updateLabel('mode-help', options.kind === 'full' ? 'Measures ping and transfer speed between both devices' : options.kind === 'ping'
            ? 'Tests ping and connection stability between devices'
            : 'Tests transfer speeds between devices');
        updateLabel('duration-help', durations[options.stress]);
        for (const field of fields) field.hidden = !activeField(field.dataset.field, options);
        for (const group of groups) {
            const key = group.dataset.option;
            group.hidden = (options.kind === 'full' && key !== 'kind') || (['count','packet'].includes(key) && options.kind !== 'ping') ||
                (key === 'transfer' && options.kind !== 'transfer') ||
                (key === 'size' && (options.kind !== 'transfer' || options.transfer !== 'amount'));
            for (const button of group.querySelectorAll('button')) {
                const selected = button.value === options[key];
                button.classList.toggle('is-selected', selected);
                button.setAttribute('aria-pressed', String(selected));
                button.disabled = locked;
            }
        }
    }
    for (const group of groups) group.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || button.disabled) return;
        options[group.dataset.option] = button.value;
        renderOptions();
    });
    renderOptions();

    const digits = [...el('entry').querySelectorAll('input')];
    function setEntryMode(boxes, guest) {
        el('entry').hidden = !boxes;
        el('input').hidden = el('input-label').hidden = boxes;
        el('manual').hidden = !guest;
        el('manual').textContent = boxes ? 'Use manual offer' : 'Use six-digit code';
        el('apply').disabled = boxes && digits.some(field => !field.value);
    }
    function fillDigits(start, text) {
        const numbers = text.replace(/\D/g, '').slice(0, 6);
        if (numbers.length === 6) start = 0;
        digits[start].value = '';
        for (let i = 0; i < numbers.length && start+i < 6; i++) digits[start+i].value = numbers[i];
        el('apply').disabled = digits.some(field => !field.value);
        digits[Math.min(5, start+numbers.length)].focus();
    }
    digits.forEach((field, index) => {
        field.onfocus = () => field.select();
        field.oninput = () => fillDigits(index, field.value);
        field.onpaste = event => {
            event.preventDefault();
            fillDigits(index, event.clipboardData.getData('text'));
        };
        field.onkeydown = event => {
            if (event.key === 'Backspace' && !field.value && index > 0) {
                event.preventDefault();
                fillDigits(index-1, '');
            } else if (event.key === 'Enter' && !el('apply').disabled) el('apply').click();
        };
    });
    el('manual').onclick = () => {
        setEntryMode(el('entry').hidden, true);
        (el('entry').hidden ? el('input') : digits[0]).focus();
    };

    let reconnectAsHost;
    function end(message, reconnect = false) {
        const old = session;
        session = null;
        el('reconnect').hidden = !reconnect;
        if (old) reconnectAsHost = old.host;
        updateLabel('connection', 'Disconnected');
        if (old) {
            clearTimeout(old.timer);
            clearTimeout(old.gatherTimer);
            old.waiter?.reject(new Error('Session ended.'));
            old.pc.close();
        }
        for (const id of ['reset', 'in', 'out', 'start', 'stop', 'controls']) el(id).hidden = true;
        for (const id of ['create', 'join']) {
            el(id).hidden = false;
            el(id).disabled = false;
        }
        el('create').textContent = 'Create test';
        el('join').textContent = 'Join test';
        el('show-offer').hidden = true;
        el('summary').hidden = el('meter').hidden = true;
        renderOptions();
        el('input').value = el('code').value = '';
        status(message);
    }


    const ipHint = 'Hidden by this browser. Check Wi-Fi or Ethernet details in your device settings.';
    function showAddresses(addresses) {
        const unique = [...new Set(addresses.filter(Boolean))];
        if (unique.length) el('ip').textContent = unique.join(', ');
    }
    if (window.RaineHostedConfig) {
        el('ip').textContent = 'Create or join a test to check.';
    } else {
        el('ip').textContent = ipHint;
        fetch(RaineWebsite.url('/api/lan/address'), { cache: 'no-store' })
            .then(response => response.json()).then(data => showAddresses(data.addresses)).catch(() => {});
    }
    async function api(action, data) {
        const config = window.RaineHostedConfig;
        const endpoint = config ? config.url + '/rest/v1/rpc/lan_pair' : window.RaineWebsite.url('/api/lan/' + action);
        const response = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json', ...(config ? { apikey: config.publishableKey } : {}) },
            body: JSON.stringify(config ? { action, payload: data } : data), cache: 'no-store'
        });
        const result = await response.json();
        if (!response.ok || result.error) throw new Error(result.error || 'Pairing unavailable.');
        return result;
    }
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const channelPending = s => s.channel?.readyState !== 'open';

    async function makeRoom(s, sdp) {
        let room;
        try {
            room = await api('create', { sdp });
            if (!/^\d{6}$/.test(room.code) || !room.token) throw Error('Invalid pairing code.');
        }
        catch {
            if (session === s && channelPending(s)) {
                el('create').hidden = true;
                el('show-offer').hidden = false;
                status('Six-digit pairing is unavailable. Choose Use manual offer to continue.');
            }
            return;
        }
        if (session !== s || !channelPending(s)) return;
        el('create').hidden = true;
        el('code').value = room.code;
        el('code').hidden = true;
        el('digits').hidden = false;
        el('digits').setAttribute('aria-label', 'Pairing code ' + room.code.split('').join(' '));
        el('digits').replaceChildren(...room.code.split('').map(digit => {
            const square = document.createElement('span');
            square.textContent = digit;
            square.setAttribute('aria-hidden', 'true');
            return square;
        }));
        el('code-label').textContent = 'Pairing code';
        el('out').hidden = false;
        el('in').hidden = true;
        status('Open this page on the other device. Click on "Join test" and enter the pairing code seen above');
        try {
            while (session === s && channelPending(s)) {
                await sleep(900);
                if (session !== s) return;
                const result = await api('poll', room);
                if (result.sdp) {
                    await s.pc.setRemoteDescription({ type: 'answer', sdp: result.sdp });
                    if (session === s && channelPending(s)) deadline(s, 'Could not reach the other device.');
                    return;
                }
            }
        } catch (error) { if (session === s) end(error.message); }
    }

    function deadline(s, message) {
        clearTimeout(s.timer);
        s.timer = setTimeout(() => { if (session === s) end(message); }, 30000);
    }

    function sendBatch(channel) {
        for (let sent = 0; sent < batchSize; sent += packet.length) channel.send(packet);
    }

    function attach(s, channel) {
        s.channel = channel;
        channel.binaryType = 'arraybuffer';
        channel.onopen = () => {
            if (session !== s) return;
            clearTimeout(s.timer);
            el('create').hidden = el('join').hidden = el('show-offer').hidden = true;
            el('in').hidden = el('out').hidden = true;
            updateLabel('connection', s.host ? 'Connected as host' : 'Connected as joining device');
            el('start').hidden = false;
            el('controls').hidden = false;
            status('Connected. Either device can start a test.');
        };
        if (channel.readyState === 'open') channel.onopen();
        channel.onclose = channel.onerror = () => {
            if (session === s) end('Connection lost. Reconnect to pair the devices again.', true);
        };
        channel.onmessage = ({ data }) => {
            if (session !== s) return;
            if (typeof data !== 'string') {
                s.bytes += data.byteLength ?? data.size ?? 0;
                return;
            }
            if (data.startsWith('{')) {
                let message;
                try { message = JSON.parse(data); } catch { return; }
                if (s.host && message.type === 'start' && !s.running) run(s, message.settings);
                if (s.host && message.type === 'stop') s.stopped = true;
                if (!s.host && message.type === 'view') display(message.view);
                return;
            }
            if (s.host) {
                if (s.waiter?.expected === data) s.waiter.resolve();
                return;
            }
            if (data.startsWith('ping:')) { channel.send('pong'); return; }
            switch (data) {
                case 'ping': channel.send('pong'); break;
                case 'upload-end':
                    if (s.bytes === batchSize) channel.send('received');
                    s.bytes = 0;
                    break;
                case 'download':
                    sendBatch(channel);
                    channel.send('sent');
                    break;
                case 'testing': status('Test in progress. Keep this tab visible.'); break;
                case 'finished': status('Test complete. Results are displayed on the host device.'); break;
            }
        };
    }

    function connect(host) {
        el('reconnect').hidden = true;
        updateLabel('connection', 'Pairing devices…');
        el('summary').hidden = el('history').hidden = el('results').hidden = el('meter').hidden = true;
        const pc = new RTCPeerConnection({ iceServers: [] });
        const s = session = { pc, host, bytes: 0 };
        el('out').hidden = el('digits').hidden = el('show-offer').hidden = true;
        const activeButton = el(host ? 'create' : 'join');
        el(host ? 'join' : 'create').hidden = true;
        activeButton.hidden = false;
        activeButton.disabled = true;
        activeButton.textContent = host ? 'Generating...' : 'Joining...';
        el('reset').hidden = false;
        pc.onconnectionstatechange = () => {
            if (session === s && pc.connectionState === 'failed') end('Could not connect. Check that both devices can reach each other on this network.', true);
        };
        function finishGathering() {
            if (session !== s || s.descriptionSent || !pc.localDescription) return;
            s.descriptionSent = true;
            clearTimeout(s.gatherTimer);
            clearTimeout(s.timer);
            const { type, sdp } = pc.localDescription;
            const addresses = [...sdp.matchAll(/^a=candidate:\S+ \d+ \S+ \d+ (\S+) \d+ typ host\b/gmi)]
                .map(match => match[1]).filter(address => /^[\d.]+$/.test(address) || /^[\da-f:]+$/i.test(address) && address.includes(':'));
            if (addresses.length) showAddresses(addresses);
            else if (window.RaineHostedConfig) el('ip').textContent = ipHint;
            // A guest can initiate checks against candidates supplied by the host.
            if (host && !/^a=candidate:/m.test(sdp)) return end('No local connection candidates were available in this browser.');
            if (host) {
                makeRoom(s, sdp);
                return;
            } else if (s.room) {
                api('answer', { ...s.room, sdp }).then(() => {
                    if (session === s && channelPending(s)) {
                        status('Answer sent. Connecting…');
                        deadline(s, 'Pairing codes exchanged, but the devices could not reach each other on this LAN.');
                    }
                }).catch(error => { if (session === s) end(error.message); });
                return;
            }
            showManualDescription(type, sdp, host);
        }
        function showManualDescription(type, sdp, host) {
            el('digits').hidden = true;
            el('code').hidden = false;
            el('code').value = btoa(JSON.stringify({ type, sdp }));
            el('code-label').textContent = host ? 'Offer code' : 'Answer code';
            el('out').hidden = false;
            el('in').hidden = !host;
            status(host ? 'Send the offer to the joining device, then paste its answer below.' : 'Send this answer back to the host device.');
        }
        el('show-offer').onclick = () => {
            if (session !== s || !host) return;
            el('show-offer').hidden = true;
            showManualDescription('offer', pc.localDescription.sdp, true);
        };
        s.localDescriptionReady = () => {
            if (s.descriptionSent || session !== s) return;
            if (pc.iceGatheringState === 'complete') return finishGathering();
            // Some browsers gather usable candidates before signalling completion.
            s.gatherTimer = setTimeout(() => {
                if (!host || /^a=candidate:/m.test(pc.localDescription?.sdp || '')) finishGathering();
            }, 5000);
        };
        pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === 'complete') finishGathering();
        };
        pc.onicecandidate = event => {
            if (event.candidate === null) finishGathering();
        };
        if (host) attach(s, pc.createDataChannel('lan-test'));
        else pc.ondatachannel = event => attach(s, event.channel);
        return s;
    }

    async function prepare(host) {
        let s;
        try {
            s = connect(host);
            digits.forEach(field => { field.value = ''; });
            setEntryMode(!host, !host);
            el('input-label').textContent = host ? 'Answer from the joining device' : 'Six-digit code or manual offer';
            if (!host) {
                el('in').hidden = false;
                digits[0].focus();
                status('Enter the code shown on the host device.');
                return;
            }
            status('Preparing offer…');
            deadline(s, 'Pairing timed out. Create a new test.');
            await s.pc.setLocalDescription(await s.pc.createOffer());
            s.localDescriptionReady();
        } catch { if (!session || session === s) end('Could not start WebRTC in this browser.'); }
    }

    el('apply').onclick = async () => {
        const s = session;
        if (!s) return;
        let remote;
        try {
            const input = el('entry').hidden ? el('input').value.trim() : digits.map(field => field.value).join('');
            if (!s.host && /^\d{6}$/.test(input)) {
                el('apply').disabled = true;
                try {
                    const answer = await api('join', { code: input });
                    if (session !== s) return;
                    s.room = { code: input, token: answer.token };
                    remote = { type: 'offer', sdp: answer.sdp };
                } catch (error) { status(error.message); return; }
                finally { el('apply').disabled = false; }
            } else remote = JSON.parse(atob(input));
            if (remote.type !== (s.host ? 'answer' : 'offer') || typeof remote.sdp !== 'string') throw Error();
        } catch { status('Paste the complete pairing code from the other device.'); return; }
        el('in').hidden = true;
        try {
            status('Connecting…');
            deadline(s, 'Connection timed out. Check the pairing codes and local network.');
            await s.pc.setRemoteDescription(remote);
            if (!s.host) {
                await s.pc.setLocalDescription(await s.pc.createAnswer());
                s.localDescriptionReady();
            }
        } catch { if (session === s) end('Pairing failed. Start a new session on both devices.'); }
    };

    function exchange(s, expected, send) {
        return new Promise((resolve, reject) => {
            if (session !== s || s.channel.readyState !== 'open') return reject(new Error('Connection closed.'));
            s.waiter = { expected, reject, resolve() {
                clearTimeout(s.timer);
                s.waiter = null;
                resolve();
            } };
            deadline(s, 'The other device stopped responding.');
            send();
        });
    }

    function display(view) {
        el('start').hidden = view.running;
        el('stop').hidden = !view.running;
        Object.assign(options, view.settings);
        el('controls').hidden = true;
        el('summary').disabled = view.running;
        el('summary').setAttribute('aria-expanded', 'false');
        el('edit-hint').hidden = view.running;
        el('summary').hidden = false;
        updateLabel('description', view.summary);
        for (const field of fields) {
            const value = view.settings.custom[field.dataset.field];
            if (value !== undefined) field.querySelector('input').value = value;
        }
        renderOptions(view.running);
        if (view.resetLog) {
            el('laps').replaceChildren();
            updateLabel('average', 'Waiting for a completed lap.');
        }
        el('history').hidden = view.settings.stress === 'off';
        if (view.lapResult) {
            const entry = document.createElement('li');
            entry.textContent = view.lapResult;
            el('laps').prepend(entry);
            updateLabel('average', view.average);
        }
        el('results').hidden = false;
        el('speeds').hidden = view.settings.kind === 'ping';
        el('response').hidden = view.settings.kind === 'transfer';
        const pingOnly = view.settings.kind === 'ping';
        el('response').className = pingOnly ? 'lan-speeds font-extrabold' : 'lan-response';
        el('ping-range').hidden = !view.pingRange || el('response').hidden;
        el('ping-range').textContent = view.pingRange || '';
        el('meter').hidden = !view.running;
        for (const key of ['latency', 'stability'])
            el(key).textContent = view[key] || '—';
        const host = session?.host;
        el('download').textContent = (view[host ? 'reverse' : 'forward'] || '—').split(' ')[0];
        el('upload').textContent = (view[host ? 'forward' : 'reverse'] || '—').split(' ')[0];
        const unit = (view.phase || view.mode) === 'ping' ? 'ms' : 'Mbps';
        const limit = Math.max(unit === 'ms' ? 10 : 100, 10 ** Math.ceil(Math.log10(Math.max(1, view.value))));
        const ticks = el('scale').children;
        for (let i = 0; i < ticks.length; i++) ticks[i].textContent = limit * i / (ticks.length - 1);
        el('needle').style.transform = 'rotate(' + (-135 + 270 * view.value / limit) + 'deg)';
        el('arc').setAttribute('stroke-dasharray', (100 * view.value / limit) + ' 100');
        el('reading').textContent = view.waitSeconds
            ? 'wait... (' + view.waitSeconds + 's)'
            : view.value.toFixed(1) + ' ' + unit;
        el('range').textContent = '0 – ' + limit + ' ' + unit;
        el('latest').textContent = view.completedRuns
            ? 'Average of ' + view.completedRuns + (view.completedRuns === 1 ? ' run' : ' runs')
            : 'Latest result';
        el('latest').hidden = view.running || (!view.completedRuns && view.message !== 'Test complete.');
        status(view.message);
    }

    async function run(s, settings) {
        if (s.running || !settings || !groups.every(group =>
            [...group.querySelectorAll('button')].some(button => button.value === settings[group.dataset.option]))) return;
        if (settings.kind === 'full') settings = { ...settings, packet: '64', count: '10', transfer: 'speed', stress: 'off' };
        const mode = settings.kind === 'transfer' ? settings.transfer : settings.kind;
        for (const field of fields) {
            if (!activeField(field.dataset.field, settings)) continue;
            const input = field.querySelector('input');
            const value = settings.custom?.[field.dataset.field];
            if (!Number.isInteger(value) || value < Number(input.min) || value > Number(input.max)) return;
        }
        const size = amount(settings, 'size');
        const count = amount(settings, 'count');
        const ping = 'ping:'.padEnd(amount(settings, 'packet'), '.');
        s.running = true;
        s.stopped = false;
        const view = { mode, settings, running: true, value: 0, message: 'Measuring…' };
        const runs = settings.stress === 'multiple' ? settings.custom.runs : settings.stress === 'on' ? Infinity : 1;
        const interval = settings.stress === 'multiple' ? settings.custom.interval : 0;
        const test = mode === 'full' ? 'Full (automatic) · ping and speed in both directions' : mode === 'ping' ? 'Ping and stability · ' + count + ' pings × ' + ping.length + ' B'
            : 'Data transfer · ' + (mode === 'amount' ? size + ' MiB' : '5 seconds') + ' per direction';
        const duration = settings.stress === 'multiple' ? runs + ' runs · ' + interval + ' s between runs'
            : settings.stress === 'on' ? 'Stress · until stopped' : 'Single run';
        view.summary = test + ' · ' + duration;
        let lap = 0;
        const totals = [0, 0];
        let averages = [];
        let completedRuns = 0;
        let overallMin = Infinity, overallMax = 0;
        function publish() {
            if (session !== s) return;
            display(view);
            s.channel.send(JSON.stringify({ type: 'view', view }));
        }
        try {
            view.resetLog = true;
            publish();
            delete view.resetLog;
            do {
                lap++;
                const started = performance.now();
                const values = [0, 0];
                let minimum = Infinity, maximum = 0;
                if (mode === 'ping' || mode === 'full') {
                    view.phase = 'ping';
                    let total = 0, previous = 0;
                    let differences = 0;
                    for (let i = 0; i < count && !s.stopped; i++) {
                        const start = performance.now();
                        await exchange(s, 'pong', () => s.channel.send(ping));
                        view.value = performance.now() - start;
                        if (i) differences += Math.abs(view.value - previous);
                        previous = view.value;
                        total += view.value;
                        minimum = Math.min(minimum, view.value);
                        maximum = Math.max(maximum, view.value);
                        values[0] = total / (i + 1);
                        values[1] = i ? differences / i : 0;
                        view.latency = values[0].toFixed(1);
                        view.stability = i ? values[1].toFixed(1) : '-';
                        view.pingRange = 'Ping range: ' + minimum.toFixed(1) + '–' + maximum.toFixed(1) + ' ms';
                        view.message = 'Ping ' + (i+1) + ' of ' + count;
                        publish();
                        await sleep(100);
                    }
                }
                if (mode !== 'ping' && !s.stopped) {
                    view.phase = 'speed';
                    for (const direction of ['forward', 'reverse']) {
                        let bytes = 0;
                        const start = performance.now();
                        let lastUpdate = start;
                        while (!s.stopped && (mode === 'amount' ? bytes < size * batchSize : performance.now()-start < 5000)) {
                            const forward = direction === 'forward';
                            s.bytes = 0;
                            await exchange(s, forward ? 'received' : 'sent', () => {
                                if (forward) sendBatch(s.channel);
                                s.channel.send(forward ? 'upload-end' : 'download');
                            });
                            if (!forward && s.bytes !== batchSize) throw new Error('Incomplete transfer.');
                            bytes += batchSize;
                            const now = performance.now();
                            view.value = bytes * 8 / (now-start) / 1000;
                            values[direction === 'forward' ? 0 : 1] = view.value;
                            view[direction] = view.value.toFixed(1) + ' Mbps · ' + (bytes/batchSize) + ' MiB in ' + ((now-start)/1000).toFixed(2) + ' s';
                            view.message = forward ? 'Host to joining device' : 'Joining device to host';
                            if (now-lastUpdate >= 150) { publish(); lastUpdate = now; }
                        }
                    }
                }
                if (!s.stopped && settings.stress !== 'off') {
                    totals[0] += values[0];
                    totals[1] += values[1];
                    completedRuns++;
                    averages = totals.map(total => total / completedRuns);
                    overallMin = Math.min(overallMin, minimum);
                    overallMax = Math.max(overallMax, maximum);
                    const format = ([a,b]) => mode === 'ping'
                        ? a.toFixed(1) + ' ms avg. ping · ' + (count > 1 ? b.toFixed(1) + ' ms jitter' : 'Jitter unavailable')
                        : a.toFixed(1) + ' Mbps host to peer · ' + b.toFixed(1) + ' Mbps peer to host';
                    view.lapResult = 'Lap ' + lap + ' · ' + ((performance.now()-started)/1000).toFixed(1) + ' s · ' + format(values);
                    view.average = lap + ' completed · ' + format(averages);
                    publish();
                    delete view.lapResult;
                    if (lap < runs && interval) {
                        view.value = 0;
                        view.message = 'Waiting for lap ' + (lap + 1) + ' of ' + runs;
                        const until = performance.now() + interval * 1000;
                        while (session === s && !s.stopped) {
                            const remaining = until - performance.now();
                            if (remaining <= 0) break;
                            const seconds = Math.ceil(remaining / 1000);
                            if (seconds !== view.waitSeconds) {
                                view.waitSeconds = seconds;
                                publish();
                            }
                            await sleep(Math.min(100, remaining));
                        }
                        delete view.waitSeconds;
                        if (session === s && !s.stopped) {
                            view.message = 'Starting lap ' + (lap + 1) + ' of ' + runs;
                            publish();
                        }
                    }
                }
            } while (lap < runs && !s.stopped && session === s);
            if (settings.stress === 'multiple') {
                view.completedRuns = completedRuns;
                if (mode === 'ping') {
                    view.latency = averages[0]?.toFixed(1);
                    view.stability = count > 1 ? averages[1]?.toFixed(1) : undefined;
                    view.pingRange = completedRuns
                        ? 'Ping range: ' + overallMin.toFixed(1) + '–' + overallMax.toFixed(1) + ' ms'
                        : '';
                } else {
                    view.forward = averages[0]?.toFixed(1);
                    view.reverse = averages[1]?.toFixed(1);
                }
            }
            view.running = false;
            view.message = s.stopped ? 'Test stopped.' : 'Test complete.';
            publish();
        } catch (error) { if (session === s) end(error.message, true); }
        finally { s.running = false; }
    }
    el('summary').onclick = () => {
        if (!session || el('summary').disabled) return;
        el('summary').setAttribute('aria-expanded', 'true');
        el('summary').hidden = el('meter').hidden = true;
        el('controls').hidden = false;
        el('controls').querySelector('[aria-pressed="true"]')?.focus();
    };
    el('start').onclick = () => {
        const settings = { ...options, custom: {} };
        for (const field of fields) {
            if (!activeField(field.dataset.field, settings)) continue;
            const input = field.querySelector('input');
            if (!input.reportValidity()) return;
            settings.custom[field.dataset.field] = input.valueAsNumber;
        }
        if (session.host) run(session, settings);
        else session.channel.send(JSON.stringify({ type: 'start', settings }));
    };
    el('stop').onclick = async () => {
        const current = session;
        const confirmed = await window.RaineWebsiteUI.confirm('Stop test?', 'This stops the current test on both devices. Completed laps will be kept.', { confirmText: 'Stop test', destructive: true });
        if (!confirmed || !current || current !== session || el('stop').hidden) return;
        if (session.host) session.stopped = true;
        else session.channel.send('{"type":"stop"}');
    };
    el('create').onclick = () => prepare(true);
    el('join').onclick = () => prepare(false);
    el('reset').onclick = async () => {
        const current = session;
        const confirmed = await window.RaineWebsiteUI.confirm('End session?', 'This disconnects both devices and stops any running test.', { confirmText: 'End session', destructive: true });
        if (confirmed && current && current === session) end('Session ended.', true);
    };
    el('reconnect').onclick = () => prepare(reconnectAsHost);
    el('copy').onclick = async () => {
        try { await navigator.clipboard.writeText(el('code').value); }
        catch { el('code').hidden = false; el('code').select(); status('Copy the selected code and send it to the other device.'); }
    };
    addEventListener('pagehide', () => { if (session) end('Session ended.'); });
    if (!window.RTCPeerConnection) {
        el('create').disabled = el('join').disabled = true;
        status('This browser does not support WebRTC data channels.');
    }
})();
