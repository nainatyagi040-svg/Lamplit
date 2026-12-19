-- Do not run in production. Books come from scripts/import-gutenberg.js.

insert into public.categories (id, slug, name, description) values
  ('11111111-1111-1111-1111-111111111101', 'classics', 'Classic Literature', 'Timeless public-domain fiction and literary works.'),
  ('11111111-1111-1111-1111-111111111102', 'philosophy', 'Philosophy & Ethics', 'Foundational philosophical texts and essays.'),
  ('11111111-1111-1111-1111-111111111103', 'strategy', 'Strategy & History', 'Historical treatises on leadership and strategy.'),
  ('11111111-1111-1111-1111-111111111104', 'science-fiction', 'Gothic & Speculative', 'Early speculative, gothic, and imaginative fiction.'),
  ('11111111-1111-1111-1111-111111111105', 'study-resources', 'Student Resources', 'Open-license academic guides and study skills.')
on conflict (slug) do nothing;
