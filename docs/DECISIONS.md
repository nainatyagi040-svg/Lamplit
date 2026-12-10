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
