(function () {
    const $ = id => document.getElementById(id);
    LocalAdmin.requireSession();
    const socialTypes = [['spotify', 'Spotify'], ['lastfm', 'LastFM'], ['facebook', 'Facebook'], ['x', 'X / Twitter'], ['twitch', 'Twitch'], ['youtube', 'YouTube'], ['email', 'Email'], ['globe', 'Webpage'], ['github', 'GitHub'], ['pinterest', 'Pinterest'], ['tiktok', 'TikTok'], ['reddit', 'Reddit'], ['snapchat', 'Snapchat'], ['whatsapp', 'WhatsApp'], ['telegram', 'Telegram'], ['threads', 'Threads'], ['bluesky', 'Bluesky'], ['mastodon', 'Mastodon'], ['tumblr', 'Tumblr'], ['discord', 'Discord'], ['custom', 'Custom letter']];
    const contactIcons = ['mail', 'call', 'language', 'chat', 'alternate_email', 'location_on', 'calendar_month', 'person', 'link', 'contact_page'];
    let state = {}, dirty = false, saving = false;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
    function socialRow(x) {
        x = x || {};
        const opts = socialTypes.map(([v, l]) => `<option value="${v}"${v === (x.type || 'custom') ? ' selected' : ''}>${l}</option>`).join('');
        return `<div class="site-editor-row" data-social-row><div class="grid grid-cols-1 md:grid-cols-[10rem_1fr_1fr_1.2fr_auto] gap-3 items-end"><label class="md3-field"><span class="md3-field-label">Network</span><select data-social-type class="field">${opts}</select></label><label class="md3-field"><span class="md3-field-label">Name</span><input data-social-name class="field" value="${esc(x.name || '')}" /></label><label class="md3-field"><span class="md3-field-label">Handle</span><input data-social-handle class="field" value="${esc(x.handle || '')}" /></label><label class="md3-field"><span class="md3-field-label">URL</span><input data-social-url class="field" value="${esc(x.url || '')}" /></label><button type="button" class="bar-btn" data-row-remove aria-label="Remove"><span class="material-symbols-rounded">delete</span></button></div><label class="md3-field mt-3 ${x.type === 'custom' ? '' : 'hidden'}" data-letter-wrap><span class="md3-field-label">Custom icon letter</span><input data-social-letter maxlength="1" class="field" value="${esc(x.letter || '')}" /></label></div>`;
    }
    function contactRow(x) {
        x = x || {};
        const opts = contactIcons.map(v => `<option value="${v}"${v === (x.icon || 'contact_page') ? ' selected' : ''}>${v.replace(/_/g, ' ')}</option>`).join('');
        return `<div class="site-editor-row" data-contact-row><div class="grid grid-cols-1 md:grid-cols-[10rem_1fr_1fr_1.2fr_auto] gap-3 items-end"><label class="md3-field"><span class="md3-field-label">Icon</span><select data-contact-icon class="field">${opts}</select></label><label class="md3-field"><span class="md3-field-label">Label</span><input data-contact-title class="field" value="${esc(x.title || '')}" /></label><label class="md3-field"><span class="md3-field-label">Value</span><input data-contact-value class="field" value="${esc(x.value || '')}" /></label><label class="md3-field"><span class="md3-field-label">Action URL</span><input data-contact-url class="field" value="${esc(x.url || '')}" placeholder="mailto:, tel:, https://…" /></label><button type="button" class="bar-btn" data-row-remove aria-label="Remove"><span class="material-symbols-rounded">delete</span></button></div></div>`;
    }
    function renderLists() {
        const socials = Array.isArray(state.socials) ? state.socials : [], cards = state.contact && Array.isArray(state.contact.cards) ? state.contact.cards : [];
        $('site-social-list').innerHTML = socials.map(socialRow).join('') || '<p class="text-sm text-md-on-surface-variant">No social networks yet.</p>';
        $('site-contact-list').innerHTML = cards.map(contactRow).join('') || '<p class="text-sm text-md-on-surface-variant">No contact cards yet.</p>';
    }
    function fill() {
        state.home = state.home || {};
        state.home.aboutCard = state.home.aboutCard || {};
        state.about = state.about || {};
        state.contact = state.contact || {};
        $('site-profile-image').value = state.about.profileImage || '';
        $('site-profile-preview').src = LocalAdmin.previewUrl(state.about.profileImage || '/images/profile.jpeg');
        $('site-name').value = state.about.name || '';
        $('site-subtitle').value = state.about.subtitle || '';
        $('site-bio').value = state.about.bio || '';
        $('site-about-card-title').value = state.home.aboutCard.title || 'About & Contact';
        $('site-about-card-text').value = state.home.aboutCard.text || '';
        $('site-email').value = state.contact.email || '';
        renderLists();
    }
    function gather() {
        state.home = state.home || {};
        state.home.aboutCard = {
            title: $('site-about-card-title').value.trim(),
            text: $('site-about-card-text').value.trim()
        };
        state.about = state.about || {};
        state.about.profileImage = $('site-profile-image').value.trim();
        state.about.name = $('site-name').value.trim();
        state.about.subtitle = $('site-subtitle').value.trim();
        state.about.bio = $('site-bio').value.trim();
        state.contact = state.contact || {};
        state.contact.email = $('site-email').value.trim();
        state.socials = [...document.querySelectorAll('[data-social-row]')].map(r => ({
            type: r.querySelector('[data-social-type]').value,
            name: r.querySelector('[data-social-name]').value.trim(),
            handle: r.querySelector('[data-social-handle]').value.trim(),
            url: r.querySelector('[data-social-url]').value.trim(),
            letter: r.querySelector('[data-social-letter]')?.value.trim() || ''
        })).filter(x => x.name || x.url);
        state.contact.cards = [...document.querySelectorAll('[data-contact-row]')].map(r => ({
            icon: r.querySelector('[data-contact-icon]').value,
            title: r.querySelector('[data-contact-title]').value.trim(),
            value: r.querySelector('[data-contact-value]').value.trim(),
            url: r.querySelector('[data-contact-url]').value.trim()
        })).filter(x => x.title || x.value || x.url);
        return state;
    }
    const saveButton = $('site-save');
    let loaded = false;
    let uploading = false;
    function updateSaveButton() {
        saveButton.disabled = !loaded || saving || uploading;
        $('site-profile-upload').disabled = saveButton.disabled;
    }
    async function load() {
        updateSaveButton();
        try {
            state = await LocalAdmin.readSite();
            fill();
            loaded = true;
            updateSaveButton();
            dirty = false;
        }
        catch (e) {
            RaineWebsite.toast(e.message);
        }
    }
    $('site-save').addEventListener('click', async () => {
        if (!loaded || saving || uploading)
            return;
        saving = true;
        updateSaveButton();
        try {
            await LocalAdmin.writeSite(gather());
            dirty = false;
            RaineWebsite.toast('Site information saved');
        }
        catch (e) {
            RaineWebsite.toast(e.message);
        }
        finally {
            saving = false;
            updateSaveButton();
        }
    });
    $('site-social-add').addEventListener('click', () => {
        const host = $('site-social-list');
        if (host.children.length === 1 && !host.querySelector('[data-social-row]'))
            host.innerHTML = '';
        host.insertAdjacentHTML('beforeend', socialRow({ type: 'custom' }));
        dirty = true;
    });
    $('site-contact-add').addEventListener('click', () => {
        const host = $('site-contact-list');
        if (host.children.length === 1 && !host.querySelector('[data-contact-row]'))
            host.innerHTML = '';
        host.insertAdjacentHTML('beforeend', contactRow({ icon: 'contact_page' }));
        dirty = true;
    });
    document.addEventListener('click', e => {
        const rm = e.target.closest('[data-row-remove]');
        if (rm) {
            rm.closest('.site-editor-row')?.remove();
            dirty = true;
        }
    });
    document.addEventListener('change', e => {
        if (e.target.matches('[data-social-type]')) {
            const row = e.target.closest('[data-social-row]');
            row.querySelector('[data-letter-wrap]').classList.toggle('hidden', e.target.value !== 'custom');
        }
        if ($('site-editor').contains(e.target))
            dirty = true;
    });
    document.addEventListener('input', e => {
        if ($('site-editor').contains(e.target)) {
            dirty = true;
            if (e.target.id === 'site-profile-image')
                $('site-profile-preview').src = LocalAdmin.previewUrl(e.target.value || '/images/profile.jpeg');
        }
    });
    const file = $('site-profile-file');
    $('site-profile-upload').addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
        const f = file.files[0];
        file.value = '';
        if (!f)
            return;
        try {
            uploading = true;
            updateSaveButton();
            RaineWebsite.toast('Preparing profile picture.');
            const url = await LocalAdmin.upload(f);
            LocalAdmin.blobs[url] = URL.createObjectURL(f);
            $('site-profile-image').value = url;
            $('site-profile-preview').src = LocalAdmin.previewUrl(url);
            dirty = true;
            RaineWebsite.toast('Picture ready. Save to update your profile.');
        }
        catch (e) {
            RaineWebsite.toast(e.message);
        } finally {
            uploading = false;
            updateSaveButton();
        }
    });
    addEventListener('beforeunload', e => {
        if (dirty) {
            e.preventDefault();
            e.returnValue = '';
        }
    });
    load();
})();
