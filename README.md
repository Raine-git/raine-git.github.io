# raine-website

Raine’s personal website includes Blogs & Articles, photo albums, utilities, and a local content editor. Node.js 18 or later runs the build and preview server. No npm install is required.

## Development

Run `npm start` and open http://localhost:3000. The local editor at `/admin/` saves changes to the content directory. The server rebuilds when content, templates, or public assets change.

Run `npm run build` to generate the static website in `dist/`. Deploy that directory to a static host. On GitHub Actions the build detects the repository base path from `GITHUB_REPOSITORY`. Set `SITE_BASE` to override it.

## Project layout

- `build.js` and `lib/` generate pages and the search index.
- `server.js` runs the local preview and editing API.
- `views/` contains page templates and shared partials.
- `content/` contains posts, album metadata, site information, and uploads.
- `public/` contains styles, scripts, images, utility data, and bundled third-party assets. Browser scripts for the local editor and utilities live in `public/js/admin/` and `public/js/utilities/`.
- `scripts/prepare-assets.js` refreshes bundled assets with `npm run assets`. Normal builds use the existing local copies.
- `archive/project-history.tar` preserves historical snapshots and patch notes outside the build.
