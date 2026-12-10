# Lamplit — Phase-Wise Implementation Checklist

---

## Phase 1: Foundation
- [ ] Monorepo initialized (`/apps/web`, `/apps/api`, `/supabase`, `/docs`, git repo).
- [ ] `apps/web` configured with Vite + React + TypeScript + Tailwind + stock shadcn/ui + CSS variable tokens in `src/index.css`.
- [ ] `apps/api` configured with Express + TypeScript + Zod + rate limiting + CORS + error handler.
- [ ] `/supabase/migrations/0001_initial_schema.sql` covers all tables, constraints, indexes, triggers, RPCs, and RLS policies.
- [ ] `/supabase/seed.sql` seeds categories and real public-domain books.
- [ ] `IDataClient` with `MockAdapter` (zero-setup seeded data + per-tab auth) and `SupabaseAdapter`.
- [ ] Auth flow (Register, Login, Sign Out, Protected Routes), Profile & Settings page, AppShell (left sidebar + mobile drawer), Dashboard.
- [ ] Deployment configs (`vercel.json`, `render.yaml`, `.env.example`, `README.md`).
- **Acceptance Criteria:**
  1. Registering a new account and logging in works and persists across refresh.
  2. Unauthenticated users are redirected to `/login`.
  3. Profile updates (display name, institution, bio, presence privacy) save and reflect in Dashboard/Navbar.
  4. `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` all pass.
  5. Live app renders cleanly on desktop and mobile widths.

---

## Phase 2: Digital Library
- [ ] Explore Library page with search (title, author, keywords), category filter, and Student Resources section.
- [ ] Seeded public-domain books (Pride and Prejudice, Frankenstein, Meditations, The Art of War, Alice in Wonderland, plus open-license student study guide).
- [ ] Book Details page: synopsis, cover or title-placeholder block, bookshelf status (`Want to Read`, `Currently Reading`, `Completed`), ratings & reviews.
- [ ] Digital Reader: chapter navigation, reading progress persistence, customization (font size, line spacing, light/sepia/night).
- [ ] Bookmarks (add, jump to, delete) and Private Notes & Highlights (create, edit, delete).
- [ ] `My Books` page filtering by bookshelf status.
- [ ] Public-domain book import script (`apps/api`) + Express import endpoint.
- **Acceptance Criteria:**
  1. Searching and filtering narrows the catalogue accurately.
  2. Opening a book in the reader displays chapters, remembers customization, updates progress %, and saves bookmarks/notes privately per user.
  3. Submitting a rating/review updates the book's review list and average rating.
  4. `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` all pass.

---

## Phase 3: Virtual Reading Rooms & Moderation
- [ ] Reading Rooms directory (public rooms) + Create Room form (public/private, theme, mode, capacity, optional book).
- [ ] Join room directly, by 6-char room code, or via `/rooms/join/:code` invite link.
- [ ] 5 swappable CSS variable themes (`Cozy Library`, `Rainy Day Reading`, `Midnight Library`, `Vintage Library`, `Modern Study Room`).
- [ ] Real-time participant presence with privacy options (`show_name`, `anonymous`, `hidden`).
- [ ] Shared synchronized reading timer (host start/pause/reset/duration).
- [ ] Silent Mode (disables discussion input) vs. Discussion Mode (real-time messages).
- [ ] Server/adapter-enforced capacity check (`max_capacity`) and locked-room check (`is_locked`).
- [ ] Host controls: lock/unlock room, remove participant, transfer host.
- [ ] Session history logged on timer completion or manual log, displayed on `My Progress`.
- [ ] Reporting modal (report room/user/message/review) + Admin Moderation Queue (`/admin`) + Express admin routes.
- **Acceptance Criteria:**
  1. Two simultaneous sessions (e.g., two tabs or test adapter instances) join the same room, see each other in the presence list (honoring privacy mode), and see the same synchronized timer countdown.
  2. Exceeding `max_capacity` or joining a locked room is rejected.
  3. Switching to Silent Mode blocks message sending; Discussion Mode delivers messages to both sessions.
  4. Host can kick a participant or transfer host role; admin can resolve/dismiss reports via `/admin`.
  5. `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` all pass.

---

## Phase 4 & 5: Optional Enhancements (Only after Phases 1–3 are committed & verified)
- [ ] Phase 4: Book clubs, chapter discussions, quotes/reading updates, follow, reactions, reading partners, group challenges.
- [ ] Phase 5: Daily goals, Pomodoro presets, streak calendar, weekly/monthly stats, planner, semester reading lists, badges/milestones.
