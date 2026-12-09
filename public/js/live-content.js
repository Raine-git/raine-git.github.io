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
        profile: () => read('website_profile', {}),
        albums: (slug = null) => read('website_albums', { requested_slug: slug }),
        escape: value => String(value ?? '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[ch])
    };
})();
