const { esc } = require('./template');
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
const blogCard = b => `<a href="/blog/${b.slug}/" data-blog-card data-category="${esc(b.category.trim().toLowerCase())}"
    data-tags="${esc(JSON.stringify(b.tags))}" data-read-minutes="${b.readMinutes}" data-posted="${esc(b.date)}"
    data-image="${b.hasImages ? 'images' : 'text'}" class="blog-list-card block m3-card bg-md-surface-container-high hover:border-md-primary/50 transition overflow-hidden">
    ${b.cover ? `<img src="${esc(b.cover)}" alt="" loading="lazy" class="blog-list-cover" />` : ''}
    <div class="p-6 space-y-3">${blogMeta(b)}<h2 class="text-xl font-bold text-md-on-surface">${esc(b.title)}</h2>
    <p class="text-sm text-md-on-surface-variant line-clamp-2">${esc(b.excerpt)}</p></div></a>`;
const albumCard = a => `<a href="/album/${a.slug}/" class="group relative aspect-video card-media-tile overflow-hidden bg-md-surface-container block">
    ${a.cover ? `<img src="${esc(a.cover)}" alt="${esc(a.title)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />` : ''}
    <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-5 flex flex-col justify-end text-white">
      <h3 class="font-bold text-lg">${esc(a.title)}</h3><p class="text-xs text-gray-300">${plural(a.photos.length, 'Photo')}</p></div></a>`;
const empty = (icon, text) => `<div class="p-10 m3-card bg-md-surface-container-high text-center space-y-2 text-md-on-surface-variant"><span class="material-symbols-rounded text-4xl">${icon}</span><p class="text-sm">${esc(text)}</p></div>`;
// nav.js reveals this button once it confirms an admin session.
const adminFab = (href, icon, label) => `<a data-admin-only href="${href}" class="fixed right-5 bottom-24 sm:bottom-6 z-50 h-14 px-5 rounded-2xl bg-md-primary-container text-md-on-primary-container shadow-lg hidden items-center gap-2 font-semibold"><span class="material-symbols-rounded">${icon}</span>${label}</a>`;
module.exports = { fmtDate, plural, blogCard, albumCard, blogMeta, empty, adminFab };
