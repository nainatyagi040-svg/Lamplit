-- ============================================================================
-- Lamplit Part 4: External Book Metadata & User Shelf Saving
-- ============================================================================

alter table public.books
  add column if not exists isbn text,
  add column if not exists external_id text unique,
  add column if not exists authors text[] not null default '{}',
  add column if not exists read_link text,
  add column if not exists preview_link text,
  add column if not exists buy_link text,
  add column if not exists price_amount numeric,
  add column if not exists price_currency text,
  add column if not exists availability text;

create index if not exists idx_books_isbn on public.books(isbn);

-- Allow authenticated non-suspended users to save legal external search results
-- when adding a book to their personal bookshelf ("Add to My Books").
create policy "books_authenticated_external_insert" on public.books
  for insert to authenticated
  with check (
    public.is_active_user()
    and created_by = auth.uid()
    and external_id is not null
  );
