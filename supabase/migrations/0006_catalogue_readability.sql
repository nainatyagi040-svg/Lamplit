create function public.catalogue_chapter_count(chapters jsonb)
returns integer language sql immutable strict set search_path = ''
as $$
  select count(*)::integer
  from pg_catalog.jsonb_array_elements(chapters) as chapter(value)
  where jsonb_typeof(value->'content') = 'string'
    and value->>'content' ~ '[[:alnum:]]';
$$;

create function public.catalogue_word_count(chapters jsonb)
returns integer language sql immutable strict set search_path = ''
as $$
  select count(*)::integer
  from pg_catalog.jsonb_array_elements(chapters) as chapter(value)
  cross join lateral pg_catalog.regexp_split_to_table(chapter.value->>'content', '[[:space:]]+') as word(value)
  where jsonb_typeof(chapter.value->'content') = 'string'
    and word.value ~ '[[:alnum:]]';
$$;

alter table public.books
  drop column page_count,
  add column publication_year integer,
  add column genre text,
  add column chapter_count integer generated always as (public.catalogue_chapter_count(chapters)) stored,
  add column word_count integer generated always as (public.catalogue_word_count(chapters)) stored,
  add column page_count integer generated always as ((public.catalogue_word_count(chapters) + 299) / 300) stored,
  add column is_readable boolean generated always as (
    external_id is null and license <> 'External Source'
    and public.catalogue_chapter_count(chapters) >= 5
    and public.catalogue_word_count(chapters) >= 20000
  ) stored;

create view public.catalogue_readability_report with (security_invoker = true) as
select id, title, author, source_url, chapter_count, word_count, page_count
from public.books
where not is_readable;

revoke all on public.catalogue_readability_report from public, anon, authenticated;
grant select on public.catalogue_readability_report to service_role;

drop policy "books_authenticated_external_insert" on public.books;

create function public.require_readable_shelf_book()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.books where id = new.book_id and is_readable for share;
  if not found then
    raise exception 'This book does not meet the catalogue reading requirements' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger require_readable_shelf_book
before insert or update on public.user_books
for each row execute function public.require_readable_shelf_book();
