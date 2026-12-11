import type { SuggestedBookSeed } from '@/data/suggestedBooks';

export type AvailabilityKind = 'free' | 'borrow' | 'paid' | 'preview';

export interface BookSourceOffer {
  provider: 'Google Books' | 'Open Library' | 'Project Gutenberg';
  availability: AvailabilityKind;
  label: string;
  readLink?: string;
  previewLink?: string;
  buyLink?: string;
  priceAmount?: number;
  priceCurrency?: string;
}

export interface LiveBookResult {
  id: string;
  title: string;
  authors: string[];
  description: string;
  category: string;
  coverUrl: string | null;
  isbn: string | null;
  publishYear?: number;
  availability: AvailabilityKind;
  freeSourceName?: string;
  priceAmount?: number;
  priceCurrency?: string;
  readLink?: string;
  previewLink?: string;
  buyLink?: string;
  sources: BookSourceOffer[];
}

export function normalizeBookKey(title: string, author: string, isbn?: string | null): string {
  const cleanIsbn = (isbn ?? '').replace(/[^0-9X]/gi, '').toUpperCase();
  if (cleanIsbn.length === 10 || cleanIsbn.length === 13) {
    return `isbn:${cleanIsbn}`;
  }
  const normTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const normAuthor = author
    .toLowerCase()
    .split(/[,&]/)[0]
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return `ta:${normTitle}::${normAuthor}`;
}

export function normalizeGoogleThumbnail(url?: string | null): string | null {
  if (!url) return null;
  let out = url.replace(/^http:\/\//i, 'https://');
  if (out.includes('books.google.')) {
    if (out.includes('zoom=')) {
      out = out.replace(/zoom=\d+/i, 'zoom=1');
    } else {
      out += (out.includes('?') ? '&' : '?') + 'zoom=1';
    }
  }
  return out;
}

export function formatBookPrice(amount?: number, currency?: string): string | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  const curr = currency?.trim() || 'INR';
  if (curr === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  }
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: curr,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${curr} ${amount}`;
  }
}

export function buildStoreSearchLinks(title: string, author: string): {
  amazonUrl: string;
  flipkartUrl: string;
} {
  const q = encodeURIComponent(`${title} ${author}`.trim());
  return {
    amazonUrl: `https://www.amazon.in/s?k=${q}`,
    flipkartUrl: `https://www.flipkart.com/search?q=${q}`,
  };
}

const AVAILABILITY_RANK: Record<AvailabilityKind, number> = {
  free: 0,
  borrow: 1,
  paid: 2,
  preview: 3,
};

export function mergeBookResults(candidates: LiveBookResult[]): LiveBookResult[] {
  const map = new Map<string, LiveBookResult>();

  for (const item of candidates) {
    const primaryAuthor = item.authors[0] ?? 'Unknown';
    const key = normalizeBookKey(item.title, primaryAuthor, item.isbn);
    const existing = map.get(key);

    if (!existing) {
      map.set(key, { ...item, sources: [...item.sources] });
      continue;
    }

    // Merge sources without duplicates
    for (const src of item.sources) {
      if (!existing.sources.some((s) => s.provider === src.provider && s.label === src.label)) {
        existing.sources.push(src);
      }
    }

    if (!existing.coverUrl && item.coverUrl) existing.coverUrl = item.coverUrl;
    if ((!existing.description || existing.description.length < item.description.length) && item.description) {
      existing.description = item.description;
    }
    if (!existing.isbn && item.isbn) existing.isbn = item.isbn;
    if (!existing.readLink && item.readLink) existing.readLink = item.readLink;
    if (!existing.previewLink && item.previewLink) existing.previewLink = item.previewLink;
    if (!existing.buyLink && item.buyLink) existing.buyLink = item.buyLink;

    if (item.priceAmount && (!existing.priceAmount || item.priceAmount < existing.priceAmount)) {
      existing.priceAmount = item.priceAmount;
      existing.priceCurrency = item.priceCurrency;
    }

    if (AVAILABILITY_RANK[item.availability] < AVAILABILITY_RANK[existing.availability]) {
      existing.availability = item.availability;
      if (item.freeSourceName) existing.freeSourceName = item.freeSourceName;
    }
  }

  return Array.from(map.values());
}

