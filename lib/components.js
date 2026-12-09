const { esc } = require('./template');
const { fmtDate, plural, blogMeta, blogCard } = require('../public/js/article-components.js')(esc);
const albumCard = a => `<a href="/album/${a.slug}/" class="group relative aspect-video card-media-tile overflow-hidden bg-md-surface-container block">
    ${a.cover ? `<img src="${esc(a.cover)}" alt="${esc(a.title)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />` : ''}
    <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-5 flex flex-col justify-end text-white">
      <h3 class="font-bold text-lg">${esc(a.title)}</h3><p class="text-xs text-gray-300">${plural(a.photos.length, 'Photo')}</p></div></a>`;
const empty = (icon, text) => `<div class="p-10 m3-card bg-md-surface-container-high text-center space-y-2 text-md-on-surface-variant"><span class="material-symbols-rounded text-4xl">${icon}</span><p class="text-sm">${esc(text)}</p></div>`;
// nav.js reveals this button once it confirms an admin session.
const adminFab = (href, icon, label) => `<a data-admin-only href="${href}" class="fixed right-5 bottom-24 sm:bottom-6 z-50 h-14 px-5 rounded-2xl bg-md-primary-container text-md-on-primary-container shadow-lg hidden items-center gap-2 font-semibold"><span class="material-symbols-rounded">${icon}</span>${label}</a>`;
module.exports = { fmtDate, plural, blogCard, albumCard, blogMeta, empty, adminFab };
