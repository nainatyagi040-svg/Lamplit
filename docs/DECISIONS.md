# Lamplit — Architecture & Product Decisions Log

This file records autonomous decisions made for ambiguous requirements and justifies every Express endpoint.

---

## 1. General & Environment Decisions

| Date | Decision | One-Line Reason |
| :--- | :--- | :--- |
| 2026-12-10 | Use **npm workspaces** (`apps/web`, `apps/api`) instead of pnpm/yarn | Node 24 + npm 11.6 are preinstalled in the workspace with zero extra package-manager setup. |
| 2026-12-10 | Store mock DB in `localStorage` + `BroadcastChannel`, and mock auth session in `sessionStorage` | Allows testing two simultaneous user sessions in two browser tabs on one machine with zero Docker/Supabase setup. |
| 2026-12-10 | Treat **Room Host** as contextual (`reading_rooms.host_id`) rather than a global `profiles.role` | Any reader can create and host their own room without elevating global platform privileges; global roles are `reader` and `admin`. |
| 2026-12-10 | Represent **Student Resources** as `books.is_student_resource = true` inside `books` | Reuses the full reader, bookmark, notes, and search infrastructure for open-license study materials without duplicating tables. |
| 2026-12-10 | Store room discussion messages inside `discussions` (nullable `room_id` / `club_id`) | Satisfies the required `discussions` entity for both Phase 3 room chat and Phase 4 book club/chapter discussions cleanly. |
| 2026-12-10 | Compute synchronized timer client-side from `timer_started_at` + `timer_remaining_sec` | Prevents per-second database writes while keeping all connected participants synced within ~100ms. |
| 2026-12-10 | Bundle pre-trimmed, genuine public-domain chapter text in `seedData.ts` & `seed.sql` | Ensures the reader works offline/in-sandbox with real literary content (Pride and Prejudice, Frankenstein, Meditations, The Art of War, Alice in Wonderland) and zero copyright issues. |
| 2026-12-10 | Use `lucide-react` icons + stock shadcn/ui style primitives (`class-variance-authority`, `clsx`, `tailwind-merge`, `@radix-ui/*`) | Provides accessible, standard shadcn/ui components without custom illustrations or decorative animations. |
| 2026-12-10 | Implement Pour-Coffee scroll effect as a subtle, low-opacity (`8%–11%`) bottom-rising SVG layer behind page content | Preserves full-width spacious layout and >6:1 text contrast at every scroll level without blocking content on mobile or desktop. |
| 2026-12-10 | Build the Book Flip Reader with a custom CSS 3D perspective two-page spread instead of `react-pageflip` | Avoids React 19 peer-dependency/canvas issues, keeps bundle size tiny for Lighthouse, and gives deterministic resize pagination and keyboard/reduced-motion support. |
| 2026-12-10 | Darken `--caramel` from `#B9824F` (`3.04:1`) to `#A06E3F` (`4.04:1`) and keep section/card surfaces opaque `--cream`/`--latte` over the 3-wave coffee fill | Enforces WCAG AA contrast for every text/surface pair while letting the 35%/50%/70% coffee waves with cream "crema" foam rise cleanly in the page gutter. |

---

## 2. Express Endpoint Justifications (`apps/api`)

Per the architecture rule, Express is used **only** for logic requiring server secrets (`SUPABASE_SERVICE_ROLE_KEY`), external server-side HTTP fetching, or privileged enforcement:

| Endpoint | Justification |
| :--- | :--- |
| `GET /api/v1/health` | Standard liveness probe required by Render (`render.yaml`) and local health checks. |
| `POST /api/v1/admin/books/import` | Performs server-side public-domain book fetching/validation (e.g., from Gutendex/Gutenberg) and writes to `books` using privileged admin/service-role credentials. |
| `GET /api/v1/admin/reports` | Reads moderation reports across all users and rooms using `service_role` / admin verification, bypassing user-only RLS visibility. |
| `PATCH /api/v1/admin/reports/:reportId` | Executes privileged moderation outcomes (resolving reports, archiving violating rooms, or suspending users) that standard RLS must not grant to normal users. |
| `PATCH /api/v1/admin/users/:userId/status` | Updates `profiles.is_suspended` (and optionally disables auth access) using admin/service-role authority so users cannot tamper with suspension flags. |
| `POST /api/v1/uploads/validate` | Server-side MIME type & byte-size validation gate before issuing signed/approved storage upload paths, preventing client-side validation bypass. |
