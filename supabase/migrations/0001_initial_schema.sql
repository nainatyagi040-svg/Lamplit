-- ============================================================================
-- Lamplit Initial Schema, Indexes, Triggers, RPCs, and Row Level Security
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  display_name text not null,
  bio text not null default '',
  institution text not null default '',
  role text not null default 'reader' check (role in ('reader', 'admin')),
  presence_privacy text not null default 'show_name' check (presence_privacy in ('show_name', 'anonymous', 'hidden')),
  reader_prefs jsonb not null default '{"fontSize":18,"lineHeight":1.7,"theme":"light"}'::jsonb,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  description text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  cover_url text,
  content_text text not null,
  chapters jsonb not null default '[]'::jsonb,
  page_count integer not null default 1 check (page_count > 0),
  keywords text[] not null default '{}',
  source_url text,
  license text not null default 'Public Domain',
  is_student_resource boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  status text not null default 'want_to_read' check (status in ('want_to_read', 'currently_reading', 'completed')),
  current_chapter integer not null default 0 check (current_chapter >= 0),
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  last_read_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, book_id)
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  chapter_index integer not null default 0 check (chapter_index >= 0),
  position_percent integer not null default 0 check (position_percent between 0 and 100),
  label text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.reading_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  chapter_index integer not null default 0 check (chapter_index >= 0),
  highlight_text text not null default '',
  note_text text not null,
  is_private boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, book_id)
);

create table if not exists public.reading_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  host_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid references public.books(id) on delete set null,
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  room_code text unique not null,
  theme text not null default 'cozy_library' check (theme in ('cozy_library', 'rainy_day', 'midnight_library', 'vintage_library', 'modern_study')),
  mode text not null default 'silent' check (mode in ('silent', 'discussion')),
  max_capacity integer not null default 20 check (max_capacity between 2 and 100),
  is_locked boolean not null default false,
  is_archived boolean not null default false,
  timer_status text not null default 'idle' check (timer_status in ('idle', 'running', 'paused', 'completed')),
  timer_duration_sec integer not null default 1500 check (timer_duration_sec between 60 and 14400),
  timer_remaining_sec integer not null default 1500 check (timer_remaining_sec >= 0),
  timer_started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.reading_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  privacy_mode text not null default 'show_name' check (privacy_mode in ('show_name', 'anonymous', 'hidden')),
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create table if not exists public.reading_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid references public.reading_rooms(id) on delete set null,
  book_id uuid references public.books(id) on delete set null,
  duration_minutes integer not null check (duration_minutes >= 1),
  mode text not null default 'solo' check (mode in ('solo', 'silent_room', 'discussion_room')),
  completed_at timestamptz not null default now()
);

create table if not exists public.book_clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  book_id uuid references public.books(id) on delete set null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.discussions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.reading_rooms(id) on delete cascade,
  club_id uuid references public.book_clubs(id) on delete cascade,
  book_id uuid references public.books(id) on delete set null,
  chapter_index integer,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  constraint discussions_parent_check check (room_id is not null or club_id is not null)
);

create table if not exists public.reading_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.profiles(id) on delete cascade,
  daily_minutes_target integer not null default 30 check (daily_minutes_target between 5 and 600),
  weekly_books_target integer not null default 1 check (weekly_books_target between 1 and 50),
  updated_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('user', 'room', 'discussion', 'review')),
  target_id uuid not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  resolution_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Indexes
-- ----------------------------------------------------------------------------

create index if not exists idx_books_category on public.books(category_id);
create index if not exists idx_books_search on public.books using gin (
  to_tsvector('english', coalesce(title, '') || ' ' || coalesce(author, '') || ' ' || coalesce(description, ''))
);
create index if not exists idx_user_books_user on public.user_books(user_id);
create index if not exists idx_bookmarks_user_book on public.bookmarks(user_id, book_id);
create index if not exists idx_reading_notes_user_book on public.reading_notes(user_id, book_id);
create index if not exists idx_reviews_book on public.reviews(book_id);
create index if not exists idx_rooms_visibility on public.reading_rooms(visibility, is_archived);
create index if not exists idx_rooms_code on public.reading_rooms(room_code);
create index if not exists idx_room_members_room on public.room_members(room_id, status);
create index if not exists idx_reading_sessions_user on public.reading_sessions(user_id, completed_at desc);
create index if not exists idx_discussions_room on public.discussions(room_id, created_at);
create index if not exists idx_discussions_club on public.discussions(club_id, created_at);
create index if not exists idx_reports_status on public.reports(status, created_at desc);

