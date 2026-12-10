# Lamplit — Feature Dependency Map & Build Order

## 1. Dependency Graph

```text
[Monorepo + Tooling + CSS Tokens]
         │
         ▼
[SQL Schema + RLS + IDataClient (Mock & Supabase)]
         │
         ▼
[Auth + Profiles + AppShell Navigation] ──► [Dashboard & Profile Settings]
         │
         ├──────────────────────────────────────────────┐
         ▼                                              ▼
[Digital Library: Categories + Books]          [Moderation Reports & Admin API]
         │                                              ▲
         ├──► [Book Details + Reviews]                  │
         ├──► [Integrated Reader + Customization]       │
         └──► [Bookshelf + Bookmarks + Notes/Highlights]│
                       │                                │
                       ▼                                │
         [Virtual Reading Rooms] ───────────────────────┘
           ├── Create / Join (Public, Private, Code, Invite Link)
           ├── 5 Swappable Theme CSS Presets
           ├── Live Presence + Privacy (show_name / anonymous / hidden)
           ├── Shared Synchronized Timer + Session History
           ├── Silent Mode vs Discussion Mode
           └── Capacity Enforcement + Host Controls
                       │
                       ▼
         [My Progress (Sessions + Goals)]
                       │
           ┌───────────┴───────────┐
           ▼                       ▼
   [Phase 4: Community]    [Phase 5: Productivity & Badges]
```

---

## 2. Build Order (Strict Sequential Phases)

1. **Phase 1: Foundation**
   - Root npm workspaces (`apps/web`, `apps/api`), TypeScript, Vite, Tailwind, stock shadcn/ui components, CSS tokens (`apps/web/src/index.css`).
   - Full SQL migration (`supabase/migrations/0001_initial_schema.sql`) and seed (`supabase/seed.sql`).
   - `IDataClient` interface, `MockAdapter` (zero-setup seeded data + `BroadcastChannel`), and `SupabaseAdapter`.
   - `apps/api` Express server skeleton (health, auth middleware, rate limiting, admin/import routes).
   - Auth pages (Login, Register), Profile & Settings, AppShell (left sidebar + mobile drawer), Dashboard, and Vitest test suites.

2. **Phase 2: Digital Library**
   - Catalogue page with category filter, search (title, author, keywords), and Student Resources tab/filter.
   - Book Details page with metadata, bookshelf status selector, and ratings/reviews.
   - Integrated Digital Reader with chapter navigation, font size, line height, and light/sepia/night theme customization.
   - Personal Bookshelf (`My Books`), Bookmarks, Reading Progress sync, Notes & Highlights.
   - Public-domain book import CLI script + admin endpoint (`apps/api/src/scripts/importPublicDomain.ts`).

3. **Phase 3: Virtual Reading Rooms & Moderation**
   - Room directory (public rooms), Create Room modal/form, Join by 6-char code or `/rooms/join/:code` invite link.
   - Room view with 5 CSS variable theme presets, live presence list with privacy toggles, capacity check.
   - Shared reading timer (host start/pause/reset/duration synced across clients in real time).
   - Silent Mode (chat locked) vs. Discussion Mode (real-time room messages).
   - Host controls (lock/unlock, remove participant, transfer host).
   - Session completion logging & `My Progress` page.
   - Report submission (room/user/message/review) & Admin Moderation Queue (`/admin`).

4. **Phases 4–6 (Optional — Only after Phases 1–3 pass & are committed)**
   - Phase 4: Book clubs, chapter discussions, reading updates/quotes, follow, reactions, group challenges.
   - Phase 5: Daily goals, Pomodoro presets, streak calendar, weekly/monthly stats, semester lists, badges/milestones.
