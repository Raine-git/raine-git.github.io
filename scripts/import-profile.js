const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { supabase } = require('../config.json');

async function importProfile() {
    const response = await fetch(supabase.url + '/rest/v1/rpc/website_profile', {
        method: 'POST', headers: { apikey: supabase.publishableKey, 'Content-Type': 'application/json' }, body: '{}'
    });
    if (!response.ok) throw Error('Supabase returned HTTP ' + response.status);
    const site = await response.json();
    if (!site?.about || !site.home) throw Error('The response is missing profile fields.');
    const directory = path.join(__dirname, '..', 'content');
    const inline = /^data:image\/(png|jpeg|gif|webp|avif);base64,([a-z0-9+/=\s]+)$/i.exec(site.about.profileImage || '');
    if (inline) {
        const bytes = Buffer.from(inline[2], 'base64');
        const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 16);
        const filename = 'profile-' + hash + '.' + inline[1].toLowerCase();
        await fs.mkdir(path.join(directory, 'uploads'), { recursive: true });
        await fs.writeFile(path.join(directory, 'uploads', filename), bytes);
        site.about.profileImage = '/uploads/' + filename;
    }
    await fs.writeFile(path.join(directory, 'site.json'), JSON.stringify(site, null, 2) + '\n');
    console.log('Imported the public profile into content/site.json. Review git status before committing.');
}
importProfile().catch(error => { console.error(error.message); process.exitCode = 1; });
