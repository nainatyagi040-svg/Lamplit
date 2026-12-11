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
  ebookAccess?: string;
  googleSaleability?: string;
}

export interface LiveBookResult {
  id: string;
  title: string;
  authors: string[];
  description: string;
  category: string;
  coverUrl: string | null;
  coverCandidates?: string[];
  googleThumbnailUrl?: string | null;
  openLibraryCoverId?: number | null;
  openLibraryKey?: string | null;
  gutenbergCoverUrl?: string | null;
  isbn: string | null;
  isbns?: string[];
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

const KNOWN_PLACEHOLDER_PATTERNS = [
  '/images/icons/',
  'no-cover',
  'nocover',
  'blank.gif',
  '1x1',
  'image_not_available',
  'not_available',
];

export function isKnownPlaceholderCoverUrl(url?: string | null): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return KNOWN_PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function withGoogleBooksKey(url: string): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  const apiKey = env?.VITE_GOOGLE_BOOKS_API_KEY?.trim();
  if (!apiKey) return url;
  return `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(apiKey)}`;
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

export function cleanIsbnList(rawIsbns: Array<string | null | undefined>, limit = 3): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of rawIsbns) {
    const cleaned = (raw ?? '').replace(/[^0-9X]/gi, '').toUpperCase();
    if (cleaned.length !== 10 && cleaned.length !== 13) continue;
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= limit) break;
  }
  return out;
}