-- ----------------------------------------------------------------------------
-- 3. Helper Functions & Triggers
-- ----------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_suspended = false
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_suspended = false
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_user_books_updated_at on public.user_books;
create trigger trg_user_books_updated_at before update on public.user_books
  for each row execute function public.set_updated_at();

drop trigger if exists trg_reading_notes_updated_at on public.reading_notes;
create trigger trg_reading_notes_updated_at before update on public.reading_notes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_reviews_updated_at on public.reviews;
create trigger trg_reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

drop trigger if exists trg_reading_rooms_updated_at on public.reading_rooms;
create trigger trg_reading_rooms_updated_at before update on public.reading_rooms
  for each row execute function public.set_updated_at();

drop trigger if exists trg_reports_updated_at on public.reports;
create trigger trg_reports_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

-- Prevent non-admin users from escalating role or unsuspending themselves
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.role := old.role;
    new.is_suspended := old.is_suspended;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_fields on public.profiles;
create trigger trg_protect_profile_fields before update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

-- Auto-create profile on Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1)),
    'reader'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomic room join RPC (validates code, lock, kicked status, capacity)
create or replace function public.join_reading_room(
  p_room_id uuid default null,
  p_room_code text default null,
  p_privacy_mode text default 'show_name'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_room public.reading_rooms%rowtype;
  v_existing public.room_members%rowtype;
  v_active_count integer;
  v_member public.room_members%rowtype;
begin
  if v_user_id is null or not public.is_active_user() then
    raise exception 'UNAUTHORIZED: Active authenticated account required';
  end if;

  if p_privacy_mode not in ('show_name', 'anonymous', 'hidden') then
    raise exception 'VALIDATION_ERROR: Invalid privacy mode';
  end if;

  if p_room_id is not null then
    select * into v_room from public.reading_rooms where id = p_room_id for update;
  elsif p_room_code is not null then
    select * into v_room from public.reading_rooms where upper(room_code) = upper(trim(p_room_code)) for update;
  else
    raise exception 'VALIDATION_ERROR: Room ID or code is required';
  end if;

  if not found or v_room.is_archived then
    raise exception 'ROOM_NOT_FOUND: Reading room not found or archived';
  end if;

  select * into v_existing from public.room_members
  where room_id = v_room.id and user_id = v_user_id;

  if found and v_existing.status = 'removed' and v_room.host_id <> v_user_id then
    raise exception 'REMOVED_FROM_ROOM: You were removed from this reading room by the host';
  end if;

  if v_room.is_locked and v_room.host_id <> v_user_id and (not found or v_existing.status <> 'active') then
    raise exception 'ROOM_LOCKED: This reading room is currently locked by the host';
  end if;

  select count(*) into v_active_count from public.room_members
  where room_id = v_room.id and status = 'active';

  if (not found or v_existing.status <> 'active') and v_active_count >= v_room.max_capacity then
    raise exception 'ROOM_FULL: This reading room has reached its maximum capacity';
  end if;

  insert into public.room_members (room_id, user_id, privacy_mode, status)
  values (v_room.id, v_user_id, p_privacy_mode, 'active')
  on conflict (room_id, user_id) do update
    set privacy_mode = excluded.privacy_mode,
        status = 'active',
        joined_at = now()
  returning * into v_member;

  return jsonb_build_object(
    'room', to_jsonb(v_room),
    'member', to_jsonb(v_member)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. Enable Row Level Security (RLS) on ALL tables
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.books enable row level security;
alter table public.user_books enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reading_notes enable row level security;
alter table public.reviews enable row level security;
alter table public.reading_rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.reading_sessions enable row level security;
alter table public.book_clubs enable row level security;
alter table public.discussions enable row level security;
alter table public.reading_goals enable row level security;
alter table public.reports enable row level security;

-- PROFILES
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
create policy "profiles_insert_self" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());
create policy "profiles_delete_admin" on public.profiles
  for delete to authenticated using (public.is_admin());

-- CATEGORIES
create policy "categories_select_all" on public.categories
  for select to anon, authenticated using (true);
create policy "categories_admin_write" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- BOOKS
create policy "books_select_all" on public.books
  for select to anon, authenticated using (true);
create policy "books_admin_insert" on public.books
  for insert to authenticated with check (public.is_admin());
create policy "books_admin_update" on public.books
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "books_admin_delete" on public.books
  for delete to authenticated using (public.is_admin());

-- USER_BOOKS (owner-only)
create policy "user_books_owner_all" on public.user_books
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- BOOKMARKS (owner-only)
create policy "bookmarks_owner_all" on public.bookmarks
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- READING_NOTES (private notes owner-only)
create policy "reading_notes_select" on public.reading_notes
  for select to authenticated using (auth.uid() = user_id or is_private = false);
create policy "reading_notes_insert" on public.reading_notes
  for insert to authenticated with check (auth.uid() = user_id);
create policy "reading_notes_update" on public.reading_notes
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reading_notes_delete" on public.reading_notes
  for delete to authenticated using (auth.uid() = user_id);

-- REVIEWS
create policy "reviews_select_authenticated" on public.reviews
  for select to authenticated using (true);
create policy "reviews_insert_owner" on public.reviews
  for insert to authenticated with check (auth.uid() = user_id and public.is_active_user());
create policy "reviews_update_owner" on public.reviews
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reviews_delete_owner_or_admin" on public.reviews
  for delete to authenticated using (auth.uid() = user_id or public.is_admin());

-- READING_ROOMS
create policy "reading_rooms_select" on public.reading_rooms
  for select to authenticated using (
    (visibility = 'public' and is_archived = false)
    or host_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.room_members rm
      where rm.room_id = id and rm.user_id = auth.uid() and rm.status = 'active'
    )
  );
