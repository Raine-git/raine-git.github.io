window.articlePageReady = (async () => {
    const list = document.getElementById('blog-list');
    const article = document.querySelector('article');
    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
    const { blogCard, blogMeta } = createArticleComponents(esc);
    const readerUrl = slug => RaineWebsite.url('/blog/?slug=' + slug);
    function listMessage(message) {
        list.textContent = message;
        document.getElementById('blog-count').textContent = '';
        document.querySelector('.blog-filter-toolbar').hidden = true;
        document.getElementById('blog-filters-open').hidden = true;
    }
    try {
        const posts = await loadPublicArticles();
        if (list) {
            if (!posts.length) return listMessage('No posts yet.');
            const tags = new Map();
            list.innerHTML = posts.map(post => {
                const labels = [post.category, ...post.tags.split(',')].map(t => t.trim()).filter(Boolean);
                for (const label of labels) tags.set(label.toLowerCase(), label);
                return blogCard({
                    ...post, cover: RaineWebsite.url(post.cover),
                    tags: labels.map(label => label.toLowerCase()),
                    hasImages: Boolean(post.cover || /<img\b/i.test(Markdown.renderBlog(post.body)))
                }, readerUrl(post.slug));
            }).join('');
            for (const group of document.querySelectorAll('[data-blog-filter="tag"]')) {
                for (const [key, name] of [...tags].sort((a,b) => a[1].localeCompare(b[1]))) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.dataset.blogValue = key;
                    button.textContent = name;
                    group.appendChild(button);
                }
            }
            return;
        }
        const slug = new URLSearchParams(location.search).get('slug');
        const index = posts.findIndex(post => post.slug === slug);
        if (index < 0) { article.textContent = 'Article unavailable.'; return; }
        const post = posts[index];
        document.title = post.title + ' · ' + document.title;
        article.querySelector('h1').textContent = post.title;
        document.getElementById('article-meta').innerHTML = blogMeta(post);
        document.getElementById('article-excerpt').textContent = post.excerpt;
        const body = document.getElementById('post-body');
        body.innerHTML = Markdown.renderBlog(post.body);
        for (const node of body.querySelectorAll('[src^="/"], [href^="/"]')) {
            const attr = node.hasAttribute('src') ? 'src' : 'href';
            node.setAttribute(attr, RaineWebsite.url(node.getAttribute(attr)));
        }
        if (post.cover) {
            const cover = document.createElement('img');
            cover.alt = '';
            cover.className = 'w-full rounded-3xl object-cover max-h-96';
            cover.src = RaineWebsite.url(post.cover);
            article.querySelector('.collection-items').prepend(cover);
        }
        const nav = article.querySelector('nav');
        for (const [other, label] of [[posts[index+1], 'Older'], [posts[index-1], 'Newer']]) {
            if (!other) { nav.appendChild(document.createElement('span')); continue; }
            const link = document.createElement('a');
            link.href = readerUrl(other.slug);
            link.className = 'p-4 m3-card';
            link.textContent = label + ' · ' + other.title;
            nav.appendChild(link);
        }
        const edit = document.querySelector('a[data-admin-only][href*="/admin/blog/"]');
        if (edit) edit.href = RaineWebsite.url('/admin/blog/?slug=' + post.slug);
    } catch {
        const message = 'Could not load articles. Check your connection and refresh to retry.';
        if (list) listMessage(message);
        else article.textContent = message;
    }
})();
