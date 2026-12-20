# Lamplit

**Read. Connect. Grow.**
Lamplit is a student-focused web application combining a **Digital Library**, **Virtual Reading Rooms** ("Silent Together"), and a **Social Reading Community**.

## Live Demo

**https://lamplitnaina108.z7.web.core.windows.net/**
![Lamplit home page](docs/screenshot.png)

Hosted as a static site on Azure Storage, with Supabase providing the database, auth and realtime features. You can create an account straight from the sign-up page. Email confirmation is turned off for this demo.

---

## Tech Stack

- **Frontend (`apps/web`):** React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui primitives, React Router, TanStack Query, React Hook Form + Zod
- **Backend (`apps/api`):** Node.js, Express, Helmet, TypeScript (privileged admin actions, public-domain book import, and upload validation)
- **Database / Auth / Realtime (`supabase`):** Supabase PostgreSQL with Row Level Security (RLS), Auth, Realtime Presence & Postgres Changes, and Storage — plus a local-dev-only **Mock Adapter** (`localStorage` + `BroadcastChannel`)

---

## Quick Start (Local Dev Only)

1. Install dependencies from the workspace root:
   ```bash
   npm install
   ```
2. Start both the frontend (`http://localhost:5173`) and Express API (`http://localhost:4000`):
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser. Without Supabase env vars in local `dev` mode (`import.meta.env.DEV`), the app uses the local mock adapter.

> **Local Dev Only — Demo Accounts & Multi-Tab Testing:**
> These seeded demo accounts exist **only** in local development mock mode (never in production builds):
>
> - Reader 1: `alice@lamplit.edu` / `Password123!`
> - Reader 2: `bob@lamplit.edu` / `Password123!`
> - Admin: `admin@lamplit.edu` / `Admin123!`
>
> Because Mock Mode stores sessions per tab in `sessionStorage` and syncs live room state over `BroadcastChannel`, open two tabs (`alice@lamplit.edu` and `bob@lamplit.edu`) and join the same room to test presence, privacy modes, shared timers, and Silent vs. Discussion mode locally.

---

## Connecting Supabase for Local Development

1. Create a Supabase project at <https://supabase.com>.
2. Apply the SQL migrations and seed data **in exact order** via the Supabase SQL Editor (or `supabase db push`):
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_community_and_productivity.sql`
   3. `supabase/migrations/0003_external_books.sql`
   4. `supabase/migrations/0004_realtime_and_signup.sql`
   5. `supabase/migrations/0005_delete_placeholder_editions.sql`
   6. `supabase/migrations/0006_catalogue_readability.sql`
   7. `supabase/seed.sql` (local categories only)
3. Configure **Supabase Authentication → URL Configuration**:
   - **Site URL:** `https://lamplitnaina108.z7.web.core.windows.net` or `http://localhost:5173` for local dev.
   - **Redirect URLs:** Add both `http://localhost:5173/**` and `https://lamplitnaina108.z7.web.core.windows.net/**`.
   - **Email Confirmation:** When Supabase email confirmation is enabled, `signUp` creates the user with `institution` synced into `profiles` via `handle_new_user()` and prompts the user to check their inbox before signing in.
4. Promote your first administrator in the Supabase SQL Editor (protected by `trg_protect_profile_fields`):
   ```sql
   alter table public.profiles disable trigger trg_protect_profile_fields;
   update public.profiles set role = 'admin' where email = 'you@example.com';
   alter table public.profiles enable trigger trg_protect_profile_fields;
   ```
5. Copy `.env.example` into `apps/web/.env` and `apps/api/.env` with your project credentials and restart `npm run dev`.

---

## Deploying

The live demo runs as follows:

- **Frontend (`apps/web`)**: built with `npm run build --workspace=apps/web` and served as a static website from an Azure Storage account (`$web` container).
- **Database / Auth / Realtime**: Supabase (hosted).
- **API (`apps/api`)**: not deployed in the demo. The privileged admin actions and the book import CLI run locally.

To deploy your own copy:

1. Create a Supabase project and run the SQL migrations in order (see above).
2. Create `apps/web/.env` with `VITE_DATA_MODE`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Run `npm run build --workspace=apps/web`.
4. In Azure, create a Storage account, enable **Static website** (index and error document: `index.html`), and upload the contents of `apps/web/dist` to the `$web` container.
5. Add your site URL to Supabase **Authentication → URL Configuration** (Site URL and Redirect URLs).

For the other hosting options (Render, Vercel), see the deployment runbook.

---

## Scripts

- `npm run dev` — Run `apps/web` and `apps/api` concurrently
- `npm run typecheck` — TypeScript check across workspaces
- `npm run lint` — ESLint across workspaces
- `npm run build` — Production build for `apps/api` and `apps/web`
- `npm run test` — Run all Vitest suites (`apps/api` + `apps/web`)
- `npm run import:books` — Run the public-domain book import CLI script
- `npm run verify:catalogue` — Report readability and require at least 12 readable catalogue books

---

## Documentation

See `/docs` for full planning, architecture, schema, API contracts, UI token notes, and decision logs.
