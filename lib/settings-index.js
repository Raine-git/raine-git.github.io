const P = '/settings/appearance', A = '/settings/accessibility', D = '/settings/device';
module.exports = [
    {
        title: 'Credits and Licenses',
        desc: 'Site components, credits, and open-source licenses',
        group: 'Settings',
        href: '/settings/credits/',
        icon: 'info',
        kw: 'attribution licences fonts design material symbols icons simple icons tailwind html2canvas qr code figtree roboto google sans flex jetbrains mono'
    },
    {
        title: 'Display & Appearance',
        desc: 'Theme, accent colour, page width, display size, font size and weight',
        group: 'Settings',
        href: P,
        icon: 'palette',
        kw: 'theme look'
    },
    {
        title: 'Dark mode',
        desc: 'Use a dark colour scheme',
        group: 'Display & Appearance',
        href: P + '#dark-mode',
        icon: 'dark_mode',
        kw: 'theme night light black'
    },
    {
        title: 'Accent colour',
        desc: 'Colours the whole site, backgrounds included',
        group: 'Display & Appearance',
        href: P + '#accent',
        icon: 'format_color_fill',
        kw: 'color colour palette custom picker material you seed'
    },
    {
        title: 'Page width',
        desc: 'Make the content window wider or narrower',
        group: 'Display & Appearance',
        href: P + '#page-width',
        icon: 'width',
        kw: 'layout content wide wider no limit screen'
    },
    {
        title: 'Display size',
        desc: 'Make items on screen bigger or smaller',
        group: 'Display & Appearance',
        href: P + '#display-size',
        icon: 'aspect_ratio',
        kw: 'display scale small large largest density'
    },
    {
        title: 'Font size',
        desc: 'Make text smaller or larger',
        group: 'Display & Appearance',
        href: P + '#font-size',
        icon: 'format_size',
        kw: 'text zoom scale'
    },
    {
        title: 'Font weight',
        desc: 'Make text thinner or heavier',
        group: 'Display & Appearance',
        href: P + '#font-weight',
        icon: 'format_bold',
        kw: 'text weight thin bold extra bold'
    },
    {
        title: 'Accessibility',
        desc: 'High contrast, extra bold font, motion, transparency',
        group: 'Settings',
        href: A,
        icon: 'accessibility_new',
        kw: 'a11y'
    },
    {
        title: 'Sync with device settings',
        desc: 'Follow the accessibility options your device reports',
        group: 'Accessibility',
        href: A + '#match-device',
        icon: 'devices',
        kw: 'system automatic detect sync match'
    },
    {
        title: 'High contrast',
        desc: 'Strong outlines around text and navigation buttons',
        group: 'Accessibility',
        href: A + '#high-contrast',
        icon: 'contrast',
        kw: 'outline border'
    },
    {
        title: 'Extra bold font',
        desc: 'Increase font weight across the site',
        group: 'Accessibility',
        href: A + '#bold-text',
        icon: 'format_bold',
        kw: 'weight thick bold extra bold'
    },
    {
        title: 'Reduce motion',
        desc: 'Turn off animations and transitions',
        group: 'Accessibility',
        href: A + '#reduce-motion',
        icon: 'motion_photos_off',
        kw: 'animation'
    },
    {
        title: 'Reduce transparency',
        desc: 'Use solid instead of see-through surfaces',
        group: 'Accessibility',
        href: A + '#reduce-transparency',
        icon: 'blur_off',
        kw: 'blur glass'
    },
    {
        title: 'Device Information',
        desc: 'Device ID, model, browser and hardware',
        group: 'Settings',
        href: D,
        icon: 'smartphone',
        kw: 'phone computer hardware gpu cpu device ID'
    },
    {
        title: 'Device ID',
        desc: "Anonymous ID",
        group: 'Device Information',
        href: D + '#device-id',
        icon: 'fingerprint',
        kw: 'identifier anonymous'
    },
    {
        title: 'Special access',
        desc: 'Click to enter',
        group: 'Settings',
        href: '/admin/',
        icon: 'admin_panel_settings',
        kw: 'admin management special mode'
    }
];
