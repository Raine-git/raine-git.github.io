//   content/blogs/<slug>.md  ·  content/albums/<slug>.json  ·  content/site.json  ·  content/uploads/
const fs = require('fs'), path = require('path');
const GC = require('../public/js/raine-website-content.js');
const ROOT = process.env.RAINE_PUBLIC_CONTENT || path.join(__dirname, '..', 'content');
const BLOGS = path.join(ROOT, 'blogs'), ALBUMS = path.join(ROOT, 'albums');
const ls = (dir, ext) => {
    try {
        return fs.readdirSync(dir).filter(f => f.endsWith(ext));
    }
    catch {
        return [];
    }
};
const site = () => {
    try {
        return JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
    }
    catch {
        return {};
    }
};
// Skip drafts so their HTML is never published to the static site.
const listBlogs = () => ls(BLOGS, '.md').map(f => GC.parseBlog(f.slice(0, -3), fs.readFileSync(path.join(BLOGS, f), 'utf8')))
    .filter(b => !b.draft && GC.SLUG_RE.test(b.slug)).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
const listAlbums = () => ls(ALBUMS, '.json').map(f => {
    try {
        return GC.normAlbum(f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(ALBUMS, f), 'utf8')));
    }
    catch {
        return null;
    }
})
    .filter(a => a && !a.draft && GC.SLUG_RE.test(a.slug)).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
module.exports = { site, listBlogs, listAlbums, ROOT };
