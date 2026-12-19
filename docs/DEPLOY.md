# Deploy Lamplit

1. Apply the Supabase migrations in order. Run each migration once per project and start at the first pending migration on an existing project. Skip `supabase/seed.sql` in production.

   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_community_and_productivity.sql`
   3. `supabase/migrations/0003_external_books.sql`
   4. `supabase/migrations/0004_realtime_and_signup.sql`
   5. `supabase/migrations/0005_delete_placeholder_editions.sql`
   6. `supabase/migrations/0006_catalogue_readability.sql`

2. Open **Supabase Authentication → URL Configuration**. Set **Site URL** to the production Vercel frontend origin. Add the frontend URLs that may receive Auth redirects under **Redirect URLs**.

3. Run `npm run import:books -- --all` from the repository root. Supply these variables in the root `.env` file and keep it out of Git.

   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`

4. Deploy the API on Render using `render.yaml`. Set the production frontend origin in the API CORS configuration before deploying.

   - `NODE_VERSION`
   - `NODE_ENV`
   - `PORT`
   - `API_DATA_MODE`
   - `CORS_ORIGIN`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`

5. Deploy the frontend on Vercel using `vercel.json` from the repository root. Point the frontend at the deployed Render API and use Supabase mode.

   - `VITE_DATA_MODE`
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_URL`
   - `VITE_GOOGLE_BOOKS_API_KEY` (optional)

6. Run the production smoke test.

   - Check that the Render endpoint `/api/v1/health` returns HTTP 200.
   - Run `npm run verify:catalogue` from the repository root and confirm at least 12 books are readable. Review any non-readable rows it prints.
   - Open the Vercel site, sign up or sign in, and confirm the Auth flow returns to the site. From Explore Library, open an imported book, add it to My Books, open the reader, and confirm progress persists after reload.

## Known audit item

`npm audit --omit=dev` reports the Zod collection-validation advisory as high severity. Its exposure in Lamplit is considered low because the API caps JSON bodies at 1 MB and the affected array schema is on the authenticated, rate-limited admin import route. The available fix requires a breaking major upgrade, which is deferred. [GitHub advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)
