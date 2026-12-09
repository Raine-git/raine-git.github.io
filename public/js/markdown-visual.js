(function () {
    const escText = s => String(s || '').replace(/\u00a0/g, ' ');
    function inlineNode(n) {
        if (n.nodeType === Node.TEXT_NODE)
            return escText(n.nodeValue);
        if (n.nodeType !== Node.ELEMENT_NODE)
            return '';
        const tag = n.tagName, inner = Array.prototype.map.call(n.childNodes, inlineNode).join('');
        if (tag === 'BR')
            return '\n';
        if (tag === 'STRONG' || tag === 'B')
            return `**${inner}**`;
        if (tag === 'EM' || tag === 'I')
            return `*${inner}*`;
        if (tag === 'DEL' || tag === 'S' || tag === 'STRIKE')
            return `~~${inner}~~`;
        if (tag === 'MARK')
            return `==${inner}==`;
        if (tag === 'SUB')
            return `~${inner}~`;
        if (tag === 'SUP') {
            const a = n.querySelector && n.querySelector('a[href^="#fn-"]');
            if (a)
                return `[^${(a.getAttribute('href') || '').replace(/^#fn-/, '')}]`;
            return `^${inner}^`;
        }
        if (tag === 'CODE' && (!n.parentElement || n.parentElement.tagName !== 'PRE'))
            return '`' + inner.replace(/`/g, '\\`') + '`';
        if (tag === 'A')
            return `[${inner || n.getAttribute('href') || 'link'}](${n.getAttribute('href') || ''})`;
        if (tag === 'IMG') {
            const alt = n.getAttribute('alt') || '', src = n.getAttribute('src') || '', title = n.getAttribute('title') || n.dataset.tooltipTitle;
            return `![${alt.replace(/\]/g, '\\]')}](${src}${title ? ' "' + title.replace(/"/g, '\\"') + '"' : ''})`;
        }
        return inner;
    }
    function directNestedLists(li) {
        return Array.prototype.filter.call(li.children, function (x) {
            return x.tagName === 'UL' || x.tagName === 'OL';
        });
    }
    function tableMarkdown(table) {
        const rows = [].slice.call(table.querySelectorAll('tr'));
        if (!rows.length)
            return '';
        const vals = rows.map(r => [].slice.call(r.children).map(c => (c.innerText || c.textContent || '').trim().replace(/\|/g, '\\|')));
        const cols = Math.max.apply(null, vals.map(r => r.length));
        const head = vals[0];
        while (head.length < cols)
            head.push('');
        let out = '| ' + head.join(' | ') + ' |\n| ' + head.map(() => '---').join(' | ') + ' |\n';
        vals.slice(1).forEach(r => {
            while (r.length < cols)
                r.push('');
            out += '| ' + r.join(' | ') + ' |\n';
        });
        return out + '\n';
    }
    function blockNode(n, depth) {
        depth = depth || 0;
        if (n.nodeType === Node.TEXT_NODE)
            return escText(n.nodeValue);
        if (n.nodeType !== Node.ELEMENT_NODE)
            return '';
        const tag = n.tagName;
        if (/^H[1-6]$/.test(tag))
            return '#'.repeat(+tag[1]) + ' ' + Array.prototype.map.call(n.childNodes, inlineNode).join('').trim() + '\n\n';
        if (tag === 'P')
            return Array.prototype.map.call(n.childNodes, inlineNode).join('').replace(/\s+$/, '') + '\n\n';
        if (tag === 'FIGURE') {
            const img = n.querySelector('img'), cap = n.querySelector('figcaption');
            if (!img)
                return '';
            const alt = (cap ? cap.textContent : img.getAttribute('alt') || '').trim(), src = img.getAttribute('src') || '';
            return `![${alt.replace(/\]/g, '\\]')}](${src})\n\n`;
        }
        if (tag === 'IMG')
            return inlineNode(n) + '\n\n';
        if (tag === 'DIV')
            return Array.prototype.map.call(n.childNodes, function (x) { return blockNode(x, depth); }).join('').replace(/\s+$/, '') + '\n';
        if (tag === 'BLOCKQUOTE')
            return Array.prototype.map.call(n.childNodes, function (x) { return blockNode(x, depth); }).join('').trim().split('\n').map(function (x) { return '> ' + x; }).join('\n') + '\n\n';
        if (tag === 'PRE') {
            const code = n.querySelector('code'), cls = (code && code.className) || '', m = cls.match(/language-([^\s]+)/), lang = (n.dataset && n.dataset.language) || (m && m[1]) || '';
            return '```' + lang + '\n' + ((code ? code.textContent : n.textContent) || '').replace(/\n$/, '') + '\n```\n\n';
        }
        if (tag === 'HR')
            return '---\n\n';
        if (tag === 'TABLE')
            return tableMarkdown(n);
        if (tag === 'DL') {
            let out = '';
            [].slice.call(n.children).forEach(function (x) {
                if (x.tagName === 'DT')
                    out += (x.textContent || '').trim() + '\n';
                else if (x.tagName === 'DD')
                    out += ': ' + (x.textContent || '').trim() + '\n';
            });
            return out + '\n';
        }
        if (tag === 'UL' || tag === 'OL') {
            const ordered = tag === 'OL';
            let i = 1, out = '';
            Array.prototype.filter.call(n.children, function (x) { return x.tagName === 'LI'; }).forEach(function (li) {
                const clone = li.cloneNode(true), box = clone.querySelector('input[type="checkbox"]'), task = box ? `[${box.checked ? 'x' : ' '}] ` : '';
                if (box)
                    box.remove();
                Array.prototype.forEach.call(clone.querySelectorAll('ul,ol'), function (x) {
                    if (x.parentElement === clone)
                        x.remove();
                });
                out += (ordered ? (i++) + '. ' : '- ') + task + Array.prototype.map.call(clone.childNodes, inlineNode).join('').trim() + '\n';
                directNestedLists(li).forEach(function (sub) {
                    out += blockNode(sub, depth + 1).split('\n').filter(Boolean).map(function (x) { return '  ' + x; }).join('\n') + '\n';
                });
            });
            return out + '\n';
        }
        if (tag === 'BR')
            return '\n';
        return Array.prototype.map.call(n.childNodes, function (x) { return blockNode(x, depth); }).join('');
    }
    function toMarkdown(root) {
        return Array.prototype.map.call(root.childNodes, function (x) { return blockNode(x, 0); }).join('').replace(/\n{5,}/g, '\n\n\n\n').replace(/\s+$/, '');
    }
    function fromMarkdown(el, md, mode) {
        if (mode === 'blog') {
            el.innerHTML = Markdown.renderBlog(md).replace(/<br>\n/g, '<br>') || '<p><br></p>';
            for (const node of Array.from(el.childNodes)) {
                if (node.nodeType === Node.TEXT_NODE && !node.nodeValue.trim())
                    node.remove();
            }
            for (const spacer of el.querySelectorAll('.md-blank-line')) {
                spacer.removeAttribute('class');
                spacer.removeAttribute('aria-hidden');
                spacer.appendChild(document.createElement('br'));
            }
            return;
        }
        const render = mode && Markdown.renderSoft ? Markdown.renderSoft : Markdown.render;
        el.innerHTML = render(md) || '<p><br></p>';
    }
    function selectionElement(root) {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount)
            return null;
        let n = sel.anchorNode;
        if (!n)
            return null;
        if (n.nodeType === Node.TEXT_NODE)
            n = n.parentElement;
        return n && root.contains(n) ? n : null;
    }
    function ancestor(n, tags, root) {
        tags = tags.map(function (x) { return x.toUpperCase(); });
        while (n && n !== root) {
            if (n.tagName && tags.indexOf(n.tagName) >= 0)
                return n;
            n = n.parentElement;
        }
        return null;
    }
    function activeFormats(root) {
        const n = selectionElement(root), out = {
            bold: false,
            italic: false,
            strike: false,
            title: false,
            h1: false,
            h2: false,
            h3: false,
            quote: false,
            ul: false,
            ol: false,
            link: false,
            code: false,
            codeblock: false,
            highlight: false,
            hr: false
        };
        if (!n)
            return out;
        out.bold = !!ancestor(n, ['strong', 'b'], root);
        out.italic = !!ancestor(n, ['em', 'i'], root);
        out.strike = !!ancestor(n, ['del', 's', 'strike'], root);
        out.highlight = !!ancestor(n, ['mark'], root);
        out.title = !!ancestor(n, ['h1'], root);
        out.h1 = !!ancestor(n, ['h2'], root);
        out.h2 = !!ancestor(n, ['h3'], root);
        out.h3 = !!ancestor(n, ['h4'], root);
        out.quote = !!ancestor(n, ['blockquote'], root);
        out.ul = !!ancestor(n, ['ul'], root);
        out.ol = !!ancestor(n, ['ol'], root);
        out.link = !!ancestor(n, ['a'], root);
        out.code = !!ancestor(n, ['code'], root);
        out.codeblock = !!ancestor(n, ['pre'], root);
        try {
            out.bold = out.bold || document.queryCommandState('bold');
            out.italic = out.italic || document.queryCommandState('italic');
            out.ul = out.ul || document.queryCommandState('insertUnorderedList');
            out.ol = out.ol || document.queryCommandState('insertOrderedList');
        }
        catch (e) { }
        return out;
    }
    function command(action) {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount)
            return;
        const map = {
            bold: ['bold'],
            italic: ['italic'],
            strike: ['strikeThrough'],
            title: ['formatBlock', 'H1'],
            h1: ['formatBlock', 'H2'],
            h2: ['formatBlock', 'H3'],
            h3: ['formatBlock', 'H4'],
            quote: ['formatBlock', 'BLOCKQUOTE'],
            ul: ['insertUnorderedList'],
            ol: ['insertOrderedList'],
            code: ['formatBlock', 'PRE']
        };
        if (action === 'link') {
            const saved = sel.getRangeAt(0).cloneRange();
            RaineWebsiteUI.prompt('Insert link', 'https://').then(function (url) {
                if (url) {
                    sel.removeAllRanges();
                    sel.addRange(saved);
                    document.execCommand('createLink', false, url);
                }
            });
            return;
        }
        if (action === 'hr') {
            document.execCommand('insertHorizontalRule', false, null);
            return;
        }
        if (action === 'highlight') {
            document.execCommand('hiliteColor', false, '#ffe082');
            return;
        }
        if (action === 'codeblock') {
            const saved = sel.getRangeAt(0).cloneRange();
            RaineWebsiteUI.prompt('Code block language', 'javascript', { label: 'Language', confirmText: 'Insert' }).then(function (lang) {
                if (lang === false)
                    return;
                sel.removeAllRanges();
                sel.addRange(saved);
                document.execCommand('formatBlock', false, 'PRE');
                const n = selectionElement(document.activeElement?.closest?.('[contenteditable="true"]') || document.body);
                const pre = n && n.closest && n.closest('pre');
                if (pre) {
                    const code = document.createElement('code');
                    code.textContent = pre.textContent || 'code';
                    if (lang)
                        code.className = 'language-' + String(lang).trim().replace(/[^\w+#.-]/g, '');
                    pre.textContent = '';
                    pre.appendChild(code);
                }
            });
            return;
        }
        const c = map[action];
        if (c)
            document.execCommand(c[0], false, c[1] || null);
    }
    window.RaineWebsiteVisualMarkdown = {
        toMarkdown: toMarkdown,
        fromMarkdown: fromMarkdown,
        command: command,
        activeFormats: activeFormats
    };
})();