async function fetchGoogleBooks(query: string, signal?: AbortSignal): Promise<LiveBookResult[]> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&country=IN&maxResults=20`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Google Books HTTP ${res.status}`);
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      volumeInfo?: {
        title?: string;
        authors?: string[];
        description?: string;
        categories?: string[];
        publishedDate?: string;
        previewLink?: string;
        imageLinks?: { thumbnail?: string; smallThumbnail?: string };
        industryIdentifiers?: Array<{ type?: string; identifier?: string }>;
      };
      saleInfo?: {
        saleability?: 'FREE' | 'FOR_SALE' | 'NOT_FOR_SALE';
        buyLink?: string;
        listPrice?: { amount?: number; currencyCode?: string };
        retailPrice?: { amount?: number; currencyCode?: string };
      };
      accessInfo?: {
        webReaderLink?: string;
        epub?: { isAvailable?: boolean; acsTokenLink?: string };
      };
    }>;
  };

  return (data.items ?? []).map((item) => {
    const info = item.volumeInfo ?? {};
    const sale = item.saleInfo ?? {};
    const access = item.accessInfo ?? {};
    const title = info.title ?? 'Untitled';
    const authors = info.authors?.length ? info.authors : ['Unknown Author'];
    const isbnObj =
      info.industryIdentifiers?.find((i) => i.type === 'ISBN_13') ??
      info.industryIdentifiers?.find((i) => i.type === 'ISBN_10');
    const coverUrl = normalizeGoogleThumbnail(
      info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail
    );

    const price = sale.retailPrice ?? sale.listPrice;
    const isFree = sale.saleability === 'FREE';
    const isForSale = sale.saleability === 'FOR_SALE' && typeof price?.amount === 'number';
    const availability: AvailabilityKind = isFree
      ? 'free'
      : isForSale
        ? 'paid'
        : 'preview';

    const readLink = isFree ? access.webReaderLink ?? info.previewLink : undefined;
    const previewLink = info.previewLink ?? access.webReaderLink;
    const buyLink = sale.buyLink;
    const formatted = isForSale ? formatBookPrice(price?.amount, price?.currencyCode) : null;

    const offer: BookSourceOffer = {
      provider: 'Google Books',
      availability,
      label: isFree ? 'Free' : formatted ?? 'Preview',
      readLink,
      previewLink,
      buyLink,
      priceAmount: isForSale ? price?.amount : undefined,
      priceCurrency: isForSale ? price?.currencyCode : undefined,
    };

    const yearMatch = info.publishedDate?.match(/\d{4}/);

    return {
      id: `gb:${item.id}`,
      title,
      authors,
      description: info.description ?? '',
      category: info.categories?.[0] ?? 'General',
      coverUrl,
      isbn: isbnObj?.identifier ?? null,
      publishYear: yearMatch ? Number(yearMatch[0]) : undefined,
      availability,
      freeSourceName: isFree ? 'Google Books' : undefined,
      priceAmount: isForSale ? price?.amount : undefined,
      priceCurrency: isForSale ? price?.currencyCode : undefined,
      readLink,
      previewLink,
      buyLink,
      sources: [offer],
    };
  });
}

async function fetchOpenLibrary(query: string, signal?: AbortSignal): Promise<LiveBookResult[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(
    query
  )}&limit=20&fields=key,title,author_name,cover_i,isbn,ebook_access,ia,first_publish_year`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Open Library HTTP ${res.status}`);
  const data = (await res.json()) as {
    docs?: Array<{
      key?: string;
      title?: string;
      author_name?: string[];
      cover_i?: number;
      isbn?: string[];
      ebook_access?: string;
      ia?: string[];
      first_publish_year?: number;
    }>;
  };

  return (data.docs ?? []).map((doc) => {
    const key = doc.key ?? '';
    const link = key ? `https://openlibrary.org${key}` : undefined;
    const isPublic = doc.ebook_access === 'public';
    const isBorrowable = doc.ebook_access === 'borrowable';
    const availability: AvailabilityKind = isPublic
      ? 'free'
      : isBorrowable
        ? 'borrow'
        : 'preview';

    const coverUrl = doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
      : null;

    const offer: BookSourceOffer = {
      provider: 'Open Library',
      availability,
      label: isPublic ? 'Free' : isBorrowable ? 'Borrow free' : 'Catalog entry',
      readLink: isPublic || isBorrowable ? link : undefined,
      previewLink: link,
    };

    return {
      id: `ol:${key || doc.title}`,
      title: doc.title ?? 'Untitled',
      authors: doc.author_name?.length ? doc.author_name : ['Unknown Author'],
      description: '',
      category: 'Open Library',
      coverUrl,
      isbn: doc.isbn?.[0] ?? null,
      publishYear: doc.first_publish_year,
      availability,
      freeSourceName: isPublic ? 'Open Library' : undefined,
      readLink: isPublic || isBorrowable ? link : undefined,
      previewLink: link,
      sources: [offer],
    };
  });
}

