(function () {
    LocalAdmin.requireSession();
    const GC = RaineWebsiteContent, $ = id => document.getElementById(id);
    const f = {
        title: $('f-title'),
        slug: $('f-slug'),
        date: $('f-date'),
        description: $('f-description'),
        draft: $('f-draft')
    };
    const qSlug = new URLSearchParams(location.search).get('slug') || '';
    let photos = [], cover = '', originalSlug = '', sha = null, slugTouched = false, dirty = false, saving = false;
    const pathOf = slug => `${LocalAdmin.DIR.albums}/${slug}.json`;
    const esc = s => String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
    const btn = (act, i, icon, title, extra = '') => `<button type="button" data-act="${act}" data-i="${i}" title="${title}" aria-label="${title}" class="p-1.5 rounded-full hover:bg-md-surface-variant/60 ${extra}"><span class="material-symbols-rounded text-lg">${icon}</span></button>`;
    function render() {
        $('drop-hint').classList.toggle('hidden', photos.length > 0);
        $('photo-count').textContent = photos.length ? `(${photos.length})` : '';
        $('photo-grid').innerHTML = photos.map((p, i) => `
      <div class="rounded-2xl bg-md-surface-container-lowest border border-md-outline-variant/30 overflow-hidden">
        <div class="relative aspect-square bg-md-surface-container"><img src="${esc(LocalAdmin.previewUrl(p.src))}" alt="" class="w-full h-full object-cover" />
          ${p.src === cover ? '<span class="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-md bg-md-primary text-md-on-primary">COVER</span>' : ''}</div>
        <div class="p-2 space-y-2">
          <input data-caption="${i}" value="${esc(p.caption || '')}" placeholder="Caption" class="field !py-2 !rounded-xl !text-xs" />
          <div class="flex items-center justify-between">
            ${btn('left', i, 'arrow_back', 'Move earlier', i === 0 ? 'opacity-30 pointer-events-none' : '')}
            ${btn('cover', i, p.src === cover ? 'star' : 'star_border', 'Use as cover', p.src === cover ? 'text-md-primary' : '')}
            ${btn('del', i, 'delete', 'Remove photo', 'text-md-error')}
            ${btn('right', i, 'arrow_forward', 'Move later', i === photos.length - 1 ? 'opacity-30 pointer-events-none' : '')}
          </div></div></div>`).join('');
    }
    const touch = () => { dirty = true; };
    $('photo-grid').addEventListener('click', async (e) => {
        const b = e.target.closest('[data-act]');
        if (!b)
            return;
        const i = +b.dataset.i;
        if (b.dataset.act === 'cover') {
            try {
                const original = photos[i].src, choice = await RaineWebsiteCropper.open(LocalAdmin.previewUrl(original), { title: 'Crop album cover' });
                if (!choice)
                    return;
                if (choice.mode === 'original')
                    cover = original;
                else {
                    const u = await LocalAdmin.upload(choice.file);
                    LocalAdmin.blobs[u] = URL.createObjectURL(choice.file);
                    cover = u;
                }
                touch();
                render();
                RaineWebsite.toast(choice.mode === 'crop' ? 'Cropped cover selected' : 'Cover selected');
            }
            catch (ex) {
                RaineWebsite.toast(ex.message);
            }
            return;
        }
        touch();
        if (b.dataset.act === 'del') {
            if (photos[i].src === cover)
                cover = '';
            photos.splice(i, 1);
        }
        else {
            const j = b.dataset.act === 'left' ? i - 1 : i + 1;
            [photos[i], photos[j]] = [photos[j], photos[i]];
        }
        render();
    });
    $('photo-grid').addEventListener('input', e => {
        const c = e.target.closest('[data-caption]');
        if (c) {
            photos[+c.dataset.caption].caption = c.value;
            touch();
        }
    });
    async function addFiles(files) {
        const imgs = [...files].filter(x => x.type.startsWith('image/'));
        if (!imgs.length)
            return;
        RaineWebsite.toast(`Uploading ${imgs.length} photo${imgs.length > 1 ? 's' : ''}…`);
        let ok = 0;
        for (const file of imgs) {
            try {
                const u = await LocalAdmin.upload(file);
                LocalAdmin.blobs[u] = URL.createObjectURL(file);
                photos.push({ src: u, caption: '' });
                ok++;
            }
            catch (ex) {
                RaineWebsite.toast(ex.message);
            }
        }
        if (ok) {
            touch();
            if (!cover)
                cover = photos[0].src;
            render();
            RaineWebsite.toast(`Added ${ok} photo${ok > 1 ? 's' : ''}`);
        }
    }
    $('upload-btn').addEventListener('click', () => $('file-input').click());
    $('file-input').addEventListener('change', e => {
        addFiles(e.target.files);
        e.target.value = '';
    });
    const dz = $('dropzone');
    dz.addEventListener('dragover', e => {
        e.preventDefault();
        dz.classList.add('bg-md-primary-container/30');
    });
    dz.addEventListener('dragleave', () => dz.classList.remove('bg-md-primary-container/30'));
    dz.addEventListener('drop', e => {
        e.preventDefault();
        dz.classList.remove('bg-md-primary-container/30');
        addFiles(e.dataTransfer.files);
    });
    $('url-add').addEventListener('click', () => {
        const u = $('url-input').value.trim();
        if (!/^(https?:)?\/\//.test(u) && !u.startsWith('/'))
            return RaineWebsite.toast('Enter a full image URL (https://…)');
        photos.push({ src: u, caption: '' });
        if (!cover)
            cover = u;
        $('url-input').value = '';
        touch();
        render();
    });
    f.title.addEventListener('input', () => {
        if (!slugTouched)
            f.slug.value = GC.slugify(f.title.value);
        touch();
    });
    f.slug.addEventListener('input', () => {
        slugTouched = true;
        touch();
    });
    [f.date, f.description, f.draft].forEach(el => el.addEventListener('input', touch));
    addEventListener('beforeunload', e => {
        if (dirty) {
            e.preventDefault();
            e.returnValue = '';
        }
    });
    function setExisting() {
        $('heading').textContent = 'Edit album';
        $('delete-btn').classList.remove('hidden');
        $('delete-btn').classList.add('flex');
        const v = $('view-link');
        if (!f.draft.checked) {
            v.href = RaineWebsite.url(window.RaineHostedAdmin ? `/album/?slug=${originalSlug}` : `/album/${originalSlug}/`);
            v.classList.remove('hidden');
            v.classList.add('flex');
        }
        else
            v.classList.add('hidden');
    }
    async function save() {
        if (saving)
            return;
        saving = true;
        try {
            const title = f.title.value.trim();
            if (!title)
                throw new Error('Title is required.');
            const slug = GC.slugify(f.slug.value || title);
            if (!GC.SLUG_RE.test(slug))
                throw new Error('Invalid slug.');
            const renamed = originalSlug && slug !== originalSlug;
            if ((!originalSlug || renamed) && await LocalAdmin.exists(pathOf(slug)))
                throw new Error('An album with that slug already exists.');
            const text = GC.serializeAlbum({
                slug,
                title,
                date: f.date.value || GC.today(),
                description: f.description.value,
                draft: f.draft.checked,
                cover,
                photos
            });
            RaineWebsite.toast('Saving locally…');
            const newSha = await LocalAdmin.writeText(pathOf(slug), text, renamed || !originalSlug ? null : sha, `${originalSlug ? 'Update' : 'Add'} album: ${title}`);
            if (renamed)
                await LocalAdmin.remove(pathOf(originalSlug), sha, `Rename album ${originalSlug} -> ${slug}`);
            sha = newSha;
            originalSlug = slug;
            f.slug.value = slug;
            dirty = false;
            slugTouched = true;
            history.replaceState(null, '', `?slug=${slug}`);
            setExisting();
            RaineWebsite.toast(f.draft.checked ? 'Saved as draft (not published)' : window.RaineHostedConfig?.contentRepository ? 'Saved. Publication queued.' : window.RaineHostedAdmin ? 'Album published.' : 'Saved locally.');
        }
        catch (ex) {
            RaineWebsite.toast(ex.message);
        }
        finally {
            saving = false;
        }
    }
    $('save-btn').addEventListener('click', save);
    addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            save();
        }
    });
    $('delete-btn').addEventListener('click', async () => {
        if (!(await RaineWebsiteUI.confirm('Delete this album?', 'Uploaded image files will stay in content/uploads.', {
            confirmText: 'Delete',
            destructive: true
        })))
            return;
        try {
            await LocalAdmin.remove(pathOf(originalSlug), sha, `Delete album ${originalSlug}`);
            dirty = false;
            location.href = RaineWebsite.url('/admin/');
        }
        catch (ex) {
            RaineWebsite.toast(ex.message);
        }
    });
    (async () => {
        f.date.value = GC.today();
        f.draft.checked = true;
        render();
        if (qSlug && GC.SLUG_RE.test(qSlug)) {
            try {
                const r = await LocalAdmin.read(pathOf(qSlug)), a = GC.normAlbum(qSlug, JSON.parse(r.text));
                sha = r.sha;
                originalSlug = qSlug;
                slugTouched = true;
                photos = a.photos.map(p => ({ ...p }));
                cover = a.cover;
                f.title.value = a.title;
                f.slug.value = a.slug;
                f.date.value = a.date;
                f.description.value = a.description;
                f.draft.checked = a.draft;
                render();
                setExisting();
            }
            catch (ex) {
                RaineWebsite.toast(ex.message);
            }
        }
        dirty = false;
    })();
})();