export function normalizeGoogleThumbnail(url?: string | null): string | null {
  if (!url) return null;
  let out = url.trim().replace(/^http:\/\//i, 'https://');
  if (isKnownPlaceholderCoverUrl(out)) return null;

  try {
    const parsed = new URL(out);
    if (parsed.hostname.includes('books.google')) {
      parsed.searchParams.delete('edge');
      parsed.searchParams.set('zoom', '1');
      out = parsed.toString();
    }
  } catch {
    out = out
      .replace(/([?&])edge=curl(&?)/gi, (_m, sep, tail) => (tail ? sep : ''))
      .replace(/[?&]$/, '');
    if (out.includes('books.google.')) {
      if (out.includes('zoom=')) {
        out = out.replace(/zoom=\d+/i, 'zoom=1');
      } else {
        out += (out.includes('?') ? '&' : '?') + 'zoom=1';
      }
    }
  }
  return out;
}

export function buildCoverCandidates(input: {
  googleThumbnailUrl?: string | null;
  openLibraryCoverId?: number | null;
  isbn?: string | null;
  isbns?: string[];
  gutenbergCoverUrl?: string | null;
  extraCoverUrl?: string | null;
}): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();
  const push = (url?: string | null) => {
    if (!url || isKnownPlaceholderCoverUrl(url)) return;
    const trimmed = url.trim().replace(/^http:\/\//i, 'https://');
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      candidates.push(trimmed);
    }
  };

  // 1. Google Books thumbnail (highest priority)
  push(normalizeGoogleThumbnail(input.googleThumbnailUrl));
  push(normalizeGoogleThumbnail(input.extraCoverUrl));

  // 2. Open Library cover ID
  if (typeof input.openLibraryCoverId === 'number' && input.openLibraryCoverId > 0) {
    push(`https://covers.openlibrary.org/b/id/${input.openLibraryCoverId}-L.jpg?default=false`);
  }

  // 3. Open Library ISBN covers (first 3 ISBNs)
  const isbns = cleanIsbnList([...(input.isbns ?? []), input.isbn], 3);
  for (const code of isbns) {
    push(`https://covers.openlibrary.org/b/isbn/${encodeURIComponent(code)}-L.jpg?default=false`);
  }

  // 4. Project Gutenberg cover
  push(input.gutenbergCoverUrl);

  return candidates;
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

export function isTrulyFreeSource(src: BookSourceOffer): boolean {
  if (src.availability !== 'free') return false;
  if (src.provider === 'Project Gutenberg') return true;
  if (src.provider === 'Open Library') return src.ebookAccess === 'public';
  if (src.provider === 'Google Books') return src.googleSaleability === 'FREE';
  return false;
}

export function isTrulyFreeBook(book: LiveBookResult): boolean {
  if (book.availability !== 'free') return false;
  if (book.sources.length > 0) {
    return book.sources.some(isTrulyFreeSource);
  }
  return Boolean(book.freeSourceName);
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
      const normalizedIsbns = cleanIsbnList([...(item.isbns ?? []), item.isbn], 3);
      const normalizedCandidates = buildCoverCandidates({
        googleThumbnailUrl: item.googleThumbnailUrl,
        openLibraryCoverId: item.openLibraryCoverId,
        isbn: item.isbn,
        isbns: normalizedIsbns,
        gutenbergCoverUrl: item.gutenbergCoverUrl,
        extraCoverUrl: item.coverUrl,
      });
      const verifiedFreeSource = item.sources.find(isTrulyFreeSource);
      const cleanAvailability: AvailabilityKind = verifiedFreeSource
        ? 'free'
        : item.availability === 'free'
          ? 'preview'
          : item.availability;
      map.set(key, {
        ...item,
        isbn: normalizedIsbns[0] ?? item.isbn,
        isbns: normalizedIsbns,
        coverCandidates: normalizedCandidates,
        coverUrl: normalizedCandidates[0] ?? null,
        availability: cleanAvailability,
        freeSourceName: verifiedFreeSource ? verifiedFreeSource.provider : undefined,
        sources: [...item.sources],
      });
      continue;
    }

    for (const src of item.sources) {
      if (!existing.sources.some((s) => s.provider === src.provider && s.label === src.label)) {
        existing.sources.push(src);
      }
    }

    if (!existing.googleThumbnailUrl && item.googleThumbnailUrl) {
      existing.googleThumbnailUrl = item.googleThumbnailUrl;
    }
    if (!existing.openLibraryCoverId && item.openLibraryCoverId) {
      existing.openLibraryCoverId = item.openLibraryCoverId;
    }
    if (!existing.openLibraryKey && item.openLibraryKey) {
      existing.openLibraryKey = item.openLibraryKey;
    }
    if (!existing.gutenbergCoverUrl && item.gutenbergCoverUrl) {
      existing.gutenbergCoverUrl = item.gutenbergCoverUrl;
    }
    if (!existing.publishYear && item.publishYear) {
      existing.publishYear = item.publishYear;
    }
    if ((!existing.description || existing.description.length < item.description.length) && item.description) {
      existing.description = item.description;
    }

    const combinedIsbns = cleanIsbnList(
      [...(existing.isbns ?? []), existing.isbn, ...(item.isbns ?? []), item.isbn],
      3
    );
    existing.isbns = combinedIsbns;
    if (!existing.isbn && combinedIsbns[0]) {
      existing.isbn = combinedIsbns[0];
    }

    existing.coverCandidates = buildCoverCandidates({
      googleThumbnailUrl: existing.googleThumbnailUrl,
      openLibraryCoverId: existing.openLibraryCoverId,
      isbn: existing.isbn,
      isbns: existing.isbns,
      gutenbergCoverUrl: existing.gutenbergCoverUrl,
      extraCoverUrl: existing.coverUrl ?? item.coverUrl,
    });
    existing.coverUrl = existing.coverCandidates[0] ?? null;

    if (!existing.readLink && item.readLink) existing.readLink = item.readLink;
    if (!existing.previewLink && item.previewLink) existing.previewLink = item.previewLink;
    if (!existing.buyLink && item.buyLink) existing.buyLink = item.buyLink;

    if (item.priceAmount && (!existing.priceAmount || item.priceAmount < existing.priceAmount)) {
      existing.priceAmount = item.priceAmount;
      existing.priceCurrency = item.priceCurrency;
    }

    const itemFreeSource = item.sources.find(isTrulyFreeSource);
    const effectiveAvailability: AvailabilityKind = itemFreeSource
      ? 'free'
      : item.availability === 'free'
        ? 'preview'
        : item.availability;

    if (AVAILABILITY_RANK[effectiveAvailability] < AVAILABILITY_RANK[existing.availability]) {
      existing.availability = effectiveAvailability;
      existing.freeSourceName = itemFreeSource ? itemFreeSource.provider : undefined;
      if (effectiveAvailability === 'free' && itemFreeSource?.readLink) {
        existing.readLink = itemFreeSource.readLink;
      }
    }
  }

  return Array.from(map.values());
}

