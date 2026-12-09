(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory;
    else root.createArticleComponents = factory;
})(globalThis, function (esc) {
    const fmtDate = d => {
        if (!d)
            return '';
        const t = new Date(d + 'T00:00:00Z');
        return isNaN(t) ? d : t.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'UTC'
        });
    };
    const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    function blogMeta(b) {
        return `<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-md-on-surface-variant">
        ${b.category ? `<span class="px-2.5 py-0.5 rounded-md bg-md-primary-container/60 text-md-on-primary-container font-medium">${esc(b.category)}</span><span>•</span>` : ''}
        <span>${b.readMinutes} min read</span><span>•</span><span>${esc(fmtDate(b.date))}</span></div>`;
    }
    const blogCard = (b, href = `/blog/${b.slug}/`) => `<a href="${esc(href)}" data-blog-card data-category="${esc(b.category.trim().toLowerCase())}"
        data-tags="${esc(JSON.stringify(b.tags))}" data-read-minutes="${b.readMinutes}" data-posted="${esc(b.date)}"
        data-image="${b.hasImages ? 'images' : 'text'}" class="blog-list-card block m3-card bg-md-surface-container-high hover:border-md-primary/50 transition overflow-hidden">
        ${b.cover ? `<img src="${esc(b.cover)}" alt="" loading="lazy" class="blog-list-cover" />` : ''}
        <div class="p-6 space-y-3">${blogMeta(b)}<h2 class="text-xl font-bold text-md-on-surface">${esc(b.title)}</h2>
        <p class="text-sm text-md-on-surface-variant line-clamp-2">${esc(b.excerpt)}</p></div></a>`;
    return { fmtDate, plural, blogMeta, blogCard };
});
