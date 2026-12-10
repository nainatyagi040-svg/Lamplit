# Lamplit

**Read. Connect. Grow.**

Lamplit is a student-focused web application combining a **Digital Library**, **Virtual Reading Rooms** ("Silent Together"), and a **Social Reading Community**.

---

## Tech Stack

- **Frontend (`apps/web`):** React 19, Vite, TypeScript, Tailwind CSS, stock shadcn/ui primitives, React Router, TanStack Query, React Hook Form + Zod
- **Backend (`apps/api`):** Node.js, Express, TypeScript (strictly for privileged admin actions, public-domain book import, and upload validation)
- **Database / Auth / Realtime (`supabase`):** Supabase PostgreSQL with Row Level Security (RLS), Auth, Realtime Presence & Broadcast, and Storage — plus a zero-setup **Mock Adapter** (`localStorage` + `BroadcastChannel`) so the entire app works locally with zero external services.

---

## Quick Start (Zero-Setup Local Mode)

1. Install dependencies from the workspace root:
   ```bash
   npm install
   ```
2. Start both the frontend (`http://localhost:5173`) and Express API (`http://localhost:4000`):
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.
   - **Demo Reader Account:** `alice@lamplit.edu` / `Password123!`
   - **Demo Second Reader (for testing two tabs):** `bob@lamplit.edu` / `Password123!`
   - **Demo Admin Account:** `admin@lamplit.edu` / `Admin123!`
   - *(Or register a brand-new student account directly.)*

### Testing Two Simultaneous Sessions Locally
Because Mock Mode stores the active session in `sessionStorage` per browser tab while sharing the mock database in `localStorage` and syncing live events over `BroadcastChannel`:
1. Open Tab 1 at `http://localhost:5173` and sign in as `alice@lamplit.edu`.
2. Open Tab 2 at `http://localhost:5173` and sign in as `bob@lamplit.edu`.
3. Join the same Reading Room in both tabs to verify live presence, privacy modes, shared countdown timer synchronization, and Silent/Discussion mode switching.

---

## Connecting Real Supabase

1. Create a Supabase project at <https://supabase.com>.
2. Apply the SQL schema and seed files in order via the Supabase SQL Editor (or `supabase db push` if using Supabase CLI):
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/seed.sql`
3. Copy `.env.example` to `apps/web/.env` and `apps/api/.env` and fill in your project credentials:
   ```env
   # apps/web/.env
   VITE_DATA_MODE=supabase
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   VITE_API_URL=http://localhost:4000

   # apps/api/.env
   PORT=4000
   API_DATA_MODE=supabase
   CORS_ORIGIN=http://localhost:5173
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
   ```
4. Restart `npm run dev`.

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