let googleBooksCooldownUntil = 0;

interface GoogleBooksApiResponse {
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
}

async function fetchGoogleBooks(query: string, signal?: AbortSignal): Promise<LiveBookResult[]> {
  if (Date.now() < googleBooksCooldownUntil) {
    return [];
  }
  const url = withGoogleBooksKey(
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&country=IN&maxResults=20`
  );
  const res = await fetch(url, { signal });
  if (res.status === 429 || res.status === 403) {
    googleBooksCooldownUntil = Date.now() + 60_000;
    return [];
  }
  if (!res.ok) throw new Error(`Google Books HTTP ${res.status}`);
  const data = (await res.json()) as GoogleBooksApiResponse;

  return (data.items ?? []).map((item) => {
    const info = item.volumeInfo ?? {};
    const sale = item.saleInfo ?? {};
    const access = item.accessInfo ?? {};
    const title = info.title ?? 'Untitled';
    const authors = info.authors?.length ? info.authors : ['Unknown Author'];
    const rawIdentifiers = (info.industryIdentifiers ?? [])
      .sort((a, b) => (a.type === 'ISBN_13' ? -1 : b.type === 'ISBN_13' ? 1 : 0))
      .map((i) => i.identifier);
    const isbns = cleanIsbnList(rawIdentifiers, 3);
    const googleThumbnailUrl = normalizeGoogleThumbnail(
      info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail
    );
    const coverCandidates = buildCoverCandidates({
      googleThumbnailUrl,
      isbns,
    });

    const price = sale.retailPrice ?? sale.listPrice;
    const isFree = sale.saleability === 'FREE';
    const isForSale =
      sale.saleability === 'FOR_SALE' && typeof price?.amount === 'number' && price.amount > 0;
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
      googleSaleability: sale.saleability,
    };

    const yearMatch = info.publishedDate?.match(/\d{4}/);

    return {
      id: `gb:${item.id}`,
      title,
      authors,
      description: info.description ?? '',
      category: info.categories?.[0] ?? 'General',
      coverUrl: coverCandidates[0] ?? null,
      coverCandidates,
      googleThumbnailUrl,
      isbn: isbns[0] ?? null,
      isbns,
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
    const rawAccess = doc.ebook_access ?? '';
    const isPublic = rawAccess === 'public';
    const isBorrowable = rawAccess === 'borrowable';
    const availability: AvailabilityKind = isPublic
      ? 'free'
      : isBorrowable
        ? 'borrow'
        : 'preview';

    const isbns = cleanIsbnList(doc.isbn ?? [], 3);
    const openLibraryCoverId = typeof doc.cover_i === 'number' && doc.cover_i > 0 ? doc.cover_i : null;
    const coverCandidates = buildCoverCandidates({
      openLibraryCoverId,
      isbns,
    });

    const offer: BookSourceOffer = {
      provider: 'Open Library',
      availability,
      label: isPublic
        ? 'Free'
        : isBorrowable
          ? 'Borrow free (Open Library account)'
          : 'Catalog entry',
      readLink: isPublic || isBorrowable ? link : undefined,
      previewLink: link,
      ebookAccess: rawAccess || 'no_ebook',
    };

    return {
      id: `ol:${key || doc.title}`,
      title: doc.title ?? 'Untitled',
      authors: doc.author_name?.length ? doc.author_name : ['Unknown Author'],
      description: '',
      category: 'Open Library',
      coverUrl: coverCandidates[0] ?? null,
      coverCandidates,
      openLibraryCoverId,
      openLibraryKey: key || null,
      isbn: isbns[0] ?? null,
      isbns,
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
    const gutenbergCoverUrl = formats['image/jpeg'] ?? null;
    const coverCandidates = buildCoverCandidates({ gutenbergCoverUrl });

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
      coverUrl: coverCandidates[0] ?? null,
      coverCandidates,
      gutenbergCoverUrl,
      isbn: null,
      isbns: [],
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

const ENRICHMENT_CACHE_KEY = 'lamplit_book_enrichment_v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export interface CachedBookEnrichment {
  coverUrl?: string | null;
  description?: string | null;
  checkedGoogle?: boolean;
  checkedOpenLibrary?: boolean;
  savedAt: number;
}

function readEnrichmentMap(): Record<string, CachedBookEnrichment> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ENRICHMENT_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CachedBookEnrichment>;
  } catch {
    return {};
  }
}

function writeEnrichmentEntry(key: string, patch: Partial<CachedBookEnrichment>): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readEnrichmentMap();
    const prev = map[key];
    map[key] = {
      coverUrl: patch.coverUrl !== undefined ? patch.coverUrl : prev?.coverUrl,
      description: patch.description !== undefined ? patch.description : prev?.description,
      checkedGoogle: patch.checkedGoogle ?? prev?.checkedGoogle ?? false,
      checkedOpenLibrary: patch.checkedOpenLibrary ?? prev?.checkedOpenLibrary ?? false,
      savedAt: Date.now(),
    };
    // Keep cache bounded
    const entries = Object.entries(map);
    if (entries.length > 200) {
      entries.sort((a, b) => (b[1].savedAt ?? 0) - (a[1].savedAt ?? 0));
      window.localStorage.setItem(ENRICHMENT_CACHE_KEY, JSON.stringify(Object.fromEntries(entries.slice(0, 150))));
    } else {
      window.localStorage.setItem(ENRICHMENT_CACHE_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedBookEnrichment(book: LiveBookResult): CachedBookEnrichment | null {
  const key = normalizeBookKey(book.title, book.authors[0] ?? '', book.isbn);
  const entry = readEnrichmentMap()[key];
  if (!entry) return null;
  if (Date.now() - entry.savedAt > CACHE_TTL_MS) return null;
  return entry;
}

const inFlightEnrichments = new Map<string, Promise<{ coverUrl: string | null; description: string | null }>>();

async function fetchOpenLibraryWorkDescription(
  openLibraryKey: string,
  signal?: AbortSignal
): Promise<string | null> {
  try {
    const cleanKey = openLibraryKey.startsWith('/') ? openLibraryKey : `/${openLibraryKey}`;
    const res = await fetch(`https://openlibrary.org${cleanKey}.json`, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      description?: string | { value?: string };
    };
    const raw =
      typeof data.description === 'string'
        ? data.description
        : typeof data.description?.value === 'string'
          ? data.description.value
          : null;
    if (!raw) return null;
    return raw.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
  } catch {
    return null;
  }
}

