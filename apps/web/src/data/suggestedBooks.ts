export type SuggestedCategory =
  | 'Student Essentials'
  | 'Self-Growth'
  | 'Tech & Coding'
  | 'Classics'
  | 'Indian Authors';

export interface SuggestedBookSeed {
  title: string;
  author: string;
  isbn?: string;
  category: SuggestedCategory;
}

export const SUGGESTED_CATEGORIES: SuggestedCategory[] = [
  'Student Essentials',
  'Self-Growth',
  'Tech & Coding',
  'Classics',
  'Indian Authors',
];

export const SUGGESTED_BOOKS: SuggestedBookSeed[] = [
  // Student Essentials
  { title: 'Thinking, Fast and Slow', author: 'Daniel Kahneman', isbn: '9780374533557', category: 'Student Essentials' },
  { title: 'Deep Work', author: 'Cal Newport', isbn: '9781455586691', category: 'Student Essentials' },
  { title: 'Rich Dad Poor Dad', author: 'Robert T. Kiyosaki', isbn: '9781612680194', category: 'Student Essentials' },

  // Self-Growth
  { title: 'Atomic Habits', author: 'James Clear', isbn: '9780735211292', category: 'Self-Growth' },
  { title: 'Ikigai', author: 'Héctor García', isbn: '9780143130727', category: 'Self-Growth' },
  { title: 'The Alchemist', author: 'Paulo Coelho', isbn: '9780062315007', category: 'Self-Growth' },
  { title: 'The Psychology of Money', author: 'Morgan Housel', isbn: '9780857197689', category: 'Self-Growth' },

  // Tech & Coding
  { title: 'Clean Code', author: 'Robert C. Martin', isbn: '9780132350884', category: 'Tech & Coding' },
  { title: 'Introduction to Algorithms', author: 'Thomas H. Cormen', isbn: '9780262046305', category: 'Tech & Coding' },
  { title: 'Cracking the Coding Interview', author: 'Gayle Laakmann McDowell', isbn: '9780984782857', category: 'Tech & Coding' },

  // Classics
  { title: 'Pride and Prejudice', author: 'Jane Austen', isbn: '9780141439518', category: 'Classics' },
  { title: 'Meditations', author: 'Marcus Aurelius', isbn: '9780140449334', category: 'Classics' },
  { title: 'The Art of War', author: 'Sun Tzu', isbn: '9781590302255', category: 'Classics' },
  { title: 'Frankenstein', author: 'Mary Wollstonecraft Shelley', isbn: '9780141439471', category: 'Classics' },
  { title: "Alice's Adventures in Wonderland", author: 'Lewis Carroll', isbn: '9780141439761', category: 'Classics' },

  // Indian Authors
  { title: 'Wings of Fire', author: 'A.P.J. Abdul Kalam', isbn: '9788173711466', category: 'Indian Authors' },
];
