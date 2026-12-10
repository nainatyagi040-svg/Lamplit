# Lamplit — Database Schema & RLS Design

All tables live in the `public` schema in PostgreSQL (Supabase), with **Row Level Security (RLS) enabled on every table**.

---

## 1. Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    profiles ||--o{ user_books : tracks
    profiles ||--o{ bookmarks : saves
    profiles ||--o{ reading_notes : writes
    profiles ||--o{ reading_rooms : hosts
    profiles ||--o{ room_members : joins
    profiles ||--o{ reading_sessions : logs
    profiles ||--o{ reviews : writes
    profiles ||--o{ reading_goals : sets
    profiles ||--o{ book_clubs : creates
    profiles ||--o{ discussions : posts
    profiles ||--o{ reports : submits

    categories ||--o{ books : classifies
    books ||--o{ user_books : shelved_in
    books ||--o{ bookmarks : marked_in
    books ||--o{ reading_notes : annotated_in
    books ||--o{ reading_rooms : featured_in
    books ||--o{ reading_sessions : read_during
    books ||--o{ reviews : reviewed_in
    books ||--o{ book_clubs : discussed_in

    reading_rooms ||--o{ room_members : contains
    reading_rooms ||--o{ reading_sessions : records
    reading_rooms ||--o{ discussions : hosts_chat

    book_clubs ||--o{ discussions : contains
```

---

## 2. Tables, Columns, Constraints & Indexes

### `profiles`
- `id` `uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- `email` `text UNIQUE NOT NULL`
- `display_name` `text NOT NULL`
- `bio` `text DEFAULT ''`
- `institution` `text DEFAULT ''`
- `role` `text NOT NULL DEFAULT 'reader' CHECK (role IN ('reader', 'admin'))` *(Note: Room Host is contextual via `reading_rooms.host_id`)*
- `presence_privacy` `text NOT NULL DEFAULT 'show_name' CHECK (presence_privacy IN ('show_name', 'anonymous', 'hidden'))`
- `reader_prefs` `jsonb NOT NULL DEFAULT '{"fontSize":18,"lineHeight":1.7,"theme":"light"}'`
- `is_suspended` `boolean NOT NULL DEFAULT false`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

### `categories`
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `slug` `text UNIQUE NOT NULL`
- `name` `text NOT NULL`
- `description` `text DEFAULT ''`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

### `books`
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `title` `text NOT NULL`
- `author` `text NOT NULL`
- `description` `text NOT NULL DEFAULT ''`
- `category_id` `uuid REFERENCES categories(id) ON DELETE SET NULL`
- `cover_url` `text`
- `content_text` `text NOT NULL` *(public-domain full/excerpt text or structured chapters)*
- `chapters` `jsonb NOT NULL DEFAULT '[]'` *(`[{ index, title, content }]`)*
- `page_count` `integer NOT NULL DEFAULT 1 CHECK (page_count > 0)`
- `keywords` `text[] NOT NULL DEFAULT '{}'`
- `source_url` `text`
- `license` `text NOT NULL DEFAULT 'Public Domain'`
- `is_student_resource` `boolean NOT NULL DEFAULT false`
- `created_by` `uuid REFERENCES profiles(id) ON DELETE SET NULL`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- **Indexes:** `idx_books_category (category_id)`, `idx_books_search` GIN on `to_tsvector('english', title || ' ' || author || ' ' || description)`

### `user_books` (Personal Bookshelf & Progress)
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `book_id` `uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE`
- `status` `text NOT NULL DEFAULT 'want_to_read' CHECK (status IN ('want_to_read', 'currently_reading', 'completed'))`
- `current_chapter` `integer NOT NULL DEFAULT 0 CHECK (current_chapter >= 0)`
- `progress_percent` `integer NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100)`
- `last_read_at` `timestamptz`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`
- **Constraint:** `UNIQUE (user_id, book_id)`
- **Indexes:** `idx_user_books_user (user_id)`

### `bookmarks`
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `book_id` `uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE`
- `chapter_index` `integer NOT NULL DEFAULT 0`
- `position_percent` `integer NOT NULL DEFAULT 0 CHECK (position_percent BETWEEN 0 AND 100)`
- `label` `text NOT NULL DEFAULT ''`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- **Indexes:** `idx_bookmarks_user_book (user_id, book_id)`

### `reading_notes` (Notes & Highlights)
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `book_id` `uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE`
- `chapter_index` `integer NOT NULL DEFAULT 0`
- `highlight_text` `text DEFAULT ''`
- `note_text` `text NOT NULL`
- `is_private` `boolean NOT NULL DEFAULT true`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`
- **Indexes:** `idx_reading_notes_user_book (user_id, book_id)`

### `reviews`
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `book_id` `uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE`
- `rating` `integer NOT NULL CHECK (rating BETWEEN 1 AND 5)`
- `comment` `text NOT NULL DEFAULT ''`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`
- **Constraint:** `UNIQUE (user_id, book_id)`
- **Indexes:** `idx_reviews_book (book_id)`

### `reading_rooms`
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `name` `text NOT NULL`
- `description` `text NOT NULL DEFAULT ''`
- `host_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `book_id` `uuid REFERENCES books(id) ON DELETE SET NULL`
- `visibility` `text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private'))`
- `room_code` `text UNIQUE NOT NULL`
- `theme` `text NOT NULL DEFAULT 'cozy_library' CHECK (theme IN ('cozy_library', 'rainy_day', 'midnight_library', 'vintage_library', 'modern_study'))`
- `mode` `text NOT NULL DEFAULT 'silent' CHECK (mode IN ('silent', 'discussion'))`
- `max_capacity` `integer NOT NULL DEFAULT 20 CHECK (max_capacity BETWEEN 2 AND 100)`
- `is_locked` `boolean NOT NULL DEFAULT false`
- `is_archived` `boolean NOT NULL DEFAULT false`
- `timer_status` `text NOT NULL DEFAULT 'idle' CHECK (timer_status IN ('idle', 'running', 'paused', 'completed'))`
- `timer_duration_sec` `integer NOT NULL DEFAULT 1500 CHECK (timer_duration_sec BETWEEN 60 AND 14400)`
- `timer_remaining_sec` `integer NOT NULL DEFAULT 1500 CHECK (timer_remaining_sec >= 0)`
- `timer_started_at` `timestamptz`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`
- **Indexes:** `idx_rooms_visibility (visibility, is_archived)`, `idx_rooms_code (room_code)`

### `room_members`
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `room_id` `uuid NOT NULL REFERENCES reading_rooms(id) ON DELETE CASCADE`
- `user_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `privacy_mode` `text NOT NULL DEFAULT 'show_name' CHECK (privacy_mode IN ('show_name', 'anonymous', 'hidden'))`
- `status` `text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'removed'))`
- `joined_at` `timestamptz NOT NULL DEFAULT now()`
- **Constraint:** `UNIQUE (room_id, user_id)`
- **Indexes:** `idx_room_members_room (room_id, status)`

### `reading_sessions`
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `room_id` `uuid REFERENCES reading_rooms(id) ON DELETE SET NULL`
- `book_id` `uuid REFERENCES books(id) ON DELETE SET NULL`
- `duration_minutes` `integer NOT NULL CHECK (duration_minutes >= 1)`
- `mode` `text NOT NULL DEFAULT 'solo' CHECK (mode IN ('solo', 'silent_room', 'discussion_room'))`
- `completed_at` `timestamptz NOT NULL DEFAULT now()`
- **Indexes:** `idx_reading_sessions_user (user_id, completed_at DESC)`

### `book_clubs` *(Phase 4)*
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `name` `text NOT NULL`
- `description` `text NOT NULL DEFAULT ''`
- `book_id` `uuid REFERENCES books(id) ON DELETE SET NULL`
- `owner_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

### `discussions` *(Room discussion messages + Phase 4 club/chapter discussions)*
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `room_id` `uuid REFERENCES reading_rooms(id) ON DELETE CASCADE`
- `club_id` `uuid REFERENCES book_clubs(id) ON DELETE CASCADE`
- `book_id` `uuid REFERENCES books(id) ON DELETE SET NULL`
- `chapter_index` `integer`
- `user_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `content` `text NOT NULL`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- **Constraint:** `CHECK (room_id IS NOT NULL OR club_id IS NOT NULL)`
- **Indexes:** `idx_discussions_room (room_id, created_at)`, `idx_discussions_club (club_id, created_at)`

### `reading_goals` *(MVP progress & Phase 5 daily goals)*
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `daily_minutes_target` `integer NOT NULL DEFAULT 30 CHECK (daily_minutes_target BETWEEN 5 AND 600)`
- `weekly_books_target` `integer NOT NULL DEFAULT 1 CHECK (weekly_books_target BETWEEN 1 AND 50)`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`
- **Constraint:** `UNIQUE (user_id)`

### `reports` *(MVP Moderation)*
- `id` `uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `reporter_id` `uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`
- `target_type` `text NOT NULL CHECK (target_type IN ('user', 'room', 'discussion', 'review'))`
- `target_id` `uuid NOT NULL`
- `reason` `text NOT NULL`
- `status` `text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed'))`
- `reviewed_by` `uuid REFERENCES profiles(id) ON DELETE SET NULL`
- `resolution_note` `text DEFAULT ''`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

---

## 3. Row Level Security (RLS) Policies Summary

| Table | SELECT | INSERT | UPDATE | DELETE |
| :--- | :--- | :--- | :--- | :--- |
| `profiles` | Authenticated users can read non-sensitive public fields (via query or policy); admins read all | Trigger-created on signup (or owner `auth.uid() = id`) | Owner (`auth.uid() = id`, cannot self-promote `role`) or Admin | Admin only |
| `categories` | Public / authenticated read | Admin only | Admin only | Admin only |
| `books` | Public / authenticated read | Admin only | Admin only | Admin only |
| `user_books` | Owner only (`auth.uid() = user_id`) | Owner only | Owner only | Owner only |
| `bookmarks` | Owner only (`auth.uid() = user_id`) | Owner only | Owner only | Owner only |
| `reading_notes` | Owner (`auth.uid() = user_id`) or `is_private = false` | Owner only | Owner only | Owner only |
| `reviews` | Authenticated read | Owner only (`auth.uid() = user_id`) | Owner only | Owner or Admin |
| `reading_rooms` | Public non-archived rooms OR rooms where user is active member or host | Authenticated non-suspended users (`auth.uid() = host_id`) | Host only (`auth.uid() = host_id`) or Admin | Host or Admin |
| `room_members` | Active members of the same room or host | Via `join_reading_room` RPC (enforces lock, capacity, kicked check) | Host (remove) or Owner (privacy_mode) | Owner or Host |
| `reading_sessions` | Owner only (`auth.uid() = user_id`) | Owner only | Owner only | Owner only |
| `reading_goals` | Owner only (`auth.uid() = user_id`) | Owner only | Owner only | Owner only |
| `book_clubs` | Authenticated read | Authenticated (`auth.uid() = owner_id`) | Owner or Admin | Owner or Admin |
| `discussions` | Room members (if `room_id` set) or authenticated (if `club_id` set) | Active room member when `room.mode = 'discussion'`, or authenticated for club | Owner or Admin | Owner, Room Host, or Admin |
| `reports` | Reporter (`auth.uid() = reporter_id`) or Admin | Authenticated (`auth.uid() = reporter_id`) | Admin only | Admin only |
