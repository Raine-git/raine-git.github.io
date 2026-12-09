(() => {
    function fill(parent, selector, value) {
        const node = parent.querySelector(selector);
        if (node && value != null) node.textContent = value;
    }
    async function refresh() {
        const site = await LiveContent.profile();
        if (!site) throw Error('Profile unavailable.');
        const about = site.about || {};
        const src = RaineWebsite.url(about.profileImage || '/images/profile.jpeg');
        for (const image of document.querySelectorAll('.profile-frame-image')) {
            image.src = src;
            if (image.alt) image.alt = (about.name || 'Site owner') + ' profile picture';
        }
        const home = document.getElementById('home-content');
        if (home && site.home) {
            fill(home, 'h1', site.home.title);
            fill(home, 'h1 + p', site.home.text);
            for (const [route, card] of [['blogs', site.home.blogsCard], ['albums', site.home.albumsCard], ['about', site.home.aboutCard]]) {
                const link = home.querySelector('a[href$="/' + route + '/"]');
                if (!link || !card) continue;
                if (route === 'about') fill(link, 'h2', card.title);
                fill(link, 'p', card.text);
            }
        }
        if (!document.querySelector('[data-profile-name]')) return;
        fill(document, '[data-profile-name]', about.name || 'Site owner');
        fill(document, '[data-profile-subtitle]', about.subtitle || '');
        fill(document, '[data-profile-bio]', about.bio || '');
        if (!window.renderAboutCards) await import(RaineWebsite.url('/js/about-cards.js'));
        const cards = renderAboutCards(site, RaineWebsite.base, LiveContent.escape);
        document.getElementById('social-cards').innerHTML = cards.socials;
        document.getElementById('contact-cards').innerHTML = cards.contactCards;
    }
    function load() { refresh().catch(error => console.warn('Public profile unavailable.', error.message)); }
    load();
    window.addEventListener('pageshow', e => { if (e.persisted) load(); });
})();
