/* Run from the website checkout with the private repository path as the argument. */
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { supabase } = require('../../config.json');
async function run() {
    const destination = process.argv[2];
    const token = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const ownerLogin = Boolean(process.env.RAINE_EDITOR_EMAIL);
    if (!destination || (!token && !ownerLogin)) throw Error('Supply the private checkout path and sign in with your website editor account.');
    const target = path.resolve(destination);
    const source = path.resolve(__dirname, '../..');
    if (target === source || target.startsWith(source + path.sep)) throw Error('Choose a separate checkout.');
    const entries = await fs.readdir(target);
    if (entries.some(name => !['.git','README.md'].includes(name))) throw Error('Choose an empty private checkout.');
    let headers = { apikey: token };
    if (ownerLogin) {
        const login = await fetch(supabase.url + '/auth/v1/token?grant_type=password', {
            method: 'POST', headers: { apikey: supabase.publishableKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: process.env.RAINE_EDITOR_EMAIL.trim(), password: process.env.RAINE_EDITOR_PASSWORD })
        });
        delete process.env.RAINE_EDITOR_PASSWORD;
        if (!login.ok) throw Error('Website editor sign-in failed (' + login.status + '). Check the admin email and password.');
        const session = await login.json();
        if (session.user?.id !== supabase.ownerId || !session.access_token) throw Error('Sign in with the website owner account.');
        headers = { apikey: supabase.publishableKey, Authorization: 'Bearer ' + session.access_token };
    } else if (!token.startsWith('sb_secret_')) {
        headers.Authorization = 'Bearer ' + token;
    }
    const rows = [];
    for (;;) {
        const query = new URLSearchParams({ select:'path,content', or:'(path.like.content/blogs/*,path.like.content/albums/*)', order:'path.asc', limit:'50' });
        if (rows.length) query.set('path','gt.' + rows.at(-1).path);
        const response = await fetch(supabase.url + '/rest/v1/editor_files?' + query, { headers });
        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw Error('Export failed (' + response.status + '): ' + (error.message || 'Supabase denied the request.'));
        }
        const batch = await response.json();
        if (!batch.length) break;
        rows.push(...batch);
    }
    const staging = await fs.mkdtemp(path.join(target,'.import-'));
    try {
        for (const name of ['albums','blogs','uploads']) {
            const dir = path.join(staging,'content',name);
            await fs.mkdir(dir,{recursive:true});
            await fs.writeFile(path.join(dir,'.gitkeep'),'');
        }
        for (const row of rows) {
            if (!/^content\/(?:albums\/[a-z0-9-]+\.json|blogs\/[a-z0-9-]+\.md)$/.test(row.path)) throw Error('Unexpected content path: ' + row.path);
            let raw = row.content;
            for (const [,name] of raw.matchAll(/(?<![\w/:.-])\/uploads\/([\w-]+\.(?:jpe?g|gif|png|webp|avif))\b/gi)) {
                await fs.copyFile(path.join(source,'content/uploads',name),path.join(staging,'content/uploads',name));
            }
            for (const [uri,type,encoded] of row.content.matchAll(/data:image\/(jpeg|png|webp|gif|avif);base64,([a-z0-9+/=]+)/gi)) {
                const bytes = Buffer.from(encoded,'base64');
                const name = crypto.createHash('sha256').update(bytes).digest('hex') + '.' + type;
                await fs.writeFile(path.join(staging,'content/uploads',name),bytes);
                raw = raw.replace(uri,'/uploads/' + name);
            }
            await fs.writeFile(path.join(staging,row.path),raw);
        }
        await fs.cp(path.join(__dirname,'template'),staging,{recursive:true});
        for (const name of await fs.readdir(staging)) await fs.rename(path.join(staging,name),path.join(target,name));
        console.log('Exported ' + rows.length + ' hosted articles and albums. Check the private checkout before pushing.');
    } finally { await fs.rm(staging,{recursive:true,force:true}); }
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
