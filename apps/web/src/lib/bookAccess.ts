import { isReadable } from '@/lib/bookText';
import { SUGGESTED_BOOKS } from '@/data/suggestedBooks';
import {
  getEditionUrl,
  isGoogleBooksEdition,
  isGutenbergEdition,
  isOpenLibraryEdition,
  normalizeBookKey,
} from '@/lib/librarySearch';
import type { Book } from '@/types/domain';

type BookAccess =
  | { kind: 'reader'; fullEditionUrl?: string }
  | { kind: 'source'; label: string; url: string };

export function getBookAccess(book: Book): BookAccess | null {
  const external = book.externalId || book.license === 'External Source';
  const openLicense = /^(?:public domain|cc0|creative commons|cc by|gfdl|gnu free documentation)/i.test(book.license.trim());
  const readUrl = getEditionUrl(book.readLink ?? book.sourceUrl);
  const fullEditionUrl = readUrl && isGutenbergEdition(readUrl) ? readUrl.href : undefined;
  if (!external && openLicense && isReadable(book)) {
    return { kind: 'reader', fullEditionUrl };
  }

  if (fullEditionUrl) {
    return { kind: 'source', label: 'Read free', url: fullEditionUrl };
  }

  const identity = normalizeBookKey(book.title, book.author);
  const suggested = SUGGESTED_BOOKS.find((edition) =>
    normalizeBookKey(edition.title, edition.authors[0]) === identity
  );
  if (suggested?.readLink) {
    return { kind: 'source', label: 'Read free', url: suggested.readLink };
  }

  if (readUrl && isOpenLibraryEdition(readUrl)) {
    if (book.availability === 'free') return { kind: 'source', label: 'Read free', url: readUrl.href };
    if (book.availability === 'borrow') return { kind: 'source', label: 'Borrow free', url: readUrl.href };
  }
  if (readUrl && book.availability === 'free' && isGoogleBooksEdition(readUrl)) {
    return { kind: 'source', label: 'Read free', url: readUrl.href };
  }
  const buyUrl = getEditionUrl(book.buyLink ?? book.sourceUrl);
  if (buyUrl && book.availability === 'paid' && isGoogleBooksEdition(buyUrl)) {
    return { kind: 'source', label: 'Buy ebook', url: buyUrl.href };
  }
  return null;
}
