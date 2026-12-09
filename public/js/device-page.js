(function () {
    const D = window.RaineWebsiteDevice, $ = id => document.getElementById(id);
    const esc = s => String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
    const NA = 'Not exposed by this browser', yn = b => (b ? 'Yes' : 'No');
    const item = (title, sub) => `<div class="m3-item"><span class="flex-1 min-w-0"><span class="m3-title">${esc(title)}</span><span class="m3-sub">${esc(sub)}</span></span></div>`;
    const group = (title, rows) => `<div class="space-y-2"><p class="m3-section">${title}</p><div class="m3-group">${rows.filter(Boolean).join('')}</div></div>`;
    const dlg = $('id-dialog');
    if (dlg && dlg.parentElement !== document.body)
        document.body.appendChild(dlg);
    const openDlg = () => {
        $('id-value').textContent = D.format(D.getId());
        dlg.classList.remove('hidden');
        dlg.classList.add('flex');
        document.documentElement.classList.add('device-dialog-open');
        requestAnimationFrame(() => $('id-ok').focus());
    };
    const closeDlg = () => {
        dlg.classList.add('hidden');
        dlg.classList.remove('flex');
        document.documentElement.classList.remove('device-dialog-open');
        $('device-id').focus();
    };
    $('device-id').addEventListener('click', openDlg);
    $('id-ok').addEventListener('click', closeDlg);
    dlg.addEventListener('click', e => {
        if (e.target === dlg)
            closeDlg();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !dlg.classList.contains('hidden'))
            closeDlg();
    });
    $('id-copy').addEventListener('click', () => RaineWebsite.copy(D.getId(), 'Device ID copied'));
    $('id-reset').addEventListener('click', async () => {
        if (!(await RaineWebsiteUI.confirm('Generate a new Device ID?', 'This browser will look like a new device from now on.', {
            confirmText: 'Reset ID',
            destructive: true
        })))
            return;
        D.reset();
        $('id-value').textContent = D.format(D.getId());
        RaineWebsite.toast('New device ID generated');
    });
    if (location.hash === '#device-id')
        openDlg();
    D.collect().then(d => {
        const os = `${d.os.name} ${d.os.version}`.trim(), br = `${d.browser.name} ${d.browser.version}`.trim();
        const mem = d.memory ? (d.memory >= 8 ? '8 GB or more (browsers cap this value)' : `About ${d.memory} GB`) : NA;
        $('device-sections').innerHTML = [
            group('Device details', [item('Device name', d.device.name + (d.device.note ? ' · ' + d.device.note : '')),
                item('Device type', d.formFactor), item('Operating system', os), item('Browser', br + (d.browser.engine ? ` · ${d.browser.engine} engine` : ''))]),
            group('Hardware', [item('CPU threads', d.cores ? `${d.cores} logical cores` : NA), item('Architecture', d.arch || NA), item('Memory (approx.)', mem), item('Graphics (GPU)', d.gpu || NA),
                item('Touch points', d.touch ? `${d.touch} simultaneous touches` : 'No touch screen detected'), item('Primary input', d.pointer)]),
            group('Display', [item('Screen resolution', `${d.scr.w} × ${d.scr.h} px`), item('Pixel ratio', `${d.scr.dpr}× (${Math.round(d.scr.w * d.scr.dpr)} × ${Math.round(d.scr.h * d.scr.dpr)} physical px)`),
                item('Browser viewport', d.viewport), item('Colour depth', `${d.depth}-bit`), item('Wide colour (P3) / HDR', `${yn(d.wideGamut)} / ${yn(d.hdr)}`), d.orientation ? item('Orientation', d.orientation) : '']),
            group('Preferences & locale', [item('System colour scheme', d.prefersDark ? 'Dark' : 'Light'), item('Reduced motion', yn(d.prefersReducedMotion)), item('Increased contrast', yn(d.prefersContrast)),
                item('Language', d.language || NA), item('Time zone', d.timezone || NA)]),
            group('Network & power', [d.connection ? item('Connection', d.connection) : '', d.battery ? item('Battery', d.battery) : '', item('Online', yn(d.online)), item('Cookies enabled', yn(d.cookies))]),
            group('Browser string', [item('User agent', d.ua || NA)])
        ].join('');
        document.dispatchEvent(new Event('raine-website:round'));
    });
})();
