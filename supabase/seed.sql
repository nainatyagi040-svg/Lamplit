-- ============================================================================
-- Lamplit Seed Data: Categories & Real Public-Domain Books
-- ============================================================================

insert into public.categories (id, slug, name, description) values
  ('11111111-1111-1111-1111-111111111101', 'classics', 'Classic Literature', 'Timeless public-domain fiction and literary works.'),
  ('11111111-1111-1111-1111-111111111102', 'philosophy', 'Philosophy & Ethics', 'Foundational philosophical texts and essays.'),
  ('11111111-1111-1111-1111-111111111103', 'strategy', 'Strategy & History', 'Historical treatises on leadership and strategy.'),
  ('11111111-1111-1111-1111-111111111104', 'science-fiction', 'Gothic & Speculative', 'Early speculative, gothic, and imaginative fiction.'),
  ('11111111-1111-1111-1111-111111111105', 'study-resources', 'Student Resources', 'Open-license academic guides and study skills.')
on conflict (slug) do nothing;

insert into public.books (
  id, title, author, description, category_id, cover_url, content_text, chapters, page_count, keywords, source_url, license, is_student_resource
) values
(
  '22222222-2222-2222-2222-222222222201',
  'Pride and Prejudice',
  'Jane Austen',
  'A classic novel of manners following Elizabeth Bennet and Fitzwilliam Darcy in Regency-era England.',
  '11111111-1111-1111-1111-111111111101',
  'https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg',
  'Chapter 1: It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.',
  '[
    {"index": 0, "title": "Chapter 1", "content": "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.\n\nHowever little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.\n\n\"My dear Mr. Bennet,\" said his lady to him one day, \"have you heard that Netherfield Park is let at last?\"\n\nMr. Bennet replied that he had not.\n\n\"But it is,\" returned she; \"for Mrs. Long has just been here, and she told me all about it.\"\n\nMr. Bennet made no answer."},
    {"index": 1, "title": "Chapter 2", "content": "Mr. Bennet was among the earliest of those who waited on Mr. Bingley. He had always intended to visit him, though to the last always assuring his wife that he should not go; and till the evening after the visit was paid she had no knowledge of it.\n\nIt was then disclosed in the following manner. Observing his second daughter employed in trimming a hat, he suddenly addressed her with:\n\n\"I hope Mr. Bingley will like it, Lizzy.\""}
  ]'::jsonb,
  279,
  array['romance', 'regency', 'austen', 'classic'],
  'https://www.gutenberg.org/ebooks/1342',
  'Public Domain',
  false
),
(
  '22222222-2222-2222-2222-222222222202',
  'Frankenstein; Or, The Modern Prometheus',
  'Mary Wollstonecraft Shelley',
  'Victor Frankenstein creates a sentient creature in an unorthodox scientific experiment, exploring ambition and responsibility.',
  '11111111-1111-1111-1111-111111111104',
  'https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg',
  'Letter 1: You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings.',
  '[
    {"index": 0, "title": "Letter 1 — To Mrs. Saville, England", "content": "You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings. I arrived here yesterday, and my first task is to assure my dear sister of my welfare and increasing confidence in the success of my undertaking.\n\nI am already far north of London, and as I walk in the streets of Petersburgh, I feel a cold northern breeze play upon my cheeks, which braces my nerves and fills me with delight."},
    {"index": 1, "title": "Chapter 1", "content": "I am by birth a Genevese, and my family is one of the most distinguished of that republic. My ancestors had been for many years counsellors and syndics, and my father had filled several public situations with honour and reputation."}
  ]'::jsonb,
  280,
  array['gothic', 'science', 'shelley', 'classic'],
  'https://www.gutenberg.org/ebooks/84',
  'Public Domain',
  false
),
(
  '22222222-2222-2222-2222-222222222203',
  'Meditations',
  'Marcus Aurelius',
  'Personal writings of Roman Emperor Marcus Aurelius on Stoic philosophy, discipline, and inner calm.',
  '11111111-1111-1111-1111-111111111102',
  'https://www.gutenberg.org/cache/epub/2680/pg2680.cover.medium.jpg',
  'Book I: From my grandfather Verus I learned good morals and the government of my temper.',
  '[
    {"index": 0, "title": "Book I — Debts and Lessons", "content": "From my grandfather Verus I learned good morals and the government of my temper.\n\nFrom the reputation and remembrance of my father, modesty and a manly character.\n\nFrom my mother, piety and beneficence, and abstinence, not only from evil deeds, but even from evil thoughts; and further, simplicity in my way of living, far removed from the habits of the rich."},
    {"index": 1, "title": "Book II — Morning Reflections", "content": "Begin the morning by saying to thyself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.\n\nYou have power over your mind - not outside events. Realize this, and you will find strength."}
  ]'::jsonb,
  192,
  array['stoicism', 'philosophy', 'habits', 'focus'],
  'https://www.gutenberg.org/ebooks/2680',
  'Public Domain',
  false
),
(
  '22222222-2222-2222-2222-222222222204',
  'The Art of War',
  'Sun Tzu',
  'Ancient Chinese military treatise attributed to Sun Tzu, widely studied for strategic thinking and preparation.',
  '11111111-1111-1111-1111-111111111103',
  'https://www.gutenberg.org/cache/epub/132/pg132.cover.medium.jpg',
  'Chapter I — Laying Plans: Sun Tzu said: The art of war is of vital importance to the State.',
  '[
    {"index": 0, "title": "Chapter I — Laying Plans", "content": "Sun Tzu said: The art of war is of vital importance to the State. It is a matter of life and death, a road either to safety or to ruin. Hence it is a subject of inquiry which can on no account be neglected.\n\nThe art of war, then, is governed by five constant factors, to be taken into account in one''s deliberations, when seeking to determine the conditions obtaining in the field."},
    {"index": 1, "title": "Chapter II — Waging War", "content": "Sun Tzu said: In the operations of war, where there are in the field a thousand swift chariots, as many heavy chariots, and a hundred thousand mail-clad soldiers, with provisions enough to carry them a thousand li, the expenditure at home and at the front will reach a thousand ounces of silver per day."}
  ]'::jsonb,
  112,
  array['strategy', 'history', 'planning', 'classic'],
  'https://www.gutenberg.org/ebooks/132',
  'Public Domain',
  false
),
(
  '22222222-2222-2222-2222-222222222205',
  'Alice''s Adventures in Wonderland',
  'Lewis Carroll',
  'A young girl falls through a rabbit hole into a whimsical world of logic puzzles and curious creatures.',
  '11111111-1111-1111-1111-111111111101',
  'https://www.gutenberg.org/cache/epub/11/pg11.cover.medium.jpg',
  'Chapter I — Down the Rabbit-Hole: Alice was beginning to get very tired of sitting by her sister on the bank.',
  '[
    {"index": 0, "title": "Chapter I — Down the Rabbit-Hole", "content": "Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it, \"and what is the use of a book,\" thought Alice \"without pictures or conversations?\"\n\nSo she was considering in her own mind (as well as she could, for the hot day made her feel very sleepy and stupid), whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies, when suddenly a White Rabbit with pink eyes ran close by her."},
    {"index": 1, "title": "Chapter II — The Pool of Tears", "content": "\"Curiouser and curiouser!\" cried Alice (she was so much surprised, that for the moment she quite forgot how to speak good English); \"now I''m opening out like the largest telescope that ever was! Good-bye, feet!\""}
  ]'::jsonb,
  160,
  array['fantasy', 'carroll', 'classic', 'imagination'],
  'https://www.gutenberg.org/ebooks/11',
  'Public Domain',
  false
),
(
  '22222222-2222-2222-2222-222222222206',
  'Active Reading & Note-Taking Handbook for Students',
  'Lamplit Open Education Collective',
  'An open-license student guide covering SQ3R, spaced repetition, and focused silent reading sprints.',
  '11111111-1111-1111-1111-111111111105',
  null,
  'Section 1 — Survey, Question, Read: Effective academic reading begins before the first paragraph.',
  '[
    {"index": 0, "title": "1. The SQ3R Method", "content": "Survey: Skim headings, summaries, and key terms for 3 minutes before deep reading.\n\nQuestion: Turn section headings into concrete questions you want answered.\n\nRead: Work through a 25-minute silent reading block with distractions silenced.\n\nRecite & Review: Capture 2-3 concise notes in your own words at the end of each chapter."},
    {"index": 1, "title": "2. Silent Together Accountability", "content": "Studying alongside peers in a silent reading room creates gentle social accountability without the cognitive cost of conversation. Pick a 25 or 50 minute timer, set your presence privacy, and commit to one chapter at a time."}
  ]'::jsonb,
  24,
  array['study', 'sq3r', 'exams', 'academic', 'notes'],
  'https://creativecommons.org/licenses/by/4.0/',
  'CC BY 4.0',
  true
)
on conflict (id) do nothing;