async function fetchGutendex(query: string, signal?: AbortSignal): Promise<LiveBookResult[]> {
  const url = `https://gutendex.com/books/?search=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Gutendex HTTP ${res.status}`);
  const data = (await res.json()) as {
    results?: Array<{
      id: number;
      title: string;
      authors?: Array<{ name: string }>;
      subjects?: string[];
      formats?: Record<string, string>;
    }>;
  };

  return (data.results ?? []).map((book) => {
    const authors = book.authors?.length
      ? book.authors.map((a) => a.name.replace(/,\s*/g, ' ').trim())
      : ['Unknown Author'];
    const formats = book.formats ?? {};
    const readLink =
      formats['text/html'] ??
      formats['text/html; charset=utf-8'] ??
      formats['application/epub+zip'] ??
      `https://www.gutenberg.org/ebooks/${book.id}`;
    const coverUrl =
      formats['image/jpeg'] ??
      `https://www.gutenberg.org/cache/epub/${book.id}/pg${book.id}.cover.medium.jpg`;

    const offer: BookSourceOffer = {
      provider: 'Project Gutenberg',
      availability: 'free',
      label: 'Free',
      readLink,
    };

    return {
      id: `gutenberg:${book.id}`,
      title: book.title,
      authors,
      description: (book.subjects ?? []).slice(0, 3).join(' · '),
      category: 'Classics',
      coverUrl,
      isbn: null,
      availability: 'free',
      freeSourceName: 'Project Gutenberg',
      readLink,
      sources: [offer],
    };
  });
}

export async function searchBooksLive(
  query: string,
  signal?: AbortSignal
): Promise<{ results: LiveBookResult[]; allFailed: boolean }> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { results: [], allFailed: false };
  }

  const settled = await Promise.allSettled([
    fetchGoogleBooks(trimmed, signal),
    fetchOpenLibrary(trimmed, signal),
    fetchGutendex(trimmed, signal),
  ]);

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const combined: LiveBookResult[] = [];
  let fulfilledCount = 0;

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled') {
      fulfilledCount += 1;
      combined.push(...outcome.value);
    }
  }

  return {
    results: mergeBookResults(combined),
    allFailed: fulfilledCount === 0,
  };
}

const SUGGESTED_CACHE_KEY = 'lamplit_suggested_cache_v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function resolveSuggestedBook(
  seed: SuggestedBookSeed,
  signal?: AbortSignal
): Promise<LiveBookResult> {
  const query = seed.isbn ? `isbn:${seed.isbn}` : `${seed.title} ${seed.author}`;
  const { results } = await searchBooksLive(query, signal);
  if (results.length > 0) {
    const first = results[0];
    return {
      ...first,
      title: first.title || seed.title,
      authors: first.authors.length ? first.authors : [seed.author],
      isbn: first.isbn ?? seed.isbn ?? null,
      category: seed.category,
    };
  }

  // Fallback query by title+author if ISBN lookup returned empty
  if (seed.isbn) {
    const byTitle = await searchBooksLive(`${seed.title} ${seed.author}`, signal);
    if (byTitle.results.length > 0) {
      const first = byTitle.results[0];
      return {
        ...first,
        isbn: first.isbn ?? seed.isbn ?? null,
        category: seed.category,
      };
    }
  }

  return {
    id: `seed:${seed.isbn ?? seed.title}`,
    title: seed.title,
    authors: [seed.author],
    description: '',
    category: seed.category,
    coverUrl: seed.isbn
      ? `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(seed.isbn)}-L.jpg?default=false`
      : null,
    isbn: seed.isbn ?? null,
    availability: 'preview',
    sources: [],
  };
}

export function readSuggestedCache(): LiveBookResult[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SUGGESTED_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; items: LiveBookResult[] };
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) return null;
    return parsed.items;
  } catch {
    return null;
  }
}

export function writeSuggestedCache(items: LiveBookResult[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SUGGESTED_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), items })
    );
  } catch {
    // ignore storage quota
  }
}
