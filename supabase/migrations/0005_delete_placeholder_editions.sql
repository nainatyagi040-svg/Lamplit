-- Delete the two known placeholder editions by seed ID.
-- Chapters are inline JSON. Shelf rows (including progress), bookmarks,
-- notes and reviews cascade. Room, session, club, discussion and community
-- references are cleared by their existing ON DELETE SET NULL constraints.
do $$
declare
  stub_ids constant uuid[] := array[
    '22222222-2222-2222-2222-222222222201',
    '22222222-2222-2222-2222-222222222202'
  ]::uuid[];
begin
  delete from public.reports
  where target_type = 'review'
    and target_id in (select id from public.reviews where book_id = any(stub_ids));

  update public.semester_lists
  set book_ids = array_remove(array_remove(book_ids, stub_ids[1]), stub_ids[2])
  where book_ids && stub_ids;

  delete from public.books where id = any(stub_ids);
end;
$$;
