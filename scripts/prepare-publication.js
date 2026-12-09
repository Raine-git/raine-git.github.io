const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { supabase } = require('../config.json');

async function preparePublication() {
    const response = await fetch(supabase.url + '/rest/v1/rpc/website_publication', {
        method: 'POST',
        headers: { apikey: supabase.publishableKey, 'Content-Type': 'application/json' },
        body: '{}'
    });
    if (!response.ok) throw Error('Could not load published content from Supabase: HTTP ' + response.status);
    const snapshot = await response.json();
    if (!snapshot['content/site.json']) throw Error('Published site profile is missing.');
    JSON.parse(snapshot['content/site.json']);
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'raine-publication-'));
    const digest = crypto.createHash('sha256').update(process.env.GITHUB_SHA);
    for (const name of Object.keys(snapshot).sort()) {
        if (name !== 'content/site.json' && !/^content\/(blogs\/[a-z0-9-]+\.md|albums\/[a-z0-9-]+\.json)$/.test(name)) {
            throw Error('Unexpected publication path.');
        }
        const file = path.join(directory, name.slice('content/'.length));
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, snapshot[name]);
        digest.update(JSON.stringify([name, snapshot[name]]));
    }
    const revision = digest.digest('hex');
    let changed = true;
    if (process.env.GITHUB_EVENT_NAME === 'schedule') {
        const [owner, repo] = process.env.GITHUB_REPOSITORY.split('/');
        const deployed = await fetch('https://' + owner + '.github.io/' + repo + '/publication.txt', { cache: 'no-store' });
        changed = !deployed.ok || (await deployed.text()).trim() !== revision;
    }
    fs.appendFileSync(process.env.GITHUB_ENV, 'RAINE_PUBLIC_CONTENT=' + directory + '\n');
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'changed=' + changed + '\nrevision=' + revision + '\n');
}
preparePublication().catch(error => { console.error(error.message); process.exitCode = 1; });
