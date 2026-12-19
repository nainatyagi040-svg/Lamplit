import type { BookSourceOffer, LiveBookResult } from '@/lib/librarySearch';

export const SUGGESTED_CATEGORIES = [
  'Student Essentials',
  'Tech & Coding',
  'Classics',
  'Indian Authors',
] as const;

function readingEdition(
  id: string,
  title: string,
  author: string,
  description: string,
  category: (typeof SUGGESTED_CATEGORIES)[number],
  provider: BookSourceOffer['provider'],
  readLink: string,
  coverUrl: string | null = null
): LiveBookResult {
  return {
    id,
    title,
    authors: [author],
    description,
    category,
    coverUrl,
    isbn: null,
    availability: 'free',
    freeSourceName: provider,
    readLink,
    sources: [{ provider, availability: 'free', label: 'Full text', readLink }],
  };
}

function gutenbergEdition(
  id: number,
  title: string,
  author: string,
  description: string,
  category: 'Classics' | 'Indian Authors' = 'Classics'
): LiveBookResult {
  const edition = `https://www.gutenberg.org/cache/epub/${id}/pg${id}`;
  return readingEdition(
    `gutenberg:${id}`, title, author, description, category,
    'Project Gutenberg', `${edition}-images.html`, `${edition}.cover.medium.jpg`
  );
}

export const SUGGESTED_BOOKS = [
  readingEdition(
    'openstax:college-success', 'College Success', 'Amy Baldwin',
    'A guide to college study habits, time management, and campus resources.',
    'Student Essentials', 'OpenStax', 'https://openstax.org/books/college-success/pages/preface'
  ),
  readingEdition(
    'greenteapress:think-python-3e', 'Think Python, 3rd edition', 'Allen B. Downey',
    'An introduction to Python with exercises and runnable notebooks.',
    'Tech & Coding', 'Green Tea Press', 'https://allendowney.github.io/ThinkPython/'
  ),
  gutenbergEdition(7164, 'Gitanjali', 'Rabindranath Tagore', 'A collection of devotional poems translated into English by Tagore.', 'Indian Authors'),
];
