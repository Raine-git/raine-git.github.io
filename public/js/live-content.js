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
    let pendingCatalog;
    function catalog() {
        if (!pendingCatalog) {
            const url = window.RaineHostedConfig.url + '/storage/v1/object/public/published-content/catalog.json';
            pendingCatalog = fetch(url, { cache: 'no-store' }).then(response => {
                if (!response.ok) throw Error('Could not load published content.');
                return response.json();
            }).finally(() => { pendingCatalog = null; });
        }
        return pendingCatalog;
    }
    window.LiveContent = {
        async articleFiles() {
            if (!window.RaineHostedConfig.contentRepository) return read('website_articles', {});
            return (await catalog()).articles;
        },
        async albums(slug = null) {
            const config = window.RaineHostedConfig;
            if (!config.contentRepository) return read('website_albums', { requested_slug: slug });
            const { albums } = await catalog();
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
