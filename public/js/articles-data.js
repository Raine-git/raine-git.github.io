(() => {
    let pending;
    async function fetchArticles() {
        const files = await window.LiveContent.articleFiles();
        if (!window.Markdown) await import(RaineWebsite.url('/js/markdown.js'));
        if (!window.RaineWebsiteContent) await import(RaineWebsite.url('/js/raine-website-content.js'));
        const articles = [];
        for (const [path, raw] of Object.entries(files)) {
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
