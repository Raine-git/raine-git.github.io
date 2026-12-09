(function (root) {
    function render(site, base, esc) {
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
        return { socials, contactCards };
    }
    if (typeof module === 'object' && module.exports) module.exports = render;
    else root.renderAboutCards = render;
})(globalThis);
