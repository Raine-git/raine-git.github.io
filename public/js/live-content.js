(() => {
    async function read(name, args) {
        const { url, publishableKey } = window.RaineHostedConfig;
        const response = await fetch(url + '/rest/v1/rpc/' + name, {
            method: 'POST', cache: 'no-store',
            headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
            body: JSON.stringify(args)
        });
        if (!response.ok) throw Error('Could not load public site content.');
        return response.json();
    }
    window.LiveContent = {
        async albums(slug = null) {
            const config = window.RaineHostedConfig;
            if (!config.contentRepository) return read('website_albums', { requested_slug: slug });
            const response = await fetch(config.url + '/storage/v1/object/public/published-content/catalog.json', { cache: 'no-store' });
            if (!response.ok) throw Error('Albums could not be loaded.');
            const { albums } = await response.json();
            if (slug) return albums.filter(album => album.slug === slug);
            return albums.map(({ photos = [], ...album }) => ({
                ...album, cover: album.cover || photos[0]?.src, count: photos.length,
                captions: photos.map(photo => photo.caption || '').join(' ')
            }));
        },
        escape: value => String(value ?? '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[ch])
    };
})();
