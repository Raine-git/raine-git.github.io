(function () {
    const $ = id => document.getElementById(id), editor = $('md-editor'), visual = $('md-visual-editor'), preview = $('md-preview');
    if (!editor || !preview)
        return;
    const controls = {
        bodyFont: $('md-body-font'),
        headingFont: $('md-heading-font'),
        bodyCustom: $('md-body-custom'),
        headingCustom: $('md-heading-custom'),
        size: $('md-size'),
        text: $('md-text'),
        bg: $('md-bg'),
        accent: $('md-accent')
    };
    for (let n = 1; n <= 72; n++) {
        const o = document.createElement('option');
        o.value = String(n);
        o.textContent = n + ' pt';
        if (n === 13)
            o.selected = true;
        controls.size.appendChild(o);
    }
    const sample = `# Markdown Studio\n\nWrite **Markdown** here and see it rendered instantly.\nThis line stays on its own line.\nAnd this one does too.\n\n## Extended Markdown\n\n- [x] Task lists\n- ==Highlighted text==\n- H~2~O and X^2^\n\n\`\`\`javascript\nconsole.log('Code block');\n\`\`\`\n\n> Markdown is cool!`;
    try {
        localStorage.removeItem('raine-website-markdown-draft');
    }
    catch (e) { }
    editor.value = sample;
    let dirty = false, mode = 'markdown', syncing = false, selectedExport = 'pdf', coverData = '', coverName = '';
    requestAnimationFrame(async () => {
        const ok = await RaineWebsiteUI.confirm('Warning: This tool is currently on beta.', 'This tool may produce results you may not expect. Fixes are coming soon but for the meantime:\n\n- Use the source (markdown) editor for creating Markdown files for the best accuracy\n- The preview may not always match the final output\n- PDF and image export is still WIP. It may or may not work on your device.\n\nUse this tool at your risk. We are not responsible for any loss or malformation of data while using this tool.', {
            confirmText: 'Continue',
            cancelText: 'Go back'
        });
        if (!ok)
            location.href = RaineWebsite.url('/utilities/');
    });
    const colorState = { text: false, bg: false, accent: false }, cssColor = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const ptPx = () => Math.max(1, +controls.size.value || 13) * 96 / 72;
    function renderedBody() {
        return Markdown.renderSoft ? Markdown.renderSoft(editor.value) : Markdown.render(editor.value);
    }
    function renderMarkdown() {
        return (coverData ? `<figure class="md-cover-figure"><img src="${coverData}" alt="Cover image"></figure>` : '') + renderedBody();
    }
    function colorLabel(k) {
        const el = controls[k], label = document.querySelector('[data-color-hex="' + (el ? el.id : '') + '"]');
        if (el && label && document.activeElement !== label)
            label.value = el.value.toUpperCase();
    }
    function syncThemeColours() {
        if (!colorState.text)
            controls.text.value = cssColor('--md-sys-color-on-surface') || controls.text.value;
        if (!colorState.bg)
            controls.bg.value = cssColor('--md-sys-color-surface-container-lowest') || controls.bg.value;
        if (!colorState.accent)
            controls.accent.value = cssColor('--md-sys-color-primary') || controls.accent.value;
        ['text', 'bg', 'accent'].forEach(colorLabel);
    }
    function cleanFontName(v) {
        return String(v || '').replace(/[\n\r"']/g, '').trim().slice(0, 80);
    }
    function fontValue(kind) {
        const select = kind === 'heading' ? controls.headingFont : controls.bodyFont, custom = kind === 'heading' ? controls.headingCustom : controls.bodyCustom, value = select.value;
        if (value === 'roboto')
            return `'Roboto', Arial, sans-serif`;
        if (value === 'figtree')
            return `'Figtree', Arial, sans-serif`;
        if (value === 'serif')
            return `Georgia, 'Times New Roman', serif`;
        if (value === 'mono')
            return `'JetBrains Mono', monospace`;
        if (value === 'custom') {
            const name = cleanFontName(custom.value);
            return name ? `"${name}", sans-serif` : `'Google Sans Flex', sans-serif`;
        }
        return `'Google Sans Flex', sans-serif`;
    }
    function syncCustomFontFields() {
        const bodyOn = controls.bodyFont.value === 'custom', headOn = controls.headingFont.value === 'custom';
        $('md-body-custom-wrap').classList.toggle('hidden', !bodyOn);
        $('md-heading-custom-wrap').classList.toggle('hidden', !headOn);
        $('md-body-font-control')?.classList.toggle('has-custom', bodyOn);
        $('md-heading-font-control')?.classList.toggle('has-custom', headOn);
        $('md-custom-fonts').classList.toggle('hidden', !(bodyOn || headOn));
    }
    function apply() {
        preview.innerHTML = renderMarkdown();
        preview.style.fontFamily = fontValue('body');
        preview.style.fontSize = ptPx() + 'px';
        preview.style.color = controls.text.value;
        preview.style.background = controls.bg.value;
        preview.style.setProperty('--utility-accent', controls.accent.value);
        preview.style.setProperty('--markdown-body-font', fontValue('body'));
        preview.style.setProperty('--markdown-heading-font', fontValue('heading'));
        if (visual) {
            visual.style.fontFamily = fontValue('body');
            visual.style.fontSize = ptPx() + 'px';
            visual.style.setProperty('--markdown-heading-font', fontValue('heading'));
        }
        syncCustomFontFields();
        ['text', 'bg', 'accent'].forEach(colorLabel);
    }
    function markDirty() { dirty = true; }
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
        const text = editor.value, pos = editor.selectionStart || 0, lineStart = text.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
        let lineEnd = text.indexOf('\n', pos);
        if (lineEnd < 0)
            lineEnd = text.length;
        const line = text.slice(lineStart, lineEnd), before = text.slice(0, pos);
        return {
            bold: rangeContains(/\*\*[^*\n]+?\*\*/g, text, pos) || rangeContains(/__[^_\n]+?__/g, text, pos),
            italic: rangeContains(/(^|[^*])\*[^*\n]+?\*/g, text, pos) || rangeContains(/(^|\W)_[^_\n]+?_(?=\W|$)/g, text, pos),
            strike: rangeContains(/~~[^~\n]+~~/g, text, pos),
            highlight: rangeContains(/==[^=\n]+==/g, text, pos),
            title: /^\s*#\s/.test(line),
            h1: /^\s*##\s/.test(line),
            h2: /^\s*###\s/.test(line),
            h3: /^\s*####\s/.test(line),
            quote: /^\s*>\s?/.test(line),
            ul: /^\s*[-*+]\s+/.test(line),
            ol: /^\s*\d+[.)]\s+/.test(line),
            task: /^\s*[-*+]\s+\[[ xX]\]\s+/.test(line),
            link: rangeContains(/\[[^\]\n]+\]\([^)]+\)/g, text, pos),
            code: rangeContains(/`[^`\n]+`/g, text, pos),
            codeblock: ((before.match(/```/g) || []).length % 2 === 1)
        };
    }
    function updateToolbar() {
        const st = mode === 'visual' && visual ? RaineWebsiteVisualMarkdown.activeFormats(visual) : markdownStates();
        document.querySelectorAll('#md-toolbar [data-md]').forEach(function (b) {
            const on = !!st[b.dataset.md];
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', String(on));
        });
    }
    const hexOK = v => /^#[0-9a-fA-F]{6}$/.test(v);
    document.querySelectorAll('#markdown-utility [data-color-hex]').forEach(field => {
        const input = $(field.dataset.colorHex);
        if (!input)
            return;
        field.addEventListener('input', () => {
            const value = field.value.trim();
            field.classList.toggle('is-invalid', value.length > 0 && !hexOK(value));
            if (!hexOK(value))
                return;
            input.value = value.toLowerCase();
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        field.addEventListener('blur', () => {
            field.classList.remove('is-invalid');
            field.value = input.value.toUpperCase();
        });
    });
    syncThemeColours();
    apply();
    ['text', 'bg', 'accent'].forEach(k => controls[k].addEventListener('input', () => {
        colorState[k] = true;
        markDirty();
    }));
    Object.keys(controls).forEach(k => {
        const el = controls[k];
        if (!el)
            return;
        ['input', 'change'].forEach(ev => el.addEventListener(ev, () => {
            markDirty();
            apply();
        }));
    });
    document.addEventListener('raine-website:prefs', () => {
        syncThemeColours();
        apply();
    });
    let t;
    editor.addEventListener('input', () => {
        markDirty();
        clearTimeout(t);
        t = setTimeout(() => {
            apply();
            updateToolbar();
        }, 40);
    });
    ['keyup', 'click', 'select'].forEach(ev => editor.addEventListener(ev, updateToolbar));
    function syncFromVisual() {
        if (syncing)
            return;
        syncing = true;
        editor.value = RaineWebsiteVisualMarkdown.toMarkdown(visual);
        markDirty();
        apply();
        updateToolbar();
        syncing = false;
    }
    if (visual) {
        visual.addEventListener('input', syncFromVisual);
        ['keyup', 'mouseup', 'focus'].forEach(ev => visual.addEventListener(ev, updateToolbar));
    }
    document.addEventListener('selectionchange', () => {
        if (mode === 'visual' && visual && visual.contains(document.activeElement))
            updateToolbar();
    });
    function setMode(next) {
        mode = next;
        document.querySelectorAll('[data-editor-mode]').forEach(b => {
            const on = b.dataset.editorMode === mode;
            b.classList.toggle('is-selected', on);
            b.setAttribute('aria-pressed', String(on));
        });
        $('md-markdown-pane').classList.toggle('hidden', mode !== 'markdown');
        $('md-visual-pane').classList.toggle('hidden', mode !== 'visual');
        if (mode === 'visual') {
            RaineWebsiteVisualMarkdown.fromMarkdown(visual, editor.value, true);
            visual.focus();
        }
        else
            editor.focus();
        requestAnimationFrame(updateToolbar);
    }
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-editor-mode]');
        if (b)
            setMode(b.dataset.editorMode);
    });
    function replaceSel(fn) {
        const s = editor.selectionStart, e = editor.selectionEnd, sel = editor.value.slice(s, e), x = fn(sel);
        editor.setRangeText(x.text, s, e, 'end');
        editor.setSelectionRange(s + x.from, s + x.to);
        editor.focus();
        editor.dispatchEvent(new Event('input'));
    }
    const wrap = (a, b, ph) => replaceSel(sel => {
        const v = sel || ph;
        return { text: a + v + b, from: a.length, to: a.length + v.length };
    });
    const line = (p, num) => {
        const s = editor.selectionStart, e = editor.selectionEnd, v = editor.value, ls = v.lastIndexOf('\n', s - 1) + 1, xx = v.indexOf('\n', e), le = xx < 0 ? v.length : xx, out = v.slice(ls, le).split('\n').map((l, i) => (num ? `${i + 1}. ` : p) + l).join('\n');
        editor.setRangeText(out, ls, le, 'end');
        editor.focus();
        editor.dispatchEvent(new Event('input'));
    };
    const insert = text => {
        editor.setRangeText(text, editor.selectionStart, editor.selectionEnd, 'end');
        editor.focus();
        editor.dispatchEvent(new Event('input'));
    };
    const readData = file => new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(file);
    });
    async function insertLocalImage(file) {
        if (!file || !file.type.startsWith('image/'))
            return;
        const data = await readData(file), fallback = (file.name || 'image').replace(/\.[^.]+$/, '');
        const alt = await RaineWebsiteUI.prompt('Image subtitle / alt text', fallback, {
            label: 'Subtitle / alt text',
            confirmText: 'Add image'
        });
        if (alt === false)
            return;
        insert(`\n![${String(alt || '').replace(/[\]\n]/g, ' ')}](${data})\n`);
        if (mode === 'visual')
            RaineWebsiteVisualMarkdown.fromMarkdown(visual, editor.value, true);
        RaineWebsite.toast('Image added');
    }
    const inlineFile = $('md-inline-image-file'), coverFile = $('md-cover-file');
    inlineFile.addEventListener('change', async () => {
        const f = inlineFile.files[0];
        inlineFile.value = '';
        if (f)
            await insertLocalImage(f);
    });
    coverFile.addEventListener('change', async () => {
        const f = coverFile.files[0];
        coverFile.value = '';
        if (!f)
            return;
        coverData = await readData(f);
        coverName = f.name || 'Cover image';
        $('md-cover-name').textContent = coverName;
        $('md-cover-clear').classList.remove('hidden');
        markDirty();
        apply();
    });
    $('md-cover-upload').addEventListener('click', () => coverFile.click());
    $('md-cover-clear').addEventListener('click', () => {
        coverData = '';
        coverName = '';
        $('md-cover-name').textContent = 'No cover image';
        $('md-cover-clear').classList.add('hidden');
        markDirty();
        apply();
    });
    const actions = {
        bold: () => wrap('**', '**', 'bold text'),
        italic: () => wrap('*', '*', 'italic text'),
        strike: () => wrap('~~', '~~', 'text'),
        highlight: () => wrap('==', '==', 'highlighted text'),
        title: () => line('# '),
        h1: () => line('## '),
        h2: () => line('### '),
        h3: () => line('#### '),
        quote: () => line('> '),
        ul: () => line('- '),
        ol: () => line('', true),
        task: () => line('- [ ] '),
        link: () => replaceSel(sel => {
            const v = sel || 'link text';
            return { text: `[${v}](https://)`, from: v.length + 3, to: v.length + 11 };
        }),
        image: () => inlineFile.click(),
        code: () => wrap('`', '`', 'code'),
        table: () => insert('\n| Column A | Column B |\n| --- | --- |\n| Cell | Cell |\n'),
        hr: () => insert('\n\n---\n\n')
    };
    async function insertCodeBlock() {
        const lang = await RaineWebsiteUI.prompt('Code block language', 'javascript', {
            label: 'Language (CSS, JS, HTML…)',
            confirmText: 'Insert'
        });
        if (lang === false)
            return;
        const s = editor.selectionStart, e = editor.selectionEnd, sel = editor.value.slice(s, e) || 'code here';
        editor.setRangeText(`\n\`\`\`${String(lang || '').trim()}\n${sel}\n\`\`\`\n`, s, e, 'end');
        editor.focus();
        editor.dispatchEvent(new Event('input'));
    }
    $('md-toolbar').addEventListener('click', async (e) => {
        const b = e.target.closest('[data-md]');
        if (!b)
            return;
        const a = b.dataset.md;
        if (a === 'image') {
            inlineFile.click();
            return;
        }
        if (a === 'codeblock') {
            if (mode === 'visual') {
                setMode('markdown');
            }
            await insertCodeBlock();
            return;
        }
        if (mode === 'visual' && ['bold', 'italic', 'strike', 'highlight', 'title', 'h1', 'h2', 'h3', 'quote', 'ul', 'ol', 'link', 'code', 'hr'].includes(a)) {
            visual.focus();
            RaineWebsiteVisualMarkdown.command(a);
            setTimeout(syncFromVisual, 0);
        }
        else if (actions[a])
            actions[a]();
        requestAnimationFrame(updateToolbar);
    });
    const importFile = $('md-import-file');
    $('md-import').addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', async () => {
        const file = importFile.files[0];
        importFile.value = '';
        if (!file)
            return;
        if (!/\.md$/i.test(file.name || '')) {
            RaineWebsite.toast('Choose a Markdown (.md) file.');
            return;
        }
        if (dirty && !(await RaineWebsiteUI.confirm('Import Markdown file?', 'This will replace the text currently in Markdown Studio.', { confirmText: 'Import' })))
            return;
        const text = await new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(String(r.result || ''));
            r.onerror = rej;
            r.readAsText(file);
        });
        editor.value = text;
        markDirty();
        apply();
        if (mode === 'visual')
            RaineWebsiteVisualMarkdown.fromMarkdown(visual, editor.value, true);
        updateToolbar();
        RaineWebsite.toast('Markdown imported');
    });
    $('md-clear').addEventListener('click', async () => {
        if (await RaineWebsiteUI.confirm('Clear Markdown?', 'Your current text and cover image will be cleared.', {
            confirmText: 'Clear',
            destructive: true
        })) {
            editor.value = '';
            coverData = '';
            coverName = '';
            $('md-cover-name').textContent = 'No cover image';
            $('md-cover-clear').classList.add('hidden');
            RaineWebsiteVisualMarkdown.fromMarkdown(visual, '', true);
            markDirty();
            apply();
            (mode === 'visual' ? visual : editor).focus();
            updateToolbar();
        }
    });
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
    function googleFamilyKey(select) {
        return select.value === 'roboto' ? 'Roboto:wght@100..900' : select.value === 'figtree' ? 'Figtree:wght@300..900' : select.value === 'google' ? 'Google+Sans+Flex:opsz,wght@6..144,1..1000' : '';
    }
    async function embedWebFontCss() {
        const keys = [googleFamilyKey(controls.bodyFont), googleFamilyKey(controls.headingFont)].filter((x, i, a) => x && a.indexOf(x) === i);
        let all = '';
        for (const key of keys) {
            try {
                const local = document.querySelector('link[href$="/vendor/fonts.css"]');
                const r = await fetch(local.href);
                if (!r.ok)
                    continue;
                let css = await r.text();
                css = (css.match(/@font-face\s*\{[^}]+\}/g) || []).filter(rule => rule.includes(key.split(':')[0].replaceAll('+', ' '))).join('\n');
                const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map(m => m[1]);
                for (const u of [...new Set(urls)]) {
                    try {
                        const fr = await fetch(new URL(u, r.url));
                        if (!fr.ok)
                            continue;
                        const blob = await fr.blob(), data = await new Promise((res, rej) => {
                            const rd = new FileReader();
                            rd.onload = () => res(rd.result);
                            rd.onerror = rej;
                            rd.readAsDataURL(blob);
                        });
                        css = css.split(u).join(data);
                    }
                    catch (_) { }
                }
                all += css + '\n';
            }
            catch (_) { }
        }
        return all;
    }
    async function standalone() {
        const embedded = await embedWebFontCss();
        const css = `${embedded}body{margin:0;padding:48px;background:${controls.bg.value};color:${controls.text.value};font-family:${fontValue('body')};font-size:${controls.size.value}pt;line-height:1.55}main{max-width:860px;margin:auto}main>*+*{margin-top:.68em}p{margin:.38em 0}.md-blank-line{height:1em}h1,h2,h3,h4,h5,h6{font-family:${fontValue('heading')};line-height:1.18;margin:1.1em 0 .3em}a{color:${controls.accent.value}}img{max-width:100%;height:auto;border-radius:16px}.md-cover-figure{margin:0 0 1.25rem}.md-cover-figure img{width:100%;max-height:420px;object-fit:cover}hr{border:0;border-top:1px solid rgba(127,127,127,.35);margin:1.4em 0}pre,code{font-family:monospace}pre{position:relative;padding:16px;border-radius:12px;background:rgba(127,127,127,.12);overflow:auto}pre[data-language]::before{content:attr(data-language);display:block;margin-bottom:8px;font-size:11px;text-transform:uppercase;opacity:.65}blockquote{border-left:4px solid ${controls.accent.value};padding-left:16px;margin-left:0}mark{background:#ffdf76}table{border-collapse:collapse;width:100%}th,td{border:1px solid rgba(127,127,127,.3);padding:.5rem}.md-footnotes{font-size:.85em}`;
        return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Markdown export</title><style>${css}</style></head><body><main>${renderMarkdown()}</main></body></html>`;
    }
    async function waitForImages(node) {
        const imgs = [...node.querySelectorAll('img')];
        await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => {
            img.addEventListener('load', res, { once: true });
            img.addEventListener('error', res, { once: true });
            setTimeout(res, 3000);
        })));
    }
    async function renderCanvas(scale) {
        scale = scale || 1;
        const width = 900, clone = preview.cloneNode(true);
        clone.id = 'md-export-render';
        clone.style.width = width + 'px';
        clone.style.height = 'auto';
        clone.style.minHeight = '0';
        clone.style.maxHeight = 'none';
        clone.style.resize = 'none';
        clone.style.overflow = 'visible';
        clone.style.position = 'fixed';
        clone.style.left = '-12000px';
        clone.style.top = '0';
        clone.style.boxSizing = 'border-box';
        clone.style.fontFamily = fontValue('body');
        clone.style.fontSize = ptPx() + 'px';
        clone.style.color = controls.text.value;
        clone.style.background = controls.bg.value;
        clone.style.setProperty('--utility-accent', controls.accent.value);
        clone.style.setProperty('--markdown-body-font', fontValue('body'));
        clone.style.setProperty('--markdown-heading-font', fontValue('heading'));
        clone.innerHTML = renderMarkdown();
        document.body.appendChild(clone);
        try {
            if (document.fonts && document.fonts.ready)
                await document.fonts.ready;
            await waitForImages(clone);
            if (window.html2canvas) {
                return await window.html2canvas(clone, {
                    scale: scale,
                    backgroundColor: controls.bg.value,
                    useCORS: true,
                    allowTaint: false,
                    logging: false,
                    width: width,
                    height: Math.max(300, Math.ceil(clone.scrollHeight)),
                    windowWidth: width + 80,
                    windowHeight: Math.max(400, Math.ceil(clone.scrollHeight) + 80),
                    scrollX: 0,
                    scrollY: 0
                });
            }
            const height = Math.max(300, Math.ceil(clone.scrollHeight)), safeBody = fontValue('body').replace(/&/g, '&amp;'), safeHead = fontValue('heading').replace(/&/g, '&amp;'), content = `<div xmlns="http://www.w3.org/1999/xhtml" style="box-sizing:border-box;width:${width}px;min-height:${height}px;padding:48px;background:${controls.bg.value};color:${controls.text.value};font-family:${safeBody};font-size:${controls.size.value}pt;line-height:1.55"><style>h1,h2,h3,h4,h5,h6{font-family:${safeHead}}h1{font-size:1.875em}h2{font-size:1.5em}h3{font-size:1.25em}h4{font-size:1.05em}ul{list-style:disc;padding-left:1.5rem}ol{list-style:decimal;padding-left:1.5rem}img{max-width:100%;height:auto}.md-blank-line{height:1em}</style>${renderMarkdown()}</div>`, svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${content}</foreignObject></svg>`, blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), url = URL.createObjectURL(blob), img = new Image();
            await new Promise((res, rej) => {
                img.onload = res;
                img.onerror = rej;
                img.src = url;
            });
            const c = document.createElement('canvas');
            c.width = width * scale;
            c.height = height * scale;
            const ctx = c.getContext('2d');
            ctx.scale(scale, scale);
            ctx.fillStyle = controls.bg.value;
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0);
            URL.revokeObjectURL(url);
            return c;
        }
        finally {
            clone.remove();
        }
    }
    async function exportPdf() {
        try {
            const c = await renderCanvas(2);
            ExportUtils.canvasPdf(c, 'markdown-page.pdf');
            RaineWebsite.toast('PDF exported');
        }
        catch (e) {
            console.error(e);
            RaineWebsite.toast('Could not export PDF.');
        }
    }
    async function exportImage(type, resolution) {
        try {
            const c = await renderCanvas(+resolution || 2), mime = type === 'jpeg' ? 'image/jpeg' : type === 'webp' ? 'image/webp' : 'image/png', ext = type === 'jpeg' ? 'jpg' : type;
            ExportUtils.canvasImage(c, mime, 'markdown-page.' + ext, .94);
            RaineWebsite.toast('Image exported');
        }
        catch (e) {
            console.error(e);
            RaineWebsite.toast('Could not export image.');
        }
    }
    async function doExport(kind) {
        if (controls.bodyFont.value === 'custom' || controls.headingFont.value === 'custom') {
            const ok = await RaineWebsiteUI.confirm('Custom system font', 'Custom system font selections will not be part of the export file.\n\nThe custom fonts have to be installed in the system for them to be rendered properly on whatever device it’s being viewed on. For more information, visit your device’s software provider support page.\n\nExport anyway?', {
                confirmText: 'Export anyway',
                cancelText: 'Cancel'
            });
            if (!ok)
                return;
        }
        if (kind === 'html') {
            ExportUtils.downloadText(await standalone(), 'markdown-page.html', 'text/html;charset=utf-8');
            RaineWebsite.toast((controls.bodyFont.value === 'custom' || controls.headingFont.value === 'custom') ? 'HTML exported. Custom system fonts remain device-dependent.' : 'HTML exported with embedded web fonts');
            return;
        }
        if (kind === 'image') {
            openImageDialog();
            return;
        }
        exportPdf();
    }
    const exportIcons = { pdf: 'picture_as_pdf', html: 'html', image: 'image' };
    function setExport(kind) {
        selectedExport = kind;
        const main = $('md-export-main');
        main.querySelector('[data-export-label]').textContent = kind === 'image' ? 'Export as image' : 'Export as ' + kind.toUpperCase();
        main.querySelector('[data-export-icon]').textContent = exportIcons[kind];
        document.querySelectorAll('#md-export-options [data-export-type]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.exportType === kind)));
    }
    const menuHome = $('md-export-options').parentElement;
    function closeExport() {
        const menu = $('md-export-options');
        if (!menu || menu.hidden)
            return;
        $('md-export-menu').setAttribute('aria-expanded', 'false');
        clearTimeout(menu._closeTimer);
        menu.classList.add('is-closing');
        menu._closeTimer = setTimeout(() => {
            menu.hidden = true;
            menu.classList.remove('is-closing');
            if (menu.parentElement !== menuHome)
                menuHome.appendChild(menu);
            menu.style.cssText = '';
        }, RaineWebsiteUI.menuExitTime());
    }
    function openExport() {
        const menu = $('md-export-options');
        clearTimeout(menu._closeTimer);
        menu.classList.remove('is-closing');
        document.body.appendChild(menu);
        menu.hidden = false;
        const r = $('md-export-menu').getBoundingClientRect(), w = 180, h = menu.offsetHeight || 160;
        let top = r.bottom + 6;
        if (top + h > innerHeight - 8)
            top = Math.max(8, r.top - h - 6);
        menu.style.position = 'fixed';
        menu.style.zIndex = '2147483300';
        menu.style.width = w + 'px';
        menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
        menu.style.top = top + 'px';
        $('md-export-menu').setAttribute('aria-expanded', 'true');
    }
    const imageDialog = $('md-image-export-dialog');
    if (imageDialog.parentElement !== document.body)
        document.body.appendChild(imageDialog);
    function openImageDialog() {
        imageDialog.hidden = false;
        document.documentElement.classList.add('raine-website-dialog-open');
        requestAnimationFrame(() => imageDialog.classList.add('is-opening'));
    }
    function closeImageDialog() {
        imageDialog.classList.remove('is-opening');
        imageDialog.classList.add('is-closing');
        setTimeout(() => {
            imageDialog.hidden = true;
            imageDialog.classList.remove('is-closing');
            document.documentElement.classList.remove('raine-website-dialog-open');
        }, 165);
    }
    imageDialog.addEventListener('click', e => {
        if (e.target === imageDialog)
            closeImageDialog();
    });
    $('md-image-cancel').addEventListener('click', closeImageDialog);
    $('md-image-confirm').addEventListener('click', () => {
        const type = $('md-image-type').value, res = $('md-image-resolution').value;
        closeImageDialog();
        exportImage(type, res);
    });
    $('md-export-main').addEventListener('click', () => doExport(selectedExport));
    $('md-export-menu').addEventListener('click', e => {
        e.stopPropagation();
        const menu = $('md-export-options');
        if (!menu.hidden)
            closeExport();
        else
            openExport();
    });
    $('md-export-options').addEventListener('click', e => {
        const b = e.target.closest('[data-export-type]');
        if (!b)
            return;
        setExport(b.dataset.exportType);
        closeExport();
    });
    document.addEventListener('click', e => {
        if (!e.target.closest('[data-export-split="markdown"]') && !e.target.closest('#md-export-options'))
            closeExport();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            if (!imageDialog.hidden)
                closeImageDialog();
            else
                closeExport();
        }
    });
    setExport('pdf');
    setMode('markdown');
})();
