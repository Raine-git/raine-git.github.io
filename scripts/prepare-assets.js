const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'public/vendor');
const fontSource = 'https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl';
const symbolsSource = 'https://raw.githubusercontent.com/google/material-design-icons/10ecc14790612ca8fd164e3f4ffe9c16fc50d5b7';
const fonts = [
    ['googlesansflex', 'GoogleSansFlex[ROND,opsz,slnt,wdth,wght].ttf', 'google-sans-flex.ttf'],
    ['figtree', 'Figtree[wght].ttf', 'figtree.ttf'],
    ['jetbrainsmono', 'JetBrainsMono[wght].ttf', 'jetbrains-mono.ttf'],
    ['roboto', 'Roboto[wdth,wght].ttf', 'roboto.ttf']
];

async function prepare() {
    await fs.mkdir(target, { recursive: true });

    async function save(url, file) {
        const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
        if (!response.ok) throw Error(response.status + ' fetching ' + url);
        await fs.writeFile(path.join(target, file), Buffer.from(await response.arrayBuffer()));
        return '/vendor/' + file;
    }
    for (const [directory, source, file] of fonts) {
        await save(fontSource + '/' + directory + '/' + encodeURIComponent(source), file);
        await save(fontSource + '/' + directory + '/OFL.txt', directory + '-license.txt');
    }
    await save(symbolsSource + '/variablefont/MaterialSymbolsRounded%5BFILL,GRAD,opsz,wght%5D.woff2', 'material-symbols-rounded.woff2');
    await save(symbolsSource + '/LICENSE', 'material-symbols-license.txt');
    if (process.argv.includes('--fonts-only')) return;
    for (const [url, name] of [
        ['https://cdn.tailwindcss.com', 'tailwind.js'],
        ['https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js', 'html2canvas.js'],
        ['https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js', 'qrcode.js']
    ]) await save(url, name);
    const brands = ['spotify','lastdotfm','facebook','x','twitch','youtube','github','pinterest','tiktok','reddit','snapchat','whatsapp','telegram','threads','bluesky','mastodon','tumblr','discord'];
    for (const brand of brands) {
        const url = 'https://cdn.simpleicons.org/' + brand;
        await save(url, brand + '.svg');
    }

}
prepare().catch(error => { console.error(error.message); process.exitCode = 1; });
