-- ============================================================================
-- Lamplit Migration 0004: Realtime Publication & Signup Profile Metadata
-- Idempotent migration adding reading room / discussion tables to supabase_realtime,
-- enabling REPLICA IDENTITY FULL on room_members for DELETE room_id payloads,
-- and syncing institution metadata during auth.users profile creation.
-- ============================================================================

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reading_rooms'
  ) then
    alter publication supabase_realtime add table public.reading_rooms;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_members'
  ) then
    alter publication supabase_realtime add table public.room_members;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'discussions'
  ) then
    alter publication supabase_realtime add table public.discussions;
  end if;
end
$$;

alter table public.room_members replica identity full;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, institution, role)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1)),
    coalesce(nullif(trim(new.raw_user_meta_data->>'institution'), ''), ''),
    'reader'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
