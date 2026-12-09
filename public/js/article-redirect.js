(() => {
    const prefix = RaineWebsite.base + '/blog/';
    if (!location.pathname.startsWith(prefix)) return;
    const slug = location.pathname.slice(prefix.length).replace(/\/$/, '');
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
        location.replace(RaineWebsite.url('/blog/?slug=' + slug) + location.hash);
})();