create policy "reading_rooms_insert" on public.reading_rooms
  for insert to authenticated with check (auth.uid() = host_id and public.is_active_user());
create policy "reading_rooms_update" on public.reading_rooms
  for update to authenticated using (auth.uid() = host_id or public.is_admin())
  with check (auth.uid() = host_id or public.is_admin());
create policy "reading_rooms_delete" on public.reading_rooms
  for delete to authenticated using (auth.uid() = host_id or public.is_admin());

-- ROOM_MEMBERS
create policy "room_members_select" on public.room_members
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.reading_rooms rr where rr.id = room_id and rr.host_id = auth.uid()
    )
    or exists (
      select 1 from public.room_members rm
      where rm.room_id = room_id and rm.user_id = auth.uid() and rm.status = 'active'
    )
  );
create policy "room_members_update" on public.room_members
  for update to authenticated using (
    auth.uid() = user_id
    or public.is_admin()
    or exists (select 1 from public.reading_rooms rr where rr.id = room_id and rr.host_id = auth.uid())
  );
create policy "room_members_delete" on public.room_members
  for delete to authenticated using (
    auth.uid() = user_id
    or public.is_admin()
    or exists (select 1 from public.reading_rooms rr where rr.id = room_id and rr.host_id = auth.uid())
  );

-- READING_SESSIONS (owner-only)
create policy "reading_sessions_owner_all" on public.reading_sessions
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- READING_GOALS (owner-only)
create policy "reading_goals_owner_all" on public.reading_goals
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- BOOK_CLUBS
create policy "book_clubs_select" on public.book_clubs
  for select to authenticated using (true);
create policy "book_clubs_insert" on public.book_clubs
  for insert to authenticated with check (auth.uid() = owner_id and public.is_active_user());
create policy "book_clubs_update" on public.book_clubs
  for update to authenticated using (auth.uid() = owner_id or public.is_admin());
create policy "book_clubs_delete" on public.book_clubs
  for delete to authenticated using (auth.uid() = owner_id or public.is_admin());

-- DISCUSSIONS (room messages require active membership & discussion mode)
create policy "discussions_select" on public.discussions
  for select to authenticated using (
    club_id is not null
    or public.is_admin()
    or exists (
      select 1 from public.room_members rm
      where rm.room_id = discussions.room_id and rm.user_id = auth.uid() and rm.status = 'active'
    )
    or exists (
      select 1 from public.reading_rooms rr where rr.id = discussions.room_id and rr.host_id = auth.uid()
    )
  );
create policy "discussions_insert" on public.discussions
  for insert to authenticated with check (
    auth.uid() = user_id
    and public.is_active_user()
    and (
      club_id is not null
      or exists (
        select 1 from public.reading_rooms rr
        where rr.id = discussions.room_id
          and rr.mode = 'discussion'
          and rr.is_archived = false
          and (
            rr.host_id = auth.uid()
            or exists (
              select 1 from public.room_members rm
              where rm.room_id = rr.id and rm.user_id = auth.uid() and rm.status = 'active'
            )
          )
      )
    )
  );
create policy "discussions_delete" on public.discussions
  for delete to authenticated using (
    auth.uid() = user_id
    or public.is_admin()
    or exists (select 1 from public.reading_rooms rr where rr.id = discussions.room_id and rr.host_id = auth.uid())
  );

-- REPORTS
create policy "reports_select_own_or_admin" on public.reports
  for select to authenticated using (auth.uid() = reporter_id or public.is_admin());
create policy "reports_insert_own" on public.reports
  for insert to authenticated with check (auth.uid() = reporter_id and public.is_active_user());
create policy "reports_update_admin" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "reports_delete_admin" on public.reports
  for delete to authenticated using (public.is_admin());
