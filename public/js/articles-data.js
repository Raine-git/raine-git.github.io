(() => {
    let pending;
    async function fetchArticles() {
        const { url, publishableKey } = window.RaineHostedConfig;
        const repository = window.RaineHostedConfig.contentRepository === true;
        const response = repository ? await fetch(url + '/storage/v1/object/public/published-content/catalog.json', { cache: 'no-store' }) : await fetch(url + '/rest/v1/rpc/website_articles', {
            method: 'POST', headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
            body: '{}', cache: 'no-store'
        });
        if (!response.ok) throw Error('Articles could not be loaded.');
        if (!window.Markdown) await import(RaineWebsite.url('/js/markdown.js'));
        if (!window.RaineWebsiteContent) await import(RaineWebsite.url('/js/raine-website-content.js'));
        const articles = [];
        for (const [path, raw] of Object.entries(repository ? (await response.json()).articles : await response.json())) {
            const match = /^content\/blogs\/([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(path);
            if (!match) continue;
            const article = RaineWebsiteContent.parseBlog(match[1], raw);
            if (!article.draft) articles.push(article);
        }
        return articles.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
    }
    window.loadPublicArticles = function () {
        if (!pending) pending = fetchArticles().finally(() => { pending = null; });
        return pending;
    };
})();
