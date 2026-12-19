import type { Book } from '@/types/domain';

export function bookTextStats(book: Pick<Book, 'chapters'>) {
  const counts = book.chapters.map(({ content }) =>
    typeof content === 'string'
      ? content.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
      : 0
  );
  const wordCount = counts.reduce((sum, count) => sum + count, 0);
  return {
    chapterCount: counts.filter(Boolean).length,
    pageCount: Math.ceil(wordCount / 300),
    wordCount,
  };
}

export function isReadable(book: Book): boolean {
  if (book.externalId != null || book.license === 'External Source') return false;
  const { chapterCount, wordCount } = bookTextStats(book);
  return chapterCount >= 5 && wordCount >= 20_000;
}
