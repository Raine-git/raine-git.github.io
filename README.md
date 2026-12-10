# Raine’s website

Run `npm start` from this folder and open `http://localhost:3000` to preview the site and local editor. Run `npm run build` to generate the static site in `dist/`. GitHub Actions builds the hosted version when changes reach `main`.

| Location | Purpose |
| --- | --- |
| `views/` | HTML templates and shared page sections |
| `public/` | Browser JavaScript, styles and static assets |
| `lib/` | Shared rendering, content and server helpers |
| `content/` | Site profile, local preview content and uploads |
| `supabase/` | Database migrations and the hosted editor function |
| `scripts/` | Asset preparation, profile import and content migration tools |
| `.github/workflows/` | Website deployment |

The hosted editor saves articles, albums and their images in the private `Raine-git/raine-website-content` repository. Its publication workflow sends published items to Supabase Storage. The website profile lives in `content/site.json`.

[Content repository setup and migration](docs/content-repository.md)
