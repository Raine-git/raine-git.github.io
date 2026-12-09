// Escape raw HTML in both the published blog and the editor preview.
(function (root, factory) {
    if (typeof module === 'object' && module.exports)
        module.exports = factory();
    else
        root.Markdown = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
    const safeUrl = (u, image) => {
        u = String(u || '');
        if (/^\s*(javascript|vbscript):/i.test(u))
            return '#';
        if (/^\s*data:/i.test(u) && !(image && /^\s*data:image\//i.test(u)))
            return '#';
        return u;
    };
    const slug = t => String(t || '').toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
    const EMOJI = {
        joy: '😂',
        smile: '😄',
        heart: '❤️',
        thumbs_up: '👍',
        tada: '🎉',
        fire: '🔥',
        sparkles: '✨',
        eyes: '👀',
        rocket: '🚀',
        warning: '⚠️',
        checkered_flag: '🏁'
    };
    function inline(src, softBreaks, state) {
        const codes = [];
        let s = String(src || '').replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, __, c) => {
            codes.push(c.trim());
            return '\u0000' + (codes.length - 1) + '\u0000';
        });
        s = esc(s);
        s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;(.*?)&quot;)?\)/g, (_, alt, url, title) => `<img src="${esc(safeUrl(url, true))}" alt="${alt}" loading="lazy"${title ? ` title="${title}"` : ''}>`);
        s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;(.*?)&quot;)?\)/g, (_, text, url, title) => `<a href="${esc(safeUrl(url))}"${title ? ` title="${title}"` : ''} rel="noopener">${text}</a>`);
        s = s.replace(/\[\^([^\]]+)\]/g, (_, id) => {
            const key = String(id).trim();
            if (!state || !state.footnotes || !state.footnotes[key])
                return `[^${esc(key)}]`;
            state.refs[key] = (state.refs[key] || 0) + 1;
            const n = state.order.indexOf(key) + 1;
            return `<sup class="md-footnote-ref"><a href="#fn-${esc(key)}" id="fnref-${esc(key)}-${state.refs[key]}" aria-label="Footnote ${n}">${n}</a></sup>`;
        });
        s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" rel="noopener">$2</a>');
        s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*|__(?=\S)([\s\S]*?\S)__/g, (_, a, b) => `<strong>${a || b}</strong>`);
        s = s.replace(/\*(?=\S)([\s\S]*?\S)\*|(^|\W)_(?=\S)([\s\S]*?\S)_(?=\W|$)/g, (m, a, pre, b) => a !== undefined ? `<em>${a}</em>` : `${pre}<em>${b}</em>`);
        s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
        s = s.replace(/==(?=\S)([\s\S]*?\S)==/g, '<mark>$1</mark>');
        s = s.replace(/(^|[^~])~([^~\n]+)~(?!~)/g, '$1<sub>$2</sub>');
        s = s.replace(/(^|[^\^])\^([^\^\n]+)\^(?!\^)/g, '$1<sup>$2</sup>');
        s = s.replace(/:([a-z0-9_+-]+):/gi, (m, k) => EMOJI[k.toLowerCase()] || m);
        s = softBreaks ? s.replace(/(?: {2,}|\\)?\n/g, '<br>\n') : s.replace(/(?: {2,}|\\)\n/g, '<br>\n');
        return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
    }
    const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
    const HR_RE = /^\s*([-*_])(\s*\1){2,}\s*$/;
    const TABLE_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
    const IMAGE_LINE_RE = /^\s*!\[([^\]]*)\]\(([^)\s]+)(?:\s+\"(.*?)\")?\)\s*$/;
    const startsBlock = l => /^\s*(#{1,6}\s|```|~~~|>|:\s)/.test(l) || HR_RE.test(l) || LIST_RE.test(l);
    const cells = row => row.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    function list(lines, i, out, softBreaks, state) {
        const first = lines[i].match(LIST_RE);
        const base = first[1].length, ordered = /\d/.test(first[2]);
        const items = [];
        let loose = false;
        while (i < lines.length) {
            const l = lines[i];
            if (!l.trim()) {
                let j = i + 1;
                while (j < lines.length && !lines[j].trim())
                    j++;
                const nm = j < lines.length && lines[j].match(LIST_RE);
                const ind = j < lines.length ? lines[j].match(/^\s*/)[0].length : 0;
                const sameKind = nm && (ind > base + 1 || /\d/.test(nm[2]) === ordered);
                if (j < lines.length && ind >= base && (sameKind || (!nm && ind >= base + 2))) {
                    if (!nm || ind <= base + 1)
                        loose = true;
                    items.length && items[items.length - 1].push('');
                    i = j;
                    continue;
                }
                break;
            }
            const m = l.match(LIST_RE), indent = l.match(/^\s*/)[0].length;
            if (m && indent <= base + 1 && indent >= base - 1) {
                items.push([m[3]]);
                i++;
                continue;
            }
            if (indent > base && items.length) {
                items[items.length - 1].push(l);
                i++;
                continue;
            }
            if (!startsBlock(l) && items.length) {
                items[items.length - 1].push(l.trim());
                i++;
                continue;
            }
            break;
        }
        const html = items.map(it => {
            let task = '';
            const tm = it[0].match(/^\[([ xX])\]\s+(.*)$/);
            if (tm) {
                task = `<input type="checkbox" disabled${tm[1] !== ' ' ? ' checked' : ''}> `;
                it[0] = tm[2];
            }
            const rest = it.slice(1).filter(x => x.trim());
            const ind = rest.length ? Math.min(...rest.map(x => x.match(/^\s*/)[0].length)) : 0;
            let inner = blocks([it[0], ...it.slice(1).map(x => x.slice(Math.min(ind, x.match(/^\s*/)[0].length)))], softBreaks, state);
            if (!loose)
                inner = inner.replace(/^<p>([\s\S]*?)<\/p>/, '$1');
            return `<li${task ? ' class="task"' : ''}>${task}${inner}</li>`;
        }).join('');
        out.push(ordered ? `<ol>${html}</ol>` : `<ul>${html}</ul>`);
        return i;
    }
    function blocks(lines, softBreaks, state, preserveBlankLines = false) {
        const out = [];
        let i = 0, m;
        while (i < lines.length) {
            const line = lines[i];
            if (!line.trim()) {
                const start = i;
                while (i < lines.length && !lines[i].trim())
                    i++;
                if (preserveBlankLines && start > 0 && i < lines.length) {
                    for (let blank = start + 1; blank < i; blank++) {
                        out.push('<div class="md-blank-line" aria-hidden="true"></div>');
                    }
                }
                continue;
            }
            if ((m = line.match(/^\s*(```|~~~)\s*([^\s`]*)\s*$/))) {
                const fence = m[1], language = String(m[2] || '').trim(), buf = [];
                i++;
                while (i < lines.length && !lines[i].trim().startsWith(fence))
                    buf.push(lines[i++]);
                if (i < lines.length)
                    i++;
                out.push(`<pre${language ? ` data-language="${esc(language)}"` : ''}><code${language ? ` class="language-${esc(language)}"` : ''}>${esc(buf.join('\n'))}</code></pre>`);
                continue;
            }
            if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) {
                const n = m[1].length;
                let text = m[2], custom = text.match(/\s*\{#([A-Za-z][\w:.-]*)\}\s*$/);
                if (custom)
                    text = text.slice(0, custom.index).trim();
                out.push(`<h${n} id="${esc(custom ? custom[1] : slug(text))}">${inline(text, softBreaks, state)}</h${n}>`);
                i++;
                continue;
            }
            if ((m = line.match(IMAGE_LINE_RE))) {
                const alt = m[1] || '', url = safeUrl(m[2], true), title = m[3] || '';
                out.push(`<figure class="md-figure"><img src="${esc(url)}" alt="${esc(alt)}" loading="lazy"${title ? ` title="${esc(title)}"` : ''}>${alt ? `<figcaption>${esc(alt)}</figcaption>` : ''}</figure>`);
                i++;
                continue;
            }
            if (HR_RE.test(line)) {
                out.push('<hr>');
                i++;
                continue;
            }
            if (/^\s*>/.test(line)) {
                const buf = [];
                while (i < lines.length && /^\s*>/.test(lines[i]))
                    buf.push(lines[i++].replace(/^\s*>\s?/, ''));
                out.push(`<blockquote>${blocks(buf, softBreaks, state)}</blockquote>`);
                continue;
            }
            // A term can have several definitions, each on a line starting with a colon.
            if (i + 1 < lines.length && /^\s*:\s+/.test(lines[i + 1])) {
                const term = line, defs = [];
                i++;
                while (i < lines.length && /^\s*:\s+/.test(lines[i]))
                    defs.push(lines[i++].replace(/^\s*:\s+/, ''));
                out.push(`<dl><dt>${inline(term, softBreaks, state)}</dt>${defs.map(d => `<dd>${inline(d, softBreaks, state)}</dd>`).join('')}</dl>`);
                continue;
            }
            if (line.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
                const head = cells(line), aligns = cells(lines[i + 1]).map(c => c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : '');
                i += 2;
                const rows = [];
                while (i < lines.length && lines[i].trim() && lines[i].includes('|'))
                    rows.push(cells(lines[i++]));
                const cell = (t, k, tag) => `<${tag}${aligns[k] ? ` style="text-align:${aligns[k]}"` : ''}>${inline(t, softBreaks, state)}</${tag}>`;
                out.push(`<div class="table-wrap"><table><thead><tr>${head.map((h, k) => cell(h, k, 'th')).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${head.map((_, k) => cell(r[k] || '', k, 'td')).join('')}</tr>`).join('')}</tbody></table></div>`);
                continue;
            }
            if (LIST_RE.test(line)) {
                i = list(lines, i, out, softBreaks, state);
                continue;
            }
            const buf = [line];
            i++;
            while (i < lines.length && lines[i].trim() && !startsBlock(lines[i]) && !(i + 1 < lines.length && /^\s*:\s+/.test(lines[i + 1])))
                buf.push(lines[i++]);
            out.push(`<p>${inline(buf.join('\n'), softBreaks, state)}</p>`);
        }
        return out.join('\n');
    }
    function extractFootnotes(src) {
        const lines = src.split('\n'), defs = {}, order = [], kept = [];
        for (let i = 0; i < lines.length; i++) {
            const m = lines[i].match(/^\[\^([^\]]+)\]:\s*(.*)$/);
            if (!m) {
                kept.push(lines[i]);
                continue;
            }
            const id = m[1].trim(), buf = [m[2]];
            i++;
            while (i < lines.length && (/^(?: {2,}|\t)/.test(lines[i]) || !lines[i].trim())) {
                buf.push(lines[i].replace(/^(?: {2,}|\t)/, ''));
                i++;
            }
            i--;
            defs[id] = buf.join('\n').trim();
            if (!order.includes(id))
                order.push(id);
        }
        return { text: kept.join('\n'), defs, order };
    }
    function footnoteHtml(state, softBreaks) {
        if (!state.order.length)
            return '';
        const used = state.order.filter(id => state.refs[id]);
        if (!used.length)
            return '';
        return `<section class="md-footnotes" aria-label="Footnotes"><hr><ol>${used.map(id => {
            const backs = Array.from({ length: state.refs[id] }, (_, j) => `<a class="md-footnote-back" href="#fnref-${esc(id)}-${j + 1}" aria-label="Back to reference">↩</a>`).join(' ');
            return `<li id="fn-${esc(id)}">${inline(state.footnotes[id], softBreaks, state)} ${backs}</li>`;
        }).join('')}</ol></section>`;
    }
    function renderDocument(md, softBreaks, preserveBlank) {
        const src = String(md || '').replace(/\r\n?/g, '\n'), ft = extractFootnotes(src);
        const state = { footnotes: ft.defs, order: ft.order, refs: {} };
        let html = '';
        if (preserveBlank) {
            const parts = ft.text.split(/(\n{3,})/);
            html = parts.map(part => {
                if (/^\n{3,}$/.test(part)) {
                    const count = Math.max(1, part.length - 2);
                    return Array(count).fill('<div class="md-blank-line" aria-hidden="true"></div>').join('');
                }
                return blocks(part.split('\n'), softBreaks, state);
            }).join('');
        }
        else
            html = blocks(ft.text.split('\n'), softBreaks, state);
        return html + footnoteHtml(state, softBreaks);
    }
    function render(md) {
        return renderDocument(md, false, false);
    }
    function renderSoft(md) { return renderDocument(md, true, true); }
    function renderBlog(md) {
        const source = String(md || '').replace(/\r\n?/g, '\n');
        const footnotes = extractFootnotes(source);
        const state = { footnotes: footnotes.defs, order: footnotes.order, refs: {} };
        return blocks(footnotes.text.split('\n'), true, state, true) + footnoteHtml(state, true);
    }
    const stripToText = md => String(md || '').replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`~=^\[\]()!|:-]/g, ' ');
    return {
        render,
        renderSoft,
        renderBlog,
        inline,
        esc,
        slug,
        wordCount: md => (stripToText(md).match(/\S+/g) || []).length
    };
});
