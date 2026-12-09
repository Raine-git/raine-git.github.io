/* Content file formats shared by the site builder (Node) and the in-browser admin editor. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports)
        module.exports = factory(require('./markdown.js'));
    else
        root.RaineWebsiteContent = factory(root.Markdown);
})(typeof self !== 'undefined' ? self : this, function (Markdown) {
    const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
    const oneLine = s => String(s == null ? '' : s).replace(/\s*\n\s*/g, ' ').trim();
    const today = () => new Date().toISOString().slice(0, 10);
    function parseBlog(slug, raw) {
        raw = String(raw).replace(/\r\n?/g, '\n');
        const meta = {};
        let body = raw;
        const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
        if (m) {
            body = m[2];
            m[1].split('\n').forEach(l => {
                const i = l.indexOf(':');
                if (i > 0)
                    meta[l.slice(0, i).trim()] = l.slice(i + 1).trim();
            });
        }
        const words = Markdown.wordCount(body);
        return {
            slug,
            title: meta.title || slug,
            date: meta.date || '',
            category: meta.category || '',
            tags: meta.tags || '',
            excerpt: meta.excerpt || '',
            cover: meta.cover || '',
            draft: meta.draft === 'true',
            body: body.replace(/^\n+/, ''),
            readMinutes: Math.max(1, Math.round(words / 200))
        };
    }
    const serializeBlog = b => `---\ntitle: ${oneLine(b.title)}\ndate: ${b.date}\ncategory: ${oneLine(b.category)}\n${oneLine(b.tags) ? 'tags: ' + oneLine(b.tags) + '\n' : ''}excerpt: ${oneLine(b.excerpt)}\ncover: ${oneLine(b.cover)}\ndraft: ${b.draft ? 'true' : 'false'}\n---\n\n${String(b.body || '').trim()}\n`;
    function normAlbum(slug, a) {
        const photos = (Array.isArray(a.photos) ? a.photos : []).map(p => ({
            src: String(p.src || '').trim(),
            caption: oneLine(p.caption)
        })).filter(p => p.src);
        return {
            slug,
            title: a.title || slug,
            description: a.description || '',
            date: a.date || '',
            draft: !!a.draft,
            photos,
            cover: a.cover || (photos[0] && photos[0].src) || ''
        };
    }
    const serializeAlbum = a => {
        const r = normAlbum(a.slug, a);
        delete r.slug;
        return JSON.stringify(r, null, 2) + '\n';
    };
    return { SLUG_RE, slugify, oneLine, today, parseBlog, serializeBlog, normAlbum, serializeAlbum };
});
