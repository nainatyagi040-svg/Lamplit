# Lamplit — System Architecture

---

## 1. High-Level Architecture

Lamplit is structured as a TypeScript monorepo with three main top-level code areas:

```
apps/web   (React + Vite + TypeScript + Tailwind + shadcn/ui)
   │
   ├──► Data Access Layer (IDataClient interface)
   │       ├── SupabaseAdapter (PostgreSQL, Auth, Realtime, Storage via RLS)
   │       └── MockAdapter (In-memory + localStorage + BroadcastChannel for zero-setup local dev)
   │
   └──► apps/api (Node.js + Express + TypeScript — ONLY privileged/secret operations)
           ├── Admin moderation & user management actions
           ├── Public-domain book import pipeline
           └── Health & rate-limited privileged endpoints
```

---

## 2. Supabase vs. Express Boundary

Everything that can be safely governed by **Supabase Auth + PostgreSQL Row Level Security (RLS)** goes directly from `apps/web` to Supabase (or `MockAdapter` in local mode). Express is strictly reserved for operations requiring `SUPABASE_SERVICE_ROLE_KEY`, external server-side HTTP fetching, or privileged enforcement.

| Concern | Handled By | Justification |
| :--- | :--- | :--- |
| Sign up, Sign in, Sign out, Session refresh | **Supabase Auth** (or MockAuth) | Native JWT auth; no custom auth secrets needed in Express |
| Profiles, Bookshelf, Bookmarks, Notes, Progress, Goals | **Supabase PostgREST + RLS** | Owner-scoped RLS policies (`auth.uid() = user_id`) protect private data |
| Public/Private Room CRUD, Joining by Code | **Supabase PostgREST + RPC + RLS** | RLS & security-definer RPC validate room codes and enforce capacity atomically |
| Live Presence & Shared Room Timer | **Supabase Realtime** (or BroadcastChannel) | Low-latency WebSocket channels without stateful Express WebSockets |
| Book cover / resource file uploads | **Supabase Storage + RLS** | Signed/policy-protected buckets with client & policy validation |
| Admin actions (ban/suspend user, delete/hide reported room, review queue) | **Express API** (`/api/admin/*`) | Requires `service_role` privileges & audit logging beyond user RLS |
| Public-domain book import (Project Gutenberg / Gutendex fetch & seed) | **Express API** (`/api/import/*`) | Requires server-side external fetch, sanitization, and admin write privileges |
| Future OpenAI / AI endpoints (out of scope now) | **Express API** (reserved) | Protects `OPENAI_API_KEY` secret on server |

*(All Express endpoints are additionally documented and justified in `docs/DECISIONS.md` and `docs/04-API.md`.)*

---

## 3. Authentication & Authorization Flow

1. **Client Sign-In / Sign-Up:**
   - `apps/web` submits email/password to Supabase Auth (`supabase.auth.signInWithPassword` / `signUp`) or `MockAdapter`.
   - On signup, a database trigger (`handle_new_user`) creates a corresponding row in `public.profiles` with default role `reader`.
2. **Client-to-Supabase Authorization:**
   - Every Supabase query carries the user's JWT.
   - PostgreSQL RLS policies inspect `auth.uid()` and `profiles.role` to allow or deny reads/writes.
3. **Client-to-Express Authorization:**
   - When calling `apps/api`, `apps/web` attaches `Authorization: Bearer <access_token>`.
   - Express middleware (`requireAuth`, `requireAdmin`) verifies the JWT via Supabase Admin (`supabase.auth.getUser(token)`) or mock token verifier in local mode, loads the user's role, and rejects unauthorized callers with `401` or `403`.
4. **Per-Tab Local Mock Auth:**
   - In local mock mode, auth sessions are stored in `sessionStorage` per browser tab while the mock database resides in `localStorage`. This allows opening two tabs simultaneously as two different students to test live presence and shared timers on one machine.

---

## 4. Realtime Design: Presence & Shared Timer

### 4.1 Participant Presence ("Silent Together")
- **Channel:** `room:<room_id>`
- **Supabase Mode:** Uses Supabase Realtime **Presence** (`channel.track({ userId, displayName, privacyMode, status, currentBookTitle, joinedAt })`).
- **Mock Mode:** Uses `BroadcastChannel('lamplit-realtime')` + `localStorage` heartbeats (`presence:<room_id>`). Heartbeats expire stale peers after 15 seconds or immediately on `beforeunload` / `leaveRoom`.
- **Privacy Enforcement:**
  - `show_name`: broadcasts display name & avatar initials.
  - `anonymous`: broadcasts `"Anonymous Reader"` with no identity fields.
  - `hidden`: tracks count internally for room capacity/metrics without showing user identity in the visible participant list.

### 4.2 Shared Reading Timer
To ensure all participants see the exact same countdown without server tick spam:
- **Authoritative Timer State** (stored on `reading_rooms` / broadcast on `room:<room_id>`):
  - `timer_status`: `'idle' | 'running' | 'paused' | 'completed'`
  - `timer_duration_sec`: integer (e.g., `1500` for 25 min)
  - `timer_remaining_sec`: integer (remaining seconds at last state change)
  - `timer_started_at`: ISO UTC timestamp (when `timer_status === 'running'`, `null` otherwise)
- **Client Calculation:**
  - While `timer_status === 'running'`, every client computes:
    `remaining = max(0, timer_remaining_sec - floor((now - timer_started_at) / 1000))`
  - Every client ticks locally at 1s intervals against the shared `timer_started_at` anchor, eliminating drift and avoiding per-second network writes.
- **Host Mutations:**
  - Only the current `host_id` can start, pause, reset, or change timer duration.
  - Mutation updates DB (`reading_rooms`) and broadcasts a `timer_sync` event on `room:<room_id>` so all connected clients snap immediately.

### 4.3 Room Mode & Discussion Messages
- Rooms have `mode`: `'silent' | 'discussion'`.
- In `'silent'` mode, UI disables chat submission and RLS/data-layer rejects new room messages (`403`).
- In `'discussion'` mode, messages are inserted into `room_messages` (or `discussions`) and pushed via Realtime `postgres_changes` / `BroadcastChannel`.

---

## 5. Data Access Abstraction (`IDataClient`)

`apps/web/src/lib/data/` defines a typed `IDataClient` interface covering:
- `auth`: signIn, signUp, signOut, getSession, onAuthStateChange
- `profiles`: getProfile, updateProfile
- `books`: listBooks, getBook, listCategories, listStudentResources, importBook
- `library`: getBookshelf, upsertBookshelf, listBookmarks, addBookmark, deleteBookmark, listNotes, upsertNote, deleteNote, listReviews, upsertReview
- `rooms`: listRooms, getRoom, createRoom, joinRoom, joinByCode, leaveRoom, updateRoomSettings, kickMember, transferHost, startTimer, pauseTimer, resetTimer, subscribeRoom, listRoomMessages, sendRoomMessage, logSession, listSessions
- `moderation`: createReport, listReports, resolveReport

Selecting `SupabaseAdapter` vs `MockAdapter` is automatic based on environment variables (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, or explicit `VITE_DATA_MODE=mock`).
