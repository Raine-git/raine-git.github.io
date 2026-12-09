(function () {
    LocalAdmin.requireSession();
    const GC = RaineWebsiteContent, $ = id => document.getElementById(id);
    const f = {
        title: $('f-title'),
        slug: $('f-slug'),
        date: $('f-date'),
        category: $('f-category'),
        tags: $('f-tags'),
        excerpt: $('f-excerpt'),
        cover: $('f-cover'),
        draft: $('f-draft'),
        body: $('f-body')
    };
    const qSlug = new URLSearchParams(location.search).get('slug') || '';
    let init = {
        slug: '',
        title: '',
        date: GC.today(),
        category: '',
        tags: '',
        excerpt: '',
        cover: '',
        draft: true,
        body: ''
    };
    let originalSlug = '', sha = null, slugTouched = false, dirty = false, saving = false;
    const pathOf = slug => `${LocalAdmin.DIR.blogs}/${slug}.md`;
    const fill = () => {
        for (const k of ['title', 'slug', 'date', 'category', 'tags', 'excerpt', 'cover', 'body'])
            f[k].value = init[k] || '';
        f.draft.checked = !!init.draft;
        renderPreview();
        if (visual)
            RaineWebsiteVisualMarkdown.fromMarkdown(visual, f.body.value, 'blog');
    };
    const msg = e => RaineWebsite.toast(e.message);
    let t;
    const preview = $('preview');
    const renderPreview = () => {
        const renderer = Markdown.renderBlog || Markdown.render;
        const html = renderer(f.body.value).replace(/src="(\/uploads\/[^"]+)"/g, (_, u) => `src="${LocalAdmin.previewUrl(u)}"`);
        preview.innerHTML = html || '<p class="text-md-on-surface-variant">Nothing to preview yet.</p>';
    };
    let editorMode = 'markdown', visual = $('blog-visual-editor');
    function setEditorMode(mode) {
        editorMode = mode;
        document.querySelectorAll('[data-blog-editor-mode]').forEach(b => {
            const on = b.dataset.blogEditorMode === mode;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
        $('blog-markdown-pane')?.classList.toggle('hidden', mode !== 'markdown');
        $('blog-visual-pane')?.classList.toggle('hidden', mode !== 'visual');
        if (mode === 'visual') {
            RaineWebsiteVisualMarkdown.fromMarkdown(visual, f.body.value, 'blog');
            visual.focus();
        }
        else
            f.body.focus();
        requestAnimationFrame(updateFormatButtons);
    }
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-blog-editor-mode]');
        if (b)
            setEditorMode(b.dataset.blogEditorMode);
    });
    visual?.addEventListener('input', () => {
        f.body.value = RaineWebsiteVisualMarkdown.toMarkdown(visual);
        dirty = true;
        clearTimeout(t);
        t = setTimeout(renderPreview, 80);
        updateFormatButtons();
    });
    f.body.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
            renderPreview();
            updateFormatButtons();
        }, 80);
    });
    function rangeContains(regex, text, pos) {
        regex.lastIndex = 0;
        let m;
        while ((m = regex.exec(text))) {
            if (pos >= m.index && pos <= m.index + m[0].length)
                return true;
            if (regex.lastIndex === m.index)
                regex.lastIndex++;
        }
        return false;
    }
    function markdownStates() {
        const text = f.body.value, pos = f.body.selectionStart || 0, lineStart = text.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
        let lineEnd = text.indexOf('\n', pos);
        if (lineEnd < 0)
            lineEnd = text.length;
        const line = text.slice(lineStart, lineEnd), before = text.slice(0, pos);
        return {
            bold: rangeContains(/\*\*[^*\n]+?\*\*/g, text, pos) || rangeContains(/__[^_\n]+?__/g, text, pos),
            italic: rangeContains(/(^|[^*])\*[^*\n]+?\*/g, text, pos) || rangeContains(/(^|\W)_[^_\n]+?_(?=\W|$)/g, text, pos),
            strike: rangeContains(/~~[^~\n]+~~/g, text, pos),
            title: /^\s*#\s/.test(line),
            h1: /^\s*##\s/.test(line),
            h2: /^\s*###\s/.test(line),
            h3: /^\s*####\s/.test(line),
            quote: /^\s*>\s?/.test(line),
            ul: /^\s*[-*+]\s+/.test(line),
            ol: /^\s*\d+[.)]\s+/.test(line),
            link: rangeContains(/\[[^\]\n]+\]\([^)]+\)/g, text, pos),
            code: rangeContains(/`[^`\n]+`/g, text, pos),
            codeblock: ((before.match(/```/g) || []).length % 2 === 1)
        };
    }
    function updateFormatButtons() {
        const st = editorMode === 'visual' && visual ? RaineWebsiteVisualMarkdown.activeFormats(visual) : markdownStates();
        document.querySelectorAll('#toolbar [data-md]').forEach(b => {
            const on = !!st[b.dataset.md];
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', String(on));
        });
    }
    ['keyup', 'click', 'select'].forEach(ev => f.body.addEventListener(ev, updateFormatButtons));
    if (visual)
        ['keyup', 'mouseup', 'focus'].forEach(ev => visual.addEventListener(ev, updateFormatButtons));
    document.addEventListener('selectionchange', () => {
        if (editorMode === 'visual' && visual && visual.contains(document.activeElement))
            updateFormatButtons();
    });
    function pane(name) {
        const write = name === 'write';
        $('blog-write-shell').classList.toggle('hidden', !write);
        $('preview-pane').classList.toggle('hidden', write);
        document.querySelectorAll('.pane-choice').forEach(b => b.classList.toggle('is-selected', b.dataset.pane === name));
    }
    const mq = matchMedia('(min-width: 1024px)');
    const layout = () => {
        if (mq.matches) {
            $('blog-write-shell').classList.remove('hidden');
            $('preview-pane').classList.remove('hidden');
        }
        else
            pane(document.querySelector('.pane-choice.is-selected')?.dataset.pane || 'write');
    };
    document.querySelectorAll('.pane-choice').forEach(b => b.addEventListener('click', () => pane(b.dataset.pane)));
    mq.addEventListener('change', layout);
    pane('write');
    layout();
    f.title.addEventListener('input', () => {
        if (!slugTouched)
            f.slug.value = GC.slugify(f.title.value);
    });
    f.slug.addEventListener('input', () => { slugTouched = true; });
    Object.values(f).forEach(el => el.addEventListener('input', () => { dirty = true; }));
    f.draft.addEventListener('change', () => { dirty = true; });
    addEventListener('beforeunload', e => {
        if (dirty) {
            e.preventDefault();
            e.returnValue = '';
        }
    });
    addEventListener('pageshow', e => {
        if (e.persisted)
            location.reload();
    });
    const ta = f.body;
    function replaceSel(fn) {
        const s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e);
        const r = fn(sel);
        ta.setRangeText(r.text, s, e, 'end');
        ta.setSelectionRange(s + r.from, s + r.to);
        ta.focus();
        ta.dispatchEvent(new Event('input'));
    }
    const wrap = (a, b, ph) => replaceSel(sel => {
        const m = sel || ph;
        return { text: a + m + b, from: a.length, to: a.length + m.length };
    });
    function linePrefix(prefix, numbered) {
        const s = ta.selectionStart, e = ta.selectionEnd, v = ta.value;
        const ls = v.lastIndexOf('\n', s - 1) + 1, le = v.indexOf('\n', e) === -1 ? v.length : v.indexOf('\n', e);
        const lines = v.slice(ls, le).split('\n').map((l, i) => (numbered ? `${i + 1}. ` : prefix) + l);
        ta.setRangeText(lines.join('\n'), ls, le, 'end');
        ta.focus();
        ta.dispatchEvent(new Event('input'));
    }
    const insert = text => {
        ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
        ta.focus();
        ta.dispatchEvent(new Event('input'));
    };
    async function uploadAndInsert(file) {
        if (!file || !file.type.startsWith('image/'))
            return;
        RaineWebsite.toast('Uploading ' + (file.name || 'image') + '…');
        try {
            const url = await LocalAdmin.upload(file);
            LocalAdmin.blobs[url] = URL.createObjectURL(file);
            const fallback = (file.name || 'image').replace(/\.[^.]+$/, '');
            const alt = await RaineWebsiteUI.prompt('Image subtitle / alt text', fallback, {
                label: 'Subtitle / alt text',
                confirmText: 'Add image'
            });
            if (alt === false)
                return;
            insert(`\n![${String(alt || '').replace(/[\]\n]/g, ' ')}](${url})\n`);
            RaineWebsite.toast('Image added');
        }
        catch (ex) {
            RaineWebsite.toast(ex.message);
        }
    }
    const fileInput = $('file-input');
    let fileMode = 'insert';
    async function uploadCoverSource(source, originalFile) {
        try {
            const choice = await RaineWebsiteCropper.open(source, { title: 'Crop blog cover' });
            if (!choice)
                return;
            const file = choice.mode === 'crop' ? choice.file : originalFile;
            if (!file)
                throw new Error('The original image is unavailable for upload.');
            const u = await LocalAdmin.upload(file);
            LocalAdmin.blobs[u] = URL.createObjectURL(file);
            f.cover.value = u;
            dirty = true;
            RaineWebsite.toast(choice.mode === 'crop' ? 'Cropped cover uploaded' : 'Cover uploaded');
        }
        catch (ex) {
            RaineWebsite.toast(ex.message);
        }
    }
    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        fileInput.value = '';
        if (!file)
            return;
        if (fileMode === 'cover')
            await uploadCoverSource(file, file);
        else
            uploadAndInsert(file);
    });
    $('cover-upload').addEventListener('click', () => {
        fileMode = 'cover';
        fileInput.click();
    });
    $('cover-crop')?.addEventListener('click', async () => {
        const src = f.cover.value.trim();
        if (!src)
            return RaineWebsite.toast('Add or upload a cover image first.');
        try {
            const choice = await RaineWebsiteCropper.open(LocalAdmin.previewUrl(src), { title: 'Crop blog cover' });
            if (!choice || choice.mode === 'original')
                return;
            const u = await LocalAdmin.upload(choice.file);
            LocalAdmin.blobs[u] = URL.createObjectURL(choice.file);
            f.cover.value = u;
            dirty = true;
            RaineWebsite.toast('Cropped cover uploaded');
        }
        catch (ex) {
            RaineWebsite.toast(ex.message);
        }
    });
    ta.addEventListener('paste', e => {
        const file = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/'));
        if (file) {
            e.preventDefault();
            uploadAndInsert(file);
        }
    });
    ta.addEventListener('dragover', e => e.preventDefault());
    ta.addEventListener('drop', e => {
        const file = [...(e.dataTransfer?.files || [])].find(x => x.type.startsWith('image/'));
        if (file) {
            e.preventDefault();
            uploadAndInsert(file);
        }
    });
    async function insertCodeBlock() {
        const lang = await RaineWebsiteUI.prompt('Code block language', 'javascript', {
            label: 'Language (CSS, JS, HTML…)',
            confirmText: 'Insert'
        });
        if (lang === false)
            return;
        const s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || 'code here';
        ta.setRangeText(`
\`\`\`${String(lang || '').trim()}
${sel}
\`\`\`
`, s, e, 'end');
        ta.focus();
        ta.dispatchEvent(new Event('input'));
    }
    const actions = {
        bold: () => wrap('**', '**', 'bold text'),
        italic: () => wrap('*', '*', 'italic text'),
        strike: () => wrap('~~', '~~', 'text'),
        code: () => replaceSel(sel => sel.includes('\n') ? {
            text: '```\n' + sel + '\n```',
            from: 4,
            to: 4 + sel.length
        } : {
            text: '`' + (sel || 'code') + '`',
            from: 1,
            to: 1 + (sel || 'code').length
        }),
        title: () => linePrefix('# '),
        h1: () => linePrefix('## '),
        h2: () => linePrefix('### '),
        h3: () => linePrefix('#### '),
        quote: () => linePrefix('> '),
        ul: () => linePrefix('- '),
        ol: () => linePrefix('', true),
        task: () => linePrefix('- [ ] '),
        link: () => replaceSel(sel => {
            const label = sel || 'link text';
            return { text: `[${label}](https://)`, from: label.length + 3, to: label.length + 11 };
        }),
        image: () => {
            fileMode = 'insert';
            fileInput.click();
        },
        table: () => insert('\n| Column A | Column B |\n|----------|----------|\n| Cell     | Cell     |\n'),
        hr: () => insert('\n\n---\n\n')
    };
    $('toolbar').addEventListener('click', async (e) => {
        const b = e.target.closest('[data-md]');
        if (!b)
            return;
        const action = b.dataset.md;
        if (action === 'codeblock') {
            if (editorMode === 'visual')
                setEditorMode('markdown');
            await insertCodeBlock();
            requestAnimationFrame(updateFormatButtons);
            return;
        }
        if (editorMode === 'visual' && ['bold', 'italic', 'title', 'h1', 'h2', 'h3', 'quote', 'ul', 'ol', 'link', 'code', 'hr'].includes(action)) {
            visual.focus();
            RaineWebsiteVisualMarkdown.command(action);
            visual.dispatchEvent(new Event('input', { bubbles: true }));
        }
        else if (actions[action])
            actions[action]();
        requestAnimationFrame(updateFormatButtons);
    });
    ta.addEventListener('keydown', e => {
        if (!(e.ctrlKey || e.metaKey))
            return;
        const k = e.key.toLowerCase();
        if (k === 'b') {
            e.preventDefault();
            actions.bold();
        }
        else if (k === 'i') {
            e.preventDefault();
            actions.italic();
        }
        else if (k === 'k') {
            e.preventDefault();
            actions.link();
        }
    });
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
                throw new Error('A post with that slug already exists.');
            const text = GC.serializeBlog({
                title,
                date: f.date.value || GC.today(),
                category: f.category.value,
                tags: f.tags.value,
                excerpt: f.excerpt.value,
                cover: f.cover.value,
                draft: f.draft.checked,
                body: f.body.value
            });
            RaineWebsite.toast('Saving locally…');
            const newSha = await LocalAdmin.writeText(pathOf(slug), text, renamed || !originalSlug ? null : sha, `${originalSlug ? 'Update' : 'Add'} post: ${title}`);
            if (renamed)
                await LocalAdmin.remove(pathOf(originalSlug), sha, `Rename post ${originalSlug} -> ${slug}`);
            sha = newSha;
            originalSlug = slug;
            f.slug.value = slug;
            dirty = false;
            slugTouched = true;
            history.replaceState(null, '', `?slug=${slug}`);
            setExisting();
            RaineWebsite.toast(f.draft.checked ? 'Saved as draft (not published)' : window.RaineHostedConfig?.contentRepository ? 'Saved. Publication queued.' : window.RaineHostedAdmin ? 'Article published.' : 'Saved locally.');
        }
        catch (ex) {
            msg(ex);
        }
        finally {
            saving = false;
        }
    }
    function setExisting() {
        $('heading').textContent = 'Edit post';
        $('delete-btn').classList.remove('hidden');
        $('delete-btn').classList.add('flex');
        const v = $('view-link');
        if (!f.draft.checked) {
            v.href = RaineWebsite.url(window.RaineHostedAdmin ? `/blog/?slug=${originalSlug}` : `/blog/${originalSlug}/`);
            v.classList.remove('hidden');
            v.classList.add('flex');
        }
        else
            v.classList.add('hidden');
    }
    $('save-btn').addEventListener('click', save);
    addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            save();
        }
    });
    $('delete-btn').addEventListener('click', async () => {
        if (!(await RaineWebsiteUI.confirm('Delete this post?', 'This removes the post from local storage.', {
            confirmText: 'Delete',
            destructive: true
        })))
            return;
        try {
            await LocalAdmin.remove(pathOf(originalSlug), sha, `Delete post ${originalSlug}`);
            dirty = false;
            location.href = RaineWebsite.url('/admin/');
        }
        catch (ex) {
            msg(ex);
        }
    });
    (async () => {
        if (qSlug && GC.SLUG_RE.test(qSlug)) {
            try {
                const r = await LocalAdmin.read(pathOf(qSlug));
                init = GC.parseBlog(qSlug, r.text);
                sha = r.sha;
                originalSlug = qSlug;
                slugTouched = true;
                fill();
                setExisting();
            }
            catch (ex) {
                msg(ex);
                fill();
            }
        }
        else
            fill();
        dirty = false;
        setEditorMode('markdown');
    })();
})();
