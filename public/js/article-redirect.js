(() => {
    const route = location.pathname.startsWith(RaineWebsite.base + '/album/') ? '/album/' : '/blog/';
    const prefix = RaineWebsite.base + route;
    if (!location.pathname.startsWith(prefix)) return;
    const slug = location.pathname.slice(prefix.length).replace(/\/$/, '');
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
        location.replace(RaineWebsite.url(route + '?slug=' + slug) + location.hash);
})();
