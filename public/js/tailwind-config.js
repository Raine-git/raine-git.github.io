// Tailwind reads the Material colour roles from CSS variables so its utilities follow the active theme.
const role = n => `var(--md-sys-color-${n})`;
tailwind.config = {
    darkMode: 'class',
    theme: { extend: {
            fontFamily: { sans: ['"Google Sans Flex"', 'sans-serif'], mono: ['"JetBrains Mono"', 'monospace'] },
            colors: { md: Object.fromEntries([
                    'primary', 'on-primary', 'primary-container', 'on-primary-container',
                    'secondary', 'on-secondary', 'secondary-container', 'on-secondary-container',
                    'tertiary', 'on-tertiary', 'tertiary-container', 'on-tertiary-container',
                    'error', 'on-error', 'error-container', 'on-error-container',
                    'surface', 'on-surface', 'surface-variant', 'on-surface-variant', 'surface-dim', 'surface-bright',
                    'surface-container-lowest', 'surface-container-low', 'surface-container', 'surface-container-high', 'surface-container-highest',
                    'outline', 'outline-variant', 'inverse-surface', 'inverse-on-surface', 'inverse-primary'
                ].map(n => [n, role(n)])) }
        } }
};
