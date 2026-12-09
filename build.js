const fs = require('fs'), path = require('path');
const T = require('./lib/template'), C = require('./lib/content'), comp = require('./lib/components');
const SETTINGS = require('./lib/settings-index'), Markdown = require('./public/js/markdown.js');
const { esc } = T;
const ROOT = __dirname, OUT = path.join(ROOT, 'dist');
const NAVS = ['home', 'blogs', 'albums', 'utilities', 'about'];
const BLOG_TITLE = 'Articles';
const embed = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const scriptVersions = {
    'admin/dashboard': '20261209-load-error',
    'gallery': '20261126-details-header',
    'album-download': '20261126-browser-save',
    'utilities/timezone': '20261126-smooth-scroll',
    'm3-calendar': '20261122-shared-calendar',
    'blog-list': '20261123-filter-motion',
    'raine-website-content': '20261122-blog-tags',
    'markdown': '20261118-blog-lines',
    'markdown-visual': '20261118-blog-lines',
    'admin/blog-editor': '20261122-blog-tags',
    'collection-loading': '20261123-collection-stagger',
    'settings': '20261122-control-motion',
};
const script = (...names) => names.map(name => `<script src="/js/${name}.js?v=${scriptVersions[name] || '20261111j'}" defer></script>`).join('\n  ');
const plain = md => md.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`~\[\]()!|]/g, ' ').replace(/\s+/g, ' ').trim();
function computeBase(cfg) {
    const norm = b => {
        b = String(b || '').trim().replace(/^\/+|\/+$/g, '');
        return b ? '/' + b : '';
    };
    if (process.env.SITE_BASE !== undefined)
        return norm(process.env.SITE_BASE);
    if (cfg.base && cfg.base !== 'auto')
        return norm(cfg.base);
    const repo = (process.env.GITHUB_REPOSITORY || '').split('/')[1] || ''; // set automatically by GitHub Actions
    return repo && !/\.github\.io$/i.test(repo) ? '/' + repo : '';
}
function build() {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
    const base = computeBase(cfg);
    const hosted = process.env.GITHUB_ACTIONS === 'true';
    if (hosted && !cfg.supabase?.publishableKey) throw Error('Missing hosted editor configuration');
    const adminApi = hosted ? [] : ['admin/local-api'];
    const hostedSource = hosted ? fs.readFileSync(path.join(ROOT, 'public/js/admin/hosted-api.js')) : null;
    const hostedModule = hosted && 'admin/hosted-' + require('node:crypto').createHash('sha256').update(hostedSource).digest('hex').slice(0, 12);
    fs.rmSync(OUT, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    fs.mkdirSync(OUT, { recursive: true });
    const write = (rel, data) => {
        const f = path.join(OUT, rel);
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, data);
    };
    const vendorDir = path.join(ROOT, 'public/vendor');
    const prefix = html => base ? html.replace(/\b(href|src|action)="\/(?!\/)/g, `$1="${base}/`) : html;
    function page(rel, name, o = {}) {
        const d = {
            loginLabel: hosted ? 'Email' : 'Username',
            loginType: hosted ? 'email' : 'text',
            hostedScripts: hosted ? script('admin/connection', hostedModule, 'articles-data') : '',
            contentRoute: /^(blogs?|albums?)\//.test(rel),
            siteName: cfg.siteName,
            blogTitle: BLOG_TITLE,
            topTitle: cfg.siteName,
            backHref: '',
            nav: '',
            isMain: 'false',
            bar: '',
            showPillNav: '1',
            navAuthGate: '',
            mainWidth: 'max-w-4xl',
            scripts: '',
            description: '',
            noindex: '',
            base,
            profileInitial: ((C.site().about || {}).initial || 'RT.'),
            profileImage: ((C.site().about || {}).profileImage || '/images/profile.jpeg'),
            ...o
        };
        d.shapeLoader = d.loadCollection && !d.albumProgress;
        d.showProfile = d.backHref ? '' : '1';
        d.showSettings = rel.startsWith('settings/') ? '' : '1';
        d.showSearch = rel.startsWith('settings/') ? '' : '1';
        d.pageTitle = o.pageTitle ? `${o.pageTitle} · ${cfg.siteName}` : cfg.siteName;
        for (const n of NAVS)
            d['pill_' + n] = d.nav === n ? 'is-active' : '', d['nav_' + n] = d.nav === n ? 'text-md-primary font-bold' : '';
        write(rel, prefix(T.render(name, d)));
    }
    const site = C.site(), blogs = hosted ? [] : C.listBlogs(), albums = C.listAlbums(), h = site.home || {}, a = site.about || {};
    const settingsPage = (rel, name, title, extra = {}) => page(rel, name, {
        pageTitle: title,
        topTitle: title,
        backHref: '/settings/',
        bar: 'large',
        showPillNav: '',
        ...extra
    });
    page('index.html', 'home', {
        pageTitle: '',
        topTitle: 'Home',
        nav: 'home',
        isMain: 'true',
        description: h.text,
        heroBadge: h.badge,
        heroTitle: h.title,
        heroText: h.text,
        initial: a.initial || 'RT.',
        profileImage: a.profileImage || '/images/profile.jpeg',
        blogsCardTitle: (h.blogsCard || {}).title,
        blogsCardText: (h.blogsCard || {}).text,
        albumsCardTitle: (h.albumsCard || {}).title,
        albumsCardText: (h.albumsCard || {}).text,
        aboutCardTitle: (h.aboutCard || {}).title || 'About & Contact',
        aboutCardText: (h.aboutCard || {}).text || 'Learn more about me and find ways to get in touch.'
    });
    const blogCategories = [...new Set(blogs.map(b => (b.category || '').trim()).filter(Boolean))].sort((x, y) => x.localeCompare(y));
    const tagNames = new Map();
    const blogDetails = blogs.map(blog => {
        const html = (Markdown.renderBlog || Markdown.render)(blog.body);
        const tags = [blog.category, ...blog.tags.split(',')].map(tag => tag.trim()).filter(Boolean);
        const keys = tags.map(tag => {
            const key = tag.toLowerCase();
            if (!tagNames.has(key))
                tagNames.set(key, tag);
            return key;
        });
        return { ...blog, html, tags: [...new Set(keys)], hasImages: Boolean(blog.cover || /<img\b/i.test(html)) };
    });
    const tagButtons = blogs.length ? [
        '<button type="button" class="is-selected" data-blog-value="" aria-pressed="true">All tags</button>',
        ...[...tagNames].sort((a, b) => a[1].localeCompare(b[1]))
            .map(([key, name]) => `<button type="button" data-blog-value="${esc(key)}" aria-pressed="false">${esc(name)}</button>`)
    ].join('') : '';
    page('blogs/index.html', 'blogs', {
        pageTitle: BLOG_TITLE,
        topTitle: BLOG_TITLE,
        nav: 'blogs',
        isMain: 'true',
        count: comp.plural(blogs.length, 'Article'),
        tagButtons: hosted ? '<button type="button" data-blog-value="">All tags</button>' : tagButtons,
        calendarId: 'blog-calendar',
        list: hosted ? '' : blogDetails.map(blog => comp.blogCard(blog)).join('') || comp.empty('article', 'No posts yet.'),
        fab: comp.adminFab('/admin/blog/', 'add', 'New post'),
        loadCollection: true,
        scripts: script('m3-calendar', ...(hosted ? ['article-components', 'articles-live'] : []), 'blog-list', 'collection-loading')
    });
    if (hosted) {
        page('blog/index.html', 'blog', {
            pageTitle: 'Article', topTitle: BLOG_TITLE, nav: 'blogs', backHref: '/blogs/',
            loadCollection: true, fab: comp.adminFab('/admin/blog/', 'edit', 'Edit'),
            scripts: script('article-components', 'articles-live', 'blog-reader', 'collection-loading')
        });
    }
    blogs.forEach((b, i) => {
        const link = (p, label, align) => p ? `<a href="/blog/${p.slug}/" class="p-4 m3-card hover:bg-md-surface-container-highest transition space-y-1 ${align}"><span class="block text-xs text-md-on-surface-variant">${label}</span><span class="block font-bold text-sm">${esc(p.title)}</span></a>` : '<span></span>';
        page(`blog/${b.slug}/index.html`, 'blog', {
            pageTitle: b.title,
            topTitle: BLOG_TITLE,
            backHref: '/blogs/',
            nav: 'blogs',
            description: b.excerpt,
            title: b.title,
            excerpt: b.excerpt,
            cover: b.cover,
            body: blogDetails[i].html,
            meta: comp.blogMeta(b),
            prevNext: link(blogs[i + 1], '← Older', '') + link(blogs[i - 1], 'Newer →', 'text-right'),
            fab: comp.adminFab(`/admin/blog/?slug=${b.slug}`, 'edit', 'Edit'),
            loadCollection: true,
            scripts: script('blog-reader', 'collection-loading')
        });
    });
    page('albums/index.html', 'albums', {
        pageTitle: 'Photo Albums',
        topTitle: 'Photo Albums',
        nav: 'albums',
        isMain: 'true',
        list: albums.map(comp.albumCard).join('') || comp.empty('photo_library', 'No albums yet.'),
        fab: comp.adminFab('/admin/album/', 'add', 'New album'),
        loadCollection: true,
        scripts: script('collection-loading')
    });
    albums.forEach(al => {
        const grid = al.photos.map((p, i) => `<button type="button" data-index="${i}" class="group relative aspect-square card-media-tile overflow-hidden bg-md-surface-container" aria-label="${esc(p.caption || 'Open photo ' + (i + 1))}"><img src="${esc(p.src)}" alt="${esc(p.caption)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" /></button>`).join('');
        page(`album/${al.slug}/index.html`, 'album', {
            pageTitle: al.title,
            topTitle: 'Photo Albums',
            backHref: '/albums/',
            nav: 'albums',
            description: al.description,
            title: al.title,
            meta: [comp.plural(al.photos.length, 'Photo'), comp.fmtDate(al.date)].filter(Boolean).join(' • '),
            grid: grid || comp.empty('photo_library', 'This album has no photos yet.'),
            photosJson: embed(al.photos),
            fab: comp.adminFab(`/admin/album/?slug=${al.slug}`, 'edit', 'Edit'),
            loadCollection: true,
            albumProgress: '1',
            hasPhotos: al.photos.length > 0,
            scripts: script('gallery', 'collection-loading', 'album-download')
        });
    });
    const brandSlugs = {
        spotify: 'spotify',
        lastfm: 'lastdotfm',
        facebook: 'facebook',
        x: 'x',
        twitch: 'twitch',
        youtube: 'youtube',
        github: 'github',
        pinterest: 'pinterest',
        tiktok: 'tiktok',
        reddit: 'reddit',
        snapchat: 'snapchat',
        whatsapp: 'whatsapp',
        telegram: 'telegram',
        threads: 'threads',
        bluesky: 'bluesky',
        mastodon: 'mastodon',
        tumblr: 'tumblr',
        discord: 'discord'
    };
    const socialIcon = x => {
        const type = String(x.type || '').toLowerCase();
        if (type === 'email')
            return '<span class="material-symbols-rounded social-generic-icon">mail</span>';
        if (type === 'globe')
            return '<span class="material-symbols-rounded social-generic-icon">language</span>';
        if (type === 'custom')
            return `<span class="social-letter-icon">${esc((x.letter || x.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
        const slug = brandSlugs[type];
        return slug ? `<span class="social-brand-icon" aria-hidden="true" style="--brand-mask: url('${base}/vendor/${slug}.svg')"></span>` : '<span class="material-symbols-rounded social-generic-icon">public</span>';
    };
    const actionIcon = (url, name, copyLabel, copyAttribute, value) => {
        const email = /^mailto:/i.test(url);
        const phone = /^tel:/i.test(url);
        const symbol = !url ? 'content_copy' : email ? 'mail' : phone ? 'call' : 'open_in_new';
        const label = esc(!url ? copyLabel : email ? 'Send email to ' + name : phone ? 'Call ' + name : 'Open ' + name + ' in a new tab');
        const attributes = `class="m3-split-main" aria-label="${label}" title="${label}"`;
        const glyph = `<span class="material-symbols-rounded" aria-hidden="true">${symbol}</span>`;
        return url
            ? `<a href="${esc(url)}" target="_blank" rel="noopener" ${attributes}>${glyph}</a>`
            : `<button type="button" ${copyAttribute}="${esc(value)}" ${attributes}>${glyph}</button>`;
    };
    const socials = (site.socials || []).map((x, i) => {
        const url = String(x.url || '').trim(), handle = String(x.handle || '').trim();
        const hasLink = /^(?:https?:\/\/|mailto:|tel:)/i.test(url);
        const mainAction = actionIcon(hasLink ? url : '', x.name, 'Copy ' + x.name + ' username', 'data-copy-social-username', handle);
        const menuItems = [
            hasLink ? `<a href="${esc(url)}" role="menuitem"><span class="material-symbols-rounded">open_in_browser</span><span>Open in this tab</span></a>` : '',
            hasLink ? `<button type="button" role="menuitem" data-copy-social="${esc(url)}"><span class="material-symbols-rounded">content_copy</span><span>Copy link</span></button>` : '',
            handle ? `<button type="button" role="menuitem" data-copy-social-username="${esc(handle)}"><span class="material-symbols-rounded">badge</span><span>Copy username</span></button>` : ''
        ].filter(Boolean).join('');
        return `<div class="p-5 m3-card social-card bg-md-surface-container-high flex items-center justify-between gap-4 transition">
      <div class="flex items-center gap-3 min-w-0">${socialIcon(x)}<div class="min-w-0"><p class="font-bold text-sm">${esc(x.name)}</p><p class="text-xs text-md-on-surface-variant truncate">${esc(handle)}</p></div></div>
      <div class="m3-split-button social-go-split" data-social-split="${i}">${mainAction}<button type="button" class="m3-split-trailing" data-social-menu aria-label="More options" aria-expanded="false"><span class="material-symbols-rounded">arrow_drop_down</span></button><div class="m3-split-menu" role="menu" hidden>${menuItems}</div></div></div>`;
    }).join('');
    const contact = site.contact || {}, contactCards = (Array.isArray(contact.cards) && contact.cards.length ? contact.cards : (contact.email ? [{
            icon: 'mail',
            title: 'Email',
            value: contact.email,
            url: 'mailto:' + contact.email
        }] : [])).map((c, i) => {
        const url = String(c.url || '').trim(), value = String(c.value || '').trim(), icon = String(c.icon || 'contact_page');
        const hasLink = /^(?:https?:\/\/|mailto:|tel:)/i.test(url);
        const mainAction = actionIcon(hasLink ? url : '', value || c.title, 'Copy ' + (c.title || 'contact detail'), 'data-copy-contact-value', value);
        const menuItems = [
            hasLink ? `<a href="${esc(url)}" role="menuitem"><span class="material-symbols-rounded">open_in_browser</span><span>Open in this tab</span></a>` : '',
            hasLink ? `<button type="button" role="menuitem" data-copy-contact-link="${esc(url)}"><span class="material-symbols-rounded">content_copy</span><span>Copy link</span></button>` : '',
            value ? `<button type="button" role="menuitem" data-copy-contact-value="${esc(value)}"><span class="material-symbols-rounded">content_copy</span><span>Copy ${esc(c.title || 'value')}</span></button>` : ''
        ].filter(Boolean).join('');
        return `<div class="contact-action-card m3-card p-5 flex items-center gap-4"><span class="m3-icon bg-md-primary-container text-md-on-primary-container"><span class="material-symbols-rounded">${esc(icon)}</span></span><span class="min-w-0 flex-1"><span class="m3-title">${esc(c.title || 'Contact')}</span><span class="m3-sub">${esc(value)}</span></span><div class="m3-split-button contact-go-split" data-contact-split="${i}">${mainAction}<button type="button" class="m3-split-trailing" data-contact-menu aria-label="More options" aria-expanded="false"><span class="material-symbols-rounded">arrow_drop_down</span></button><div class="m3-split-menu" role="menu" hidden>${menuItems}</div></div></div>`;
    }).join('');
    page('about/index.html', 'about', {
        pageTitle: 'About & Contact',
        topTitle: 'About & Contact',
        nav: 'about',
        isMain: 'true',
        initial: a.initial || 'J',
        profileImage: a.profileImage || '/images/profile.jpeg',
        name: a.name || 'Raine T.',
        subtitle: a.subtitle,
        bio: a.bio,
        socials,
        contactCards,
        scripts: script('about')
    });
    page('utilities/index.html', 'utilities', {
        pageTitle: 'Utilities',
        topTitle: 'Utilities',
        nav: 'utilities',
        isMain: 'true',
        description: 'Markdown, QR code, and time zone utilities.'
    });
    page('utilities/markdown/index.html', 'utilities/markdown', {
        pageTitle: 'Markdown Studio (BETA)',
        topTitle: 'Markdown Studio (BETA)',
        backHref: '/utilities/',
        nav: 'utilities',
        mainWidth: 'max-w-6xl',
        scripts: '<script src="/vendor/html2canvas.js" defer></script>\n  ' + script('markdown', 'markdown-visual', 'export-utils', 'utilities/markdown')
    });
    page('utilities/qr/index.html', 'utilities/qr', {
        pageTitle: 'QR Code Generator',
        topTitle: 'QR Code Generator',
        backHref: '/utilities/',
        nav: 'utilities',
        mainWidth: 'max-w-6xl',
        scripts: '<script src="/vendor/qrcode.js" defer></script>\n  ' + script('export-utils', 'utilities/qr')
    });
    page('utilities/character-counter/index.html', 'utilities/character-counter', {
        pageTitle: 'Text Utilities', topTitle: 'Text Utilities', backHref: '/utilities/',
        nav: 'utilities', scripts: script('utilities/card-drag', 'utilities/character-counter')
    });
    page('utilities/lan-test/index.html', 'utilities/lan-test', {
        pageTitle: 'LAN Speed Test', topTitle: 'LAN Speed Test', backHref: '/utilities/',
        nav: 'utilities', scripts: script('utilities/lan-test')
    });
    for (const [slug, title] of [['uses', 'What is this useful for?'], ['how', 'How this test works'], ['help', "Help, I'm having problems!"]]) {
        page('utilities/lan-test/' + slug + '/index.html', 'utilities/lan-' + slug, {
            pageTitle: title, topTitle: title, backHref: '/utilities/lan-test/', nav: 'utilities'
        });
    }
    page('utilities/time-zone/index.html', 'utilities/timezone', {
        pageTitle: 'Time Zone Converter',
        topTitle: 'Time Zone Converter',
        backHref: '/utilities/',
        nav: 'utilities',
        mainWidth: 'max-w-6xl',
        calendarId: 'tz-date-dialog',
        scripts: script('m3-calendar', 'utilities/card-drag', 'utilities/timezone')
    });
    settingsPage('settings/index.html', 'settings', 'Settings', {
        backHref: '/',
        scripts: script('settings'),
        settingsJson: embed(SETTINGS)
    });
    settingsPage('settings/appearance/index.html', 'settings-appearance', 'Display & Appearance', { scripts: script('settings') });
    settingsPage('settings/accessibility/index.html', 'settings-accessibility', 'Accessibility', { scripts: script('settings') });
    settingsPage('settings/credits/index.html', 'settings-credits', 'Credits and Licenses');
    const licenseTexts = {};
    for (const component of ['material-symbols', 'simpleicons', 'googlesansflex', 'figtree', 'roboto', 'jetbrainsmono', 'tailwind', 'html2canvas', 'qrcode', 'nodejs', 'm3loading']) {
        const key = component.replace('-', '') + 'License';
        licenseTexts[key] = fs.readFileSync(path.join(ROOT, 'public/vendor', component + '-license.txt'), 'utf8');
    }
    settingsPage('settings/credits/licenses/index.html', 'settings-licenses', 'Component licenses', {
        backHref: '/settings/credits/',
        ...licenseTexts
    });
    settingsPage('settings/device/index.html', 'settings-device', 'Device Information', { scripts: script('device-page') });
    const adm = { noindex: '1', backHref: '/settings/', mainWidth: 'max-w-6xl' };
    page('admin/index.html', 'admin', {
        ...adm,
        nav: '',
        navAuthGate: '1',
        pageTitle: 'Administrator',
        topTitle: 'Administrator',
        scripts: script('markdown', 'raine-website-content', ...adminApi, 'admin/dashboard')
    });
    page('admin/blog/index.html', 'admin-blog-edit', {
        ...adm,
        nav: '',
        backHref: '/admin/',
        pageTitle: 'Blog editor',
        topTitle: 'Blog editor',
        scripts: script('markdown', 'markdown-visual', 'raine-website-content', ...adminApi, 'cropper', 'admin/blog-editor')
    });
    page('admin/album/index.html', 'admin-album-edit', {
        ...adm,
        nav: '',
        backHref: '/admin/',
        pageTitle: 'Album editor',
        topTitle: 'Album editor',
        scripts: script('raine-website-content', ...adminApi, 'cropper', 'admin/album-editor')
    });
    page('admin/site/index.html', 'admin-site-edit', {
        ...adm,
        nav: '',
        backHref: '/admin/',
        pageTitle: 'About & contact editor',
        topTitle: 'About & contact editor',
        scripts: script(...adminApi, 'admin/site-editor')
    });
    page('404.html', '404', { pageTitle: 'Not found', topTitle: 'Not found', backHref: '/' });
    const index = [
        { k: 'Page', t: 'Home', s: 'Welcome to my personal corner of the web', u: '/', i: 'home' },
        {
            k: 'Page',
            t: BLOG_TITLE,
            s: comp.plural(blogs.length, 'article'),
            x: blogCategories.join(' '),
            u: '/blogs/',
            i: 'article'
        },
        ...blogCategories.map(c => ({
            k: 'Category',
            t: c,
            s: BLOG_TITLE + ' category',
            x: 'blog essay category ' + c,
            u: '/blogs/?category=' + encodeURIComponent(c.toLowerCase()),
            i: 'label'
        })),
        { k: 'Utility', t: 'Text Utilities', s: 'Count characters and words, estimate reading time, convert case, and clean up text', u: '/utilities/character-counter/', i: 'text_fields' },
        { k: 'Utility', t: 'LAN Speed Test', s: 'Measure latency and transfer speed between devices', u: '/utilities/lan-test/', i: 'speed' },
        { k: 'Page', t: 'Photo Albums', s: comp.plural(albums.length, 'album'), u: '/albums/', i: 'photo_library' },
        {
            k: 'Page',
            t: 'Utilities',
            s: 'Markdown Studio, QR Code Generator, and Time Zone Converter',
            u: '/utilities/',
            i: 'construction'
        },
        {
            k: 'Utility',
            t: 'Markdown Studio (BETA)',
            s: 'Preview and export Markdown',
            u: '/utilities/markdown/',
            i: 'markdown'
        },
        {
            k: 'Utility',
            t: 'QR Code Generator',
            s: 'Preview and create QR codes for links, WiFi networks, and vCard',
            u: '/utilities/qr/',
            i: 'qr_code_2'
        },
        {
            k: 'Utility',
            t: 'Time Zone Converter',
            s: 'Compare one time across different time zones',
            u: '/utilities/time-zone/',
            i: 'schedule'
        },
        {
            k: 'Page',
            t: 'About & Contact',
            s: a.subtitle || '',
            x: (a.bio || '') + ' ' + (site.contact || {}).email,
            u: '/about/',
            i: 'person'
        },
        { k: 'Page', t: 'Settings', s: 'Appearance, accessibility, device', u: '/settings/', i: 'settings' },
        ...blogs.map(b => ({
            k: 'Blog',
            t: b.title,
            s: b.excerpt,
            x: `${b.category} ${plain(b.body)}`.slice(0, 5000),
            u: `/blog/${b.slug}/`,
            i: 'article'
        })),
        ...albums.map(al => ({
            k: 'Album',
            t: al.title,
            s: al.description || comp.plural(al.photos.length, 'photo'),
            x: al.photos.map(p => p.caption).join(' '),
            u: `/album/${al.slug}/`,
            i: 'photo_library'
        })),
        ...SETTINGS.map(s => ({
            k: 'Setting',
            t: s.title,
            s: `${s.group} · ${s.desc}`,
            x: s.kw,
            u: s.href,
            i: s.icon
        }))
    ];
    write('search-index.json', JSON.stringify(index));
    const copy = (src, dest) => {
        if (fs.existsSync(src))
            fs.cpSync(src, path.join(OUT, dest), { recursive: true });
    };
    copy(vendorDir, 'vendor');
    copy(path.join(ROOT, 'public', 'css'), 'css');
    copy(path.join(ROOT, 'public', 'js'), 'js');
    if (hosted) write('js/' + hostedModule + '.js', hostedSource);
    if (hosted)
        write('js/admin/connection.js', 'window.RaineHostedConfig = ' + embed(cfg.supabase) + ';');
    copy(path.join(ROOT, 'public', 'images'), 'images');
    copy(path.join(ROOT, 'public', 'data'), 'data');
    copy(path.join(ROOT, 'content', 'uploads'), 'uploads');

    page('offline.html', 'offline', { pageTitle: 'Offline', noindex: true });
    write('manifest.webmanifest', JSON.stringify({
        name: cfg.siteName,
        short_name: cfg.siteName,
        id: './',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#FEF7FF',
        theme_color: '#FEF7FF',
        icons: [192, 512].map(size => ({
            src: 'images/app-' + size + '.png',
            sizes: size + 'x' + size,
            type: 'image/png'
        }))
    }));
    const shellFiles = [];
    const revision = require('node:crypto').createHash('sha256');
    function collectShell(directory) {
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
            const file = path.join(directory, entry.name);
            const relative = path.relative(OUT, file).split(path.sep).join('/');
            if (/^(uploads|admin|blogs?|albums?)(\/|$)/.test(relative)) continue;
            if (entry.isDirectory()) {
                collectShell(file);
            } else if (!relative.endsWith('.txt')) {
                const url = relative.replace(/(^|\/)index\.html$/, '$1') || './';
                shellFiles.push(url);
                revision.update(relative).update(fs.readFileSync(file));
            }
        }
    }
    collectShell(OUT);
    const worker = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    write('sw.js', worker.replace('__SHELL_VERSION__', revision.digest('hex').slice(0, 20))
        .replace('__SHELL_FILES__', JSON.stringify(shellFiles)));
    write('.nojekyll', '');
    console.log(`Built ${blogs.length} posts, ${albums.length} albums -> dist/ (base path: "${base || '/'}")`);
}
module.exports = { build, OUT, ROOT };
if (require.main === module)
    build();
