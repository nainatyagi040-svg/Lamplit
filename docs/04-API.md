# Lamplit — API & Data Contract Specification

Lamplit separates **Supabase Direct Queries / RPCs** (governed by RLS) from **Express API Endpoints** (strictly for privileged or secret-requiring server logic).

---

## 1. Standard Error Format

All Express API routes and normalized `IDataClient` errors return:
```json
{
  "error": {
    "code": "ROOM_FULL",
    "message": "This reading room has reached its maximum capacity.",
    "details": null
  }
}
```

---

## 2. Supabase Queries & RPCs (Direct Client via RLS)

| Domain | Operation | Table / RPC | Auth | Input / Filter | Output |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Auth | Sign Up / Sign In / Sign Out | `supabase.auth.*` | Public / Auth | `email`, `password`, `display_name` | Session + User |
| Profiles | Get / Update own profile | `profiles` | Auth | `display_name`, `bio`, `institution`, `presence_privacy`, `reader_prefs` | `Profile` |
| Catalogue | List / Search Books | `books` + `categories` | Auth | `search`, `categorySlug`, `isStudentResource` | `Book[]` |
| Catalogue | Get Book Details | `books` | Auth | `bookId` | `Book` |
| Bookshelf | List / Upsert Bookshelf | `user_books` | Auth (Owner) | `bookId`, `status`, `currentChapter`, `progressPercent` | `UserBook[]` / `UserBook` |
| Bookmarks | List / Add / Delete | `bookmarks` | Auth (Owner) | `bookId`, `chapterIndex`, `positionPercent`, `label` | `Bookmark[]` |
| Notes | List / Upsert / Delete | `reading_notes` | Auth (Owner) | `bookId`, `chapterIndex`, `highlightText`, `noteText` | `ReadingNote[]` |
| Reviews | List / Upsert | `reviews` | Auth | `bookId`, `rating`, `comment` | `Review[]` |
| Rooms | List Public & Joined Rooms | `reading_rooms` | Auth | `visibility`, `search` | `ReadingRoom[]` |
| Rooms | Create Room | `reading_rooms` | Auth | `name`, `description`, `visibility`, `theme`, `mode`, `maxCapacity`, `bookId` | `ReadingRoom` (generates 6-char `room_code`) |
| Rooms | Join Room (by ID or Code) | RPC `join_reading_room(p_room_id, p_room_code, p_privacy_mode)` | Auth | `roomId` or `roomCode`, `privacyMode` | `{ room, member }` (checks lock, capacity, kicked status) |
| Rooms | Leave Room | `room_members` | Auth (Member) | `roomId` | `void` |
| Rooms | Host Controls (Lock, Mode, Theme, Kick, Transfer) | `reading_rooms`, `room_members` | Auth (Host) | `isLocked`, `mode`, `theme`, `targetUserId` | Updated `ReadingRoom` |
| Rooms | Shared Timer Control | `reading_rooms` + Realtime | Auth (Host) | `action` (`start`/`pause`/`reset`/`set`), `durationSec` | Updated timer fields |
| Rooms | Discussion Messages | `discussions` | Auth (Room Member) | `roomId`, `content` (blocked if `mode = 'silent'`) | `DiscussionMessage[]` |
| Progress | Log & List Sessions / Goals | `reading_sessions`, `reading_goals` | Auth (Owner) | `roomId`, `bookId`, `durationMinutes`, `mode` | `ReadingSession[]`, `ReadingGoal` |
| Moderation | Submit Report | `reports` | Auth | `targetType`, `targetId`, `reason` | `Report` |

---

## 3. Express API Endpoints (`apps/api`)

Base URL: `/api/v1` (Rate-limited globally; JSON body limit `1mb`).

### 3.1 `GET /api/v1/health`
- **Auth:** None
- **Response `200`:** `{ "status": "ok", "service": "lamplit-api", "mode": "mock|supabase" }`

### 3.2 `POST /api/v1/admin/books/import`
- **Auth:** `Bearer <jwt>` + `role === 'admin'`
- **Purpose:** Fetches or validates a public-domain book payload/URL (e.g., Gutendex/Project Gutenberg text), enforces license check, sanitizes text into chapters, and inserts into `books`.
- **Request JSON:**
```json
{
  "title": "Meditations",
  "author": "Marcus Aurelius",
  "categorySlug": "philosophy",
  "sourceUrl": "https://www.gutenberg.org/ebooks/2680",
  "license": "Public Domain",
  "contentText": "...",
  "isStudentResource": false
}
```
- **Response `201`:** `{ "book": { "id": "...", "title": "Meditations", ... } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`

### 3.3 `GET /api/v1/admin/reports`
- **Auth:** `Bearer <jwt>` + `role === 'admin'`
- **Purpose:** Lists all moderation reports across the platform using privileged access.
- **Query Params:** `?status=open|resolved|dismissed`
- **Response `200`:** `{ "reports": [ ... ] }`

### 3.4 `PATCH /api/v1/admin/reports/:reportId`
- **Auth:** `Bearer <jwt>` + `role === 'admin'`
- **Purpose:** Resolves or dismisses a report and optionally performs an admin enforcement action (`archive_room`, `suspend_user`, `delete_message`).
- **Request JSON:**
```json
{
  "status": "resolved",
  "resolutionNote": "Archived violating room.",
  "action": "archive_room"
}
```
- **Response `200`:** `{ "report": { ... } }`

### 3.5 `PATCH /api/v1/admin/users/:userId/status`
- **Auth:** `Bearer <jwt>` + `role === 'admin'`
- **Purpose:** Suspends or reinstates a user account (requires `service_role` / admin authority).
- **Request JSON:** `{ "isSuspended": true }`
- **Response `200`:** `{ "profile": { "id": "...", "is_suspended": true } }`

### 3.6 `POST /api/v1/uploads/validate` *(or multipart cover upload)*
- **Auth:** `Bearer <jwt>`
- **Purpose:** Validates file MIME type (`image/png`, `image/jpeg`, `image/webp`) and max file size (`2 MB`) server-side before returning a signed upload path or storing.
- **Request JSON:** `{ "fileName": "cover.png", "mimeType": "image/png", "sizeBytes": 245000 }`
- **Response `200`:** `{ "valid": true, "storagePath": "..." }`
- **Errors:** `400 INVALID_FILE_TYPE`, `400 FILE_TOO_LARGE`
