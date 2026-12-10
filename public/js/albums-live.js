window.albumPageReady = (async () => {
    const grid = document.querySelector('.collection-results .collection-items');
    const data = document.getElementById('album-data');
    const esc = LiveContent.escape;
    try {
        const slug = new URLSearchParams(location.search).get('slug');
        if (data && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '')) throw Error('Album unavailable.');
        const albums = await LiveContent.albums(data ? slug : null);
        if (!data) {
            grid.innerHTML = albums.map(album => {
                const href = RaineWebsite.url('/album/?slug=' + encodeURIComponent(album.slug));
                const cover = album.cover ? '<img loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" alt="" src="' + esc(RaineWebsite.url(album.cover)) + '">' : '';
                return '<a class="group relative aspect-video card-media-tile overflow-hidden bg-md-surface-container block" href="' + esc(href) + '">' + cover +
                    '<div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-5 flex flex-col justify-end text-white"><h3 class="font-bold text-lg">' +
                    esc(album.title || album.slug) + '</h3><p class="text-xs">' + esc(album.count) + (album.count === 1 ? ' Photo' : ' Photos') + '</p></div></a>';
            }).join('');
            if (!albums.length) grid.textContent = 'No albums yet.';
            return;
        }
        const album = albums[0];
        if (!album) throw Error('Album unavailable.');
        const photos = album.photos || [];
        data.textContent = JSON.stringify(photos);
        const header = grid.closest('section').querySelector('header');
        header.querySelector('h1').textContent = album.title || slug;
        document.title = (album.title || slug) + ' · ' + document.title;
        header.querySelector('p').textContent = [photos.length + (photos.length === 1 ? ' Photo' : ' Photos'), album.date].filter(Boolean).join(' · ');
        header.querySelector('p + p').textContent = album.description || '';
        document.getElementById('album-download').hidden = !photos.length;
        grid.innerHTML = photos.map((photo, i) => '<button type="button" class="group relative aspect-square card-media-tile overflow-hidden bg-md-surface-container" data-index="' + i +
            '" aria-label="' + esc(photo.caption || 'Open photo ' + (i+1)) + '"><img class="w-full h-full object-cover group-hover:scale-105 transition duration-300" decoding="async" alt="' +
            esc(photo.caption) + '" data-photo-src="' + esc(RaineWebsite.url(photo.src)) + '"></button>').join('');
        if (!photos.length) grid.textContent = 'This album has no photos yet.';
        const edit = document.querySelector('a[data-admin-only][href*="/admin/album/"]');
        if (edit) edit.href = RaineWebsite.url('/admin/album/?slug=' + slug);
    } catch (error) {
        grid.textContent = error.message === 'Album unavailable.' ? error.message : 'Could not load albums. Refresh to try again.';
        if (data) document.getElementById('album-download').hidden = true;
    }
})();
