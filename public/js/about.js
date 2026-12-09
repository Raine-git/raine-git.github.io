(function () {
    const selector = '.social-go-split .m3-split-menu,.contact-go-split .m3-split-menu,[data-about-menu]';
    function closeMenu(menu, button) {
        if (!menu || menu.hidden || menu.classList.contains('is-closing'))
            return;
        menu.classList.add('is-closing');
        if (button)
            button.setAttribute('aria-expanded', 'false');
        setTimeout(function () {
            menu.hidden = true;
            menu.classList.remove('is-closing');
            if (menu._home && menu.parentElement !== menu._home)
                menu._home.appendChild(menu);
            menu.style.cssText = '';
        }, RaineWebsiteUI.menuExitTime());
    }
    function closeAll(except) {
        document.querySelectorAll(selector).forEach(function (menu) {
            if (menu !== except)
                closeMenu(menu, menu._button);
        });
    }
    function openMenu(button) {
        const wrap = button.closest('.social-go-split,.contact-go-split'), menu = wrap && wrap.querySelector('.m3-split-menu');
        if (!menu)
            return;
        closeAll(menu);
        if (!menu._home)
            menu._home = menu.parentElement;
        menu._button = button;
        menu.dataset.aboutMenu = '';
        document.body.appendChild(menu);
        menu.hidden = false;
        menu.classList.remove('is-closing');
        const r = button.getBoundingClientRect(), w = 220, h = menu.offsetHeight || 144;
        let top = r.bottom + 6;
        if (top + h > innerHeight - 8)
            top = Math.max(8, r.top - h - 6);
        menu.style.position = 'fixed';
        menu.style.width = w + 'px';
        menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
        menu.style.top = top + 'px';
        menu.style.zIndex = '2147483300';
        button.setAttribute('aria-expanded', 'true');
    }
    document.addEventListener('click', function (e) {
        const trigger = e.target.closest('[data-social-menu],[data-contact-menu]');
        if (trigger) {
            e.preventDefault();
            e.stopPropagation();
            const wrap = trigger.closest('.social-go-split,.contact-go-split'), menu = wrap && wrap.querySelector('.m3-split-menu');
            if (menu) {
                if (menu.hidden)
                    openMenu(trigger);
                else
                    closeMenu(menu, trigger);
            }
            return;
        }
        const user = e.target.closest('[data-copy-social-username]');
        if (user) {
            e.preventDefault();
            RaineWebsite.copy(user.dataset.copySocialUsername || '', 'Username copied');
            closeAll();
            return;
        }
        const social = e.target.closest('[data-copy-social]');
        if (social) {
            e.preventDefault();
            RaineWebsite.copy(social.dataset.copySocial || '', 'Link copied');
            closeAll();
            return;
        }
        const contactValue = e.target.closest('[data-copy-contact-value]');
        if (contactValue) {
            e.preventDefault();
            RaineWebsite.copy(contactValue.dataset.copyContactValue || '', 'Copied');
            closeAll();
            return;
        }
        const contactLink = e.target.closest('[data-copy-contact-link]');
        if (contactLink) {
            e.preventDefault();
            RaineWebsite.copy(contactLink.dataset.copyContactLink || '', 'Link copied');
            closeAll();
            return;
        }
        const action = e.target.closest('.m3-split-menu a');
        if (action) {
            closeAll();
            return;
        }
        if (!e.target.closest('.social-go-split,.contact-go-split,.m3-split-menu'))
            closeAll();
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape')
            closeAll();
    });
    addEventListener('resize', () => closeAll(), { passive: true });
    addEventListener('scroll', () => closeAll(), { passive: true });
})();
