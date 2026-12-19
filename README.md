# Lamplit

**Read. Connect. Grow.**

Lamplit is a student-focused web application combining a **Digital Library**, **Virtual Reading Rooms** ("Silent Together"), and a **Social Reading Community**.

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
> - Reader 1: `alice@lamplit.edu` / `Password123!`
> - Reader 2: `bob@lamplit.edu` / `Password123!`
> - Admin: `admin@lamplit.edu` / `Admin123!`
>
> Because Mock Mode stores sessions per tab in `sessionStorage` and syncs live room state over `BroadcastChannel`, open two tabs (`alice@lamplit.edu` and `bob@lamplit.edu`) and join the same room to test presence, privacy modes, shared timers, and Silent vs. Discussion mode locally.

---

## Connecting Real Supabase

1. Create a Supabase project at <https://supabase.com>.
2. Apply the SQL migrations and seed data **in exact order** via the Supabase SQL Editor (or `supabase db push`):
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_community_and_productivity.sql`
   3. `supabase/migrations/0003_external_books.sql`
   4. `supabase/migrations/0004_realtime_and_signup.sql`
   5. `supabase/seed.sql`
3. Configure **Supabase Authentication → URL Configuration**:
   - **Site URL:** Your production frontend URL (e.g. `https://your-app.vercel.app`) or `http://localhost:5173` for local dev.
   - **Redirect URLs:** Add both `http://localhost:5173/**` and `https://your-app.vercel.app/**`.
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

### Frontend (Vercel — `vercel.json`)
`vercel.json` builds `@lamplit/web` (`apps/web/dist`), adds security headers + immutable `/assets/*` caching, and rewrites SPA routes to `/index.html`. Production builds fail closed with `"Lamplit is not configured"` unless Supabase environment variables are set (keeping `VITE_ALLOW_MOCK` unset or `false`).

Required **Vercel** environment variables:
- `VITE_DATA_MODE=supabase`
- `VITE_SUPABASE_URL` — your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — your Supabase public anon key
- `VITE_API_URL` — deployed Render API base URL (e.g. `https://lamplit-api.onrender.com`)
- `VITE_GOOGLE_BOOKS_API_KEY` *(optional)* — increases Google Books API quota for search & cover fallback

### Backend API (Render — `render.yaml`)
`render.yaml` deploys `@lamplit/api` using `npm ci` (when `package-lock.json` is present) and fails closed at startup if production credentials or safe CORS origins are missing.

Required **Render** environment variables:
- `NODE_ENV=production`
- `API_DATA_MODE=supabase`
- `SUPABASE_URL` — your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — your Supabase `service_role` secret key (server-side only)
- `CORS_ORIGIN` — exact deployed frontend origin(s), e.g. `https://your-app.vercel.app` (wildcards `*` and `localhost` are rejected in production)

---

## Scripts

- `npm run dev` — Run `apps/web` and `apps/api` concurrently
- `npm run typecheck` — TypeScript check across workspaces
- `npm run lint` — ESLint across workspaces
- `npm run build` — Production build for `apps/api` and `apps/web`
- `npm run test` — Run all Vitest suites (`apps/api` + `apps/web`)
- `npm run import:books` — Run the public-domain book import CLI script

---

## Documentation

See `/docs` for full planning, architecture, schema, API contracts, UI token notes, and decision logs.
