-- ============================================================================
-- Lamplit Phase 4 & 5: Community Updates, Follows, Semester Lists & Milestones
-- ============================================================================

create table if not exists public.community_updates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid references public.books(id) on delete set null,
  kind text not null default 'update' check (kind in ('update', 'quote')),
  content text not null,
  reaction_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.semester_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  term text not null default '',
  book_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.community_updates enable row level security;
alter table public.follows enable row level security;
alter table public.semester_lists enable row level security;

create policy "community_updates_select" on public.community_updates
  for select to authenticated using (true);
create policy "community_updates_insert" on public.community_updates
  for insert to authenticated with check (auth.uid() = user_id);
create policy "community_updates_delete" on public.community_updates
  for delete to authenticated using (auth.uid() = user_id or public.is_admin());

create policy "follows_select" on public.follows
  for select to authenticated using (true);
create policy "follows_owner_write" on public.follows
  for all to authenticated using (auth.uid() = follower_id) with check (auth.uid() = follower_id);

create policy "semester_lists_owner_all" on public.semester_lists
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
