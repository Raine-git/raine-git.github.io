# Connect the private content repository

1. In GitHub create **Raine-git/raine-website-content**, choose **Private**, and initialize the main branch with a README. Clone it beside the website checkout. The public website repository and the private content repository must be separate folders.
2. Pause article and album edits during the export and switch. From the website checkout in PowerShell, run the following. Use the email and password for your website admin page at the credential prompt. Skip the clone command if you already cloned the repository.

   ```powershell
   git clone https://github.com/Raine-git/raine-website-content.git ../raine-website-content
   .\scripts\content-migration\export-as-owner.ps1 ../raine-website-content
   ```

   Compare the exported albums and articles (including drafts) with the hosted dashboard. The exporter uses the hosted editor as the source and copies referenced local upload files. Review any local-only material separately. If export reports a missing photo, restore that file in content/uploads and retry.
3. Run `supabase/migrations/202612090009_published_content_bucket.sql` in the project's SQL editor. Reserve this bucket for this publisher. In the **private content repository**, open **Settings → Secrets and variables → Actions**. Add a repository variable named `SUPABASE_URL` with the project URL and a repository secret named `SUPABASE_SERVICE_ROLE_KEY` with the project’s server-side service role key. Only trusted administrators should control this workflow.
4. In the private checkout, stage `content`, `publish.cjs` and `.github/workflows/publish.yml`, review the staged files, commit, and push to main. Wait for **Publish content** to succeed. Open `<SUPABASE_URL>/storage/v1/object/public/published-content/catalog.json` and verify the published items, photo links and absence of drafts.
5. Create a GitHub fine-grained token restricted to **raine-website-content** with **Contents: Read and write**. In the Supabase project's Edge Function secrets, set `CONTENT_GITHUB_TOKEN` to that token, `CONTENT_REPO` to `Raine-git/raine-website-content`, and `CONTENT_OWNER_ID` to the owner UUID from the website's config.json. From the website checkout with an authenticated Supabase CLI, deploy:

   ```powershell
   supabase functions deploy content-editor --project-ref ofmzicrapeouhzlltlmv --no-verify-jwt
   ```

   The function verifies each bearer token with Supabase Auth and checks the owner UUID before any repository access.
6. After the catalog and function are ready, set `supabase.contentRepository` to `true` in the website's config.json. Commit and push the website integration files to deploy Pages once. Confirm an existing article and album load, edit a draft, and verify a new commit appears in the private repository. Publish a test item, wait for **Publish content**, refresh the public page, then return it to draft and verify it disappears.

Future article and album edits run only the content publisher. Private repository history retains drafts and earlier versions. Images and articles already made public may have downloaded or cached copies. The migration leaves older website files and database rows intact. Switching the flag back reads the previous dataset; copy any newer edits before rolling back.