async function lookupGoogleBooksSingle(
  title: string,
  author: string,
  signal?: AbortSignal
): Promise<{ coverUrl: string | null; description: string | null; rateLimited?: boolean }> {
  if (Date.now() < googleBooksCooldownUntil) {
    return { coverUrl: null, description: null, rateLimited: true };
  }
  try {
    const cleanAuthor = author && author !== 'Unknown Author' ? `+inauthor:${encodeURIComponent(author)}` : '';
    const url = withGoogleBooksKey(
      `https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(title)}${cleanAuthor}&maxResults=1`
    );
    const res = await fetch(url, { signal });
    if (res.status === 429 || res.status === 403) {
      googleBooksCooldownUntil = Date.now() + 60_000;
      return { coverUrl: null, description: null, rateLimited: true };
    }
    if (!res.ok) return { coverUrl: null, description: null };
    const data = (await res.json()) as GoogleBooksApiResponse;
    const info = data.items?.[0]?.volumeInfo;
    if (!info) return { coverUrl: null, description: null };
    return {
      coverUrl: normalizeGoogleThumbnail(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
      description: info.description?.trim() || null,
    };
  } catch {
    return { coverUrl: null, description: null };
  }
}

export async function enrichBookMetadata(
  book: LiveBookResult,
  options?: { forceCoverLookup?: boolean; signal?: AbortSignal }
): Promise<{ coverUrl: string | null; description: string | null }> {
  const key = normalizeBookKey(book.title, book.authors[0] ?? '', book.isbn);
  const cached = getCachedBookEnrichment(book);

  const needsCover = (!book.coverUrl || options?.forceCoverLookup) && !cached?.coverUrl && !cached?.checkedGoogle;
  const needsDescription = !book.description?.trim() && !cached?.description;

  if (!needsCover && !needsDescription) {
    return {
      coverUrl: cached?.coverUrl ?? null,
      description: cached?.description ?? null,
    };
  }

  const existingPromise = inFlightEnrichments.get(key);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    let resolvedCover: string | null = cached?.coverUrl ?? null;
    let resolvedDesc: string | null = cached?.description ?? null;

    if (needsDescription && book.openLibraryKey && !cached?.checkedOpenLibrary) {
      const olDesc = await fetchOpenLibraryWorkDescription(book.openLibraryKey, options?.signal);
      writeEnrichmentEntry(key, { checkedOpenLibrary: true, ...(olDesc ? { description: olDesc } : {}) });
      if (olDesc) resolvedDesc = olDesc;
    }

    const stillNeedsGoogle =
      ((!book.coverUrl || options?.forceCoverLookup) && !resolvedCover && !cached?.checkedGoogle) ||
      (!book.description?.trim() && !resolvedDesc && !cached?.checkedGoogle);

    if (stillNeedsGoogle && !options?.signal?.aborted) {
      const gb = await lookupGoogleBooksSingle(book.title, book.authors[0] ?? '', options?.signal);
      if (!gb.rateLimited) {
        if (gb.coverUrl) resolvedCover = gb.coverUrl;
        if (!resolvedDesc && gb.description) resolvedDesc = gb.description;
        writeEnrichmentEntry(key, {
          checkedGoogle: true,
          coverUrl: resolvedCover,
          description: resolvedDesc,
        });
      }
    }

    return { coverUrl: resolvedCover, description: resolvedDesc };
  })().finally(() => {
    inFlightEnrichments.delete(key);
  });

  inFlightEnrichments.set(key, task);
  return task;
}

const SUGGESTED_CACHE_KEY = 'lamplit_suggested_cache_v2';

export async function resolveSuggestedBook(
  seed: SuggestedBookSeed,
  signal?: AbortSignal
): Promise<LiveBookResult> {
  const query = seed.isbn ? `isbn:${seed.isbn}` : `${seed.title} ${seed.author}`;
  const { results } = await searchBooksLive(query, signal);
  if (results.length > 0) {
    const first = results[0];
    const isbns = cleanIsbnList([...(first.isbns ?? []), first.isbn, seed.isbn], 3);
    const coverCandidates = buildCoverCandidates({
      googleThumbnailUrl: first.googleThumbnailUrl,
      openLibraryCoverId: first.openLibraryCoverId,
      isbn: first.isbn ?? seed.isbn,
      isbns,
      gutenbergCoverUrl: first.gutenbergCoverUrl,
      extraCoverUrl: first.coverUrl,
    });
    return {
      ...first,
      title: first.title || seed.title,
      authors: first.authors.length ? first.authors : [seed.author],
      isbn: isbns[0] ?? first.isbn ?? seed.isbn ?? null,
      isbns,
      coverCandidates,
      coverUrl: coverCandidates[0] ?? null,
      category: seed.category,
    };
  }

  // Fallback query by title+author if ISBN lookup returned empty
  if (seed.isbn) {
    const byTitle = await searchBooksLive(`${seed.title} ${seed.author}`, signal);
    if (byTitle.results.length > 0) {
      const first = byTitle.results[0];
      const isbns = cleanIsbnList([...(first.isbns ?? []), first.isbn, seed.isbn], 3);
      const coverCandidates = buildCoverCandidates({
        googleThumbnailUrl: first.googleThumbnailUrl,
        openLibraryCoverId: first.openLibraryCoverId,
        isbn: first.isbn ?? seed.isbn,
        isbns,
        gutenbergCoverUrl: first.gutenbergCoverUrl,
        extraCoverUrl: first.coverUrl,
      });
      return {
        ...first,
        isbn: isbns[0] ?? first.isbn ?? seed.isbn ?? null,
        isbns,
        coverCandidates,
        coverUrl: coverCandidates[0] ?? null,
        category: seed.category,
      };
    }
  }

  const isbns = cleanIsbnList([seed.isbn], 3);
  const coverCandidates = buildCoverCandidates({ isbns });
  return {
    id: `seed:${seed.isbn ?? seed.title}`,
    title: seed.title,
    authors: [seed.author],
    description: '',
    category: seed.category,
    coverUrl: coverCandidates[0] ?? null,
    coverCandidates,
    isbn: seed.isbn ?? null,
    isbns,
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
