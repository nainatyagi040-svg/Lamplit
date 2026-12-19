import { SUGGESTED_BOOKS } from '@/data/suggestedBooks';

export type AvailabilityKind = 'free' | 'borrow' | 'paid' | 'preview';

export interface BookSourceOffer {
  provider: 'Google Books' | 'Open Library' | 'Project Gutenberg' | 'OpenStax' | 'Green Tea Press';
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
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const normAuthor = author
    .toLowerCase()
    .split(/[,&]/)[0]
    .replace(/[^\p{L}\p{N}\s]/gu, '')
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
  const curr = currency?.trim().toUpperCase();
  if (!curr) return `${amount} (currency unavailable)`;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: curr,
      minimumFractionDigits: curr === 'INR' ? 0 : undefined,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${curr} ${amount}`;
  }
}

export function getEditionUrl(value?: string | null): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    return url;
  } catch {
    return null;
  }
}

export function isGutenbergEdition(url: URL): boolean {
  return ['www.gutenberg.org', 'gutenberg.org'].includes(url.hostname) &&
    /^\/(?:ebooks\/\d+(?:[./]|$)|cache\/epub\/\d+\/|files\/\d+\/)/.test(url.pathname);
}

export function isOpenLibraryEdition(url: URL): boolean {
  return url.hostname === 'openlibrary.org' && /^\/(?:works\/OL\d+W|books\/OL\d+M)(?:\/|$)/.test(url.pathname);
}

export function isGoogleBooksEdition(url: URL): boolean {
  return ['books.google.com', 'books.google.co.in', 'play.google.com'].includes(url.hostname) &&
    /^\/(?:books|store\/books|buy|read)(?:\/|$)/.test(url.pathname);
}

export function getBookOfferUrl(source: BookSourceOffer): string | undefined {
  const url = getEditionUrl(source.availability === 'paid' ? source.buyLink : source.readLink);
  if (!url) return undefined;

  if (source.availability === 'paid' && source.provider === 'Google Books' &&
      source.googleSaleability === 'FOR_SALE' && isGoogleBooksEdition(url)) return url.href;
  if (source.availability === 'borrow' && source.provider === 'Open Library' &&
      source.ebookAccess === 'borrowable' && isOpenLibraryEdition(url)) return url.href;
  if (!isTrulyFreeSource(source)) return undefined;

  switch (source.provider) {
    case 'Project Gutenberg': return isGutenbergEdition(url) ? url.href : undefined;
    case 'Open Library': return isOpenLibraryEdition(url) ? url.href : undefined;
    case 'Google Books': return isGoogleBooksEdition(url) ? url.href : undefined;
    case 'OpenStax':
    case 'Green Tea Press':
      return SUGGESTED_BOOKS.some((book) => book.freeSourceName === source.provider && book.readLink === url.href)
        ? url.href : undefined;
  }
}

export function isTrulyFreeSource(src: BookSourceOffer): boolean {
  if (src.availability !== 'free') return false;
  if (src.provider === 'Project Gutenberg') return true;
  if (src.provider === 'Open Library') return src.ebookAccess === 'public';
  if (src.provider === 'Google Books') return src.googleSaleability === 'FREE';
  return src.provider === 'OpenStax' || src.provider === 'Green Tea Press';
}

export function isTrulyFreeBook(book: LiveBookResult): boolean {
  return book.sources.some(isVerifiedFreeOffer);
}

function isVerifiedFreeOffer(source: BookSourceOffer): boolean {
  return isTrulyFreeSource(source) && Boolean(getBookOfferUrl(source));
}

const AVAILABILITY_RANK: Record<AvailabilityKind, number> = {
  free: 0,
  borrow: 1,
  paid: 2,
  preview: 3,
};

export type PriceFilter = 'all' | 'free' | 'under_300' | 'under_500';
export type SortOption = 'free_first' | 'price_asc';

// Approximate INR per unit of each currency, used for the budget chips and price sorting.
const APPROXIMATE_INR_RATES = new Map([
  ['INR', 1],
  ['USD', 90],
  ['GBP', 120],
  ['EUR', 105],
]);
const PRICE_LIMITS = { under_300: 300, under_500: 500 };

export function getBookPrice(book: LiveBookResult) {
  let best: { url: string; label: string; inr: number; hasPrice: boolean } | undefined;
  for (const offer of book.sources) {
    if (offer.availability !== 'paid') continue;
    const url = getBookOfferUrl(offer);
    if (!url) continue;

    const currency = offer.priceCurrency?.trim().toUpperCase();
    const price = formatBookPrice(offer.priceAmount, currency);
    const rate = APPROXIMATE_INR_RATES.get(currency ?? '');
    const inr = price && rate && offer.priceAmount !== undefined ? offer.priceAmount * rate : Infinity;
    let label = price ?? 'Price unavailable';
    if (price && currency && currency !== 'INR') {
      const converted = Number.isFinite(inr) ? formatBookPrice(inr, 'INR') : null;
      label += converted ? ` · ≈${converted}` : ' · Currency unsupported for INR filters';
    }
    if (!best || inr < best.inr || (price && !best.hasPrice)) {
      best = { url, label, inr, hasPrice: Boolean(price) };
    }
  }
  return best;
}

function matchesPriceFilter(filter: PriceFilter, isFree: boolean, availability: AvailabilityKind, price: number): boolean {
  if (filter === 'all' || isFree) return true;
  return filter !== 'free' && availability === 'paid' && price <= PRICE_LIMITS[filter];
}

export function countBooksByPrice(books: LiveBookResult[]): Record<PriceFilter, number> {
  const counts = { all: books.length, free: 0, under_300: 0, under_500: 0 };
  for (const book of books) {
    const free = isTrulyFreeBook(book);
    const price = getBookPrice(book)?.inr ?? Infinity;
    if (free) counts.free += 1;
    if (matchesPriceFilter('under_300', free, book.availability, price)) counts.under_300 += 1;
    if (matchesPriceFilter('under_500', free, book.availability, price)) counts.under_500 += 1;
  }
  return counts;
}

export function filterAndSortBooks(books: LiveBookResult[], filter: PriceFilter, sort: SortOption): LiveBookResult[] {
  return books.flatMap((book) => {
    const free = isTrulyFreeBook(book);
    const price = free ? 0 : getBookPrice(book)?.inr ?? Infinity;
    if (!matchesPriceFilter(filter, free, book.availability, price)) return [];
    const rank = AVAILABILITY_RANK[free ? 'free' : book.availability];
    return [{ book, price: book.availability === 'borrow' ? 0 : price, rank }];
  }).sort((a, b) => {
    if (sort === 'free_first' && a.rank !== b.rank) return a.rank - b.rank;
    if (a.price !== b.price) return a.price - b.price;
    return a.rank - b.rank;
  }).map(({ book }) => book);
}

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
      const verifiedFreeSource = item.sources.find(isVerifiedFreeOffer);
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

    const itemFreeSource = item.sources.find(isVerifiedFreeOffer);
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

async function fetchGoogleBooks(query: string, signal?: AbortSignal): Promise<LiveBookResult[] | null> {
  if (Date.now() < googleBooksCooldownUntil) {
    return null;
  }
  const url = withGoogleBooksKey(
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&country=IN&maxResults=20`
  );
  const res = await fetch(url, { signal });
  if (res.status === 429 || res.status === 403) {
    googleBooksCooldownUntil = Date.now() + 60_000;
    return null;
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
    const isForSale = sale.saleability === 'FOR_SALE';
    const availability: AvailabilityKind = isFree
      ? 'free'
      : isForSale
        ? 'paid'
        : 'preview';

    const readLink = isFree ? access.webReaderLink : undefined;
    const previewLink = info.previewLink ?? access.webReaderLink;
    const buyLink = sale.buyLink;
    const formatted = isForSale ? formatBookPrice(price?.amount, price?.currencyCode) : null;

    const offer: BookSourceOffer = {
      provider: 'Google Books',
      availability,
      label: isFree ? 'Free' : isForSale ? formatted ?? 'For sale' : 'Preview',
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
      ? book.authors.map(({ name }) => {
          const [surname, givenName] = name.split(', ', 2);
          return givenName ? `${givenName} ${surname}` : surname;
        })
      : ['Unknown Author'];
    const formats = book.formats ?? {};
    const formatLink = getEditionUrl(
      formats['text/html'] ??
      formats['text/html; charset=utf-8']
    );
    const readLink = formatLink && isGutenbergEdition(formatLink)
      ? formatLink.href
      : `https://www.gutenberg.org/ebooks/${book.id}`;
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

const SEARCH_PROVIDERS = {
  'Google Books': fetchGoogleBooks,
  'Open Library': fetchOpenLibrary,
  Gutenberg: fetchGutendex,
};
type SearchProvider = keyof typeof SEARCH_PROVIDERS;
const SEARCH_PROVIDER_NAMES = Object.keys(SEARCH_PROVIDERS) as SearchProvider[];
export const MIN_LIBRARY_QUERY_LENGTH = 3;
const PROVIDER_TIMEOUT_MS = 6_000;
const SEARCH_CACHE_TTL_MS = 10 * 60_000;
const SEARCH_CACHE_KEY = 'lamplit_library_search_v1';
const SEARCH_CACHE_LIMIT = 60;

interface ProviderCacheEntry {
  savedAt: number;
  results: LiveBookResult[];
}

const providerSearchCache = new Map<string, ProviderCacheEntry>();

function readSessionSearchCache(): Record<string, ProviderCacheEntry> {
  try {
    return JSON.parse(window.sessionStorage.getItem(SEARCH_CACHE_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

function readProviderCache(key: string): ProviderCacheEntry | undefined {
  const entry = providerSearchCache.get(key) ?? readSessionSearchCache()[key];
  if (Array.isArray(entry?.results) && Date.now() - entry.savedAt < SEARCH_CACHE_TTL_MS) return entry;
  return undefined;
}

function cacheProviderResults(key: string, results: LiveBookResult[]): void {
  const entry = { savedAt: Date.now(), results };
  providerSearchCache.delete(key);
  providerSearchCache.set(key, entry);
  if (providerSearchCache.size > SEARCH_CACHE_LIMIT) {
    const oldest = providerSearchCache.keys().next();
    if (!oldest.done) providerSearchCache.delete(oldest.value);
  }

  try {
    const cache = { ...readSessionSearchCache(), [key]: entry };
    const recent = Object.entries(cache)
      .filter(([, cached]) => entry.savedAt - cached.savedAt < SEARCH_CACHE_TTL_MS)
      .sort(([, a], [, b]) => b.savedAt - a.savedAt)
      .slice(0, SEARCH_CACHE_LIMIT);
    window.sessionStorage.setItem(SEARCH_CACHE_KEY, JSON.stringify(Object.fromEntries(recent)));
  } catch {
    // Search still works with the in-memory cache when storage is unavailable.
  }
}

export function normalizeLibraryQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

function getSuggestedMatches(query: string): LiveBookResult[] {
  const terms = query.split(' ');
  return SUGGESTED_BOOKS.filter((book) => {
    const searchable = [book.title, ...book.authors, book.category, book.description].join(' ').toLowerCase();
    return terms.every((term) => searchable.includes(term)) && book.sources.some(getBookOfferUrl);
  });
}

function assembleSearchResults(suggested: LiveBookResult[], combined: LiveBookResult[]): LiveBookResult[] {
  const suggestedIds = new Set(suggested.map((book) => book.id));
  const suggestedTitles = new Set(suggested.map((book) => normalizeBookKey(book.title, book.authors[0])));
  const accessible = combined.filter((book) =>
    book.title.trim() && book.title !== 'Untitled' &&
    book.authors.some((author) => author.trim() && author !== 'Unknown Author') &&
    book.sources.some(getBookOfferUrl) &&
    !suggestedIds.has(book.id) &&
    !suggestedTitles.has(normalizeBookKey(book.title, book.authors[0]))
  );

  return [...suggested, ...mergeBookResults(accessible)];
}

function providerCacheKey(provider: SearchProvider, query: string): string {
  return `${provider}:${query}`;
}

export function getInstantBookResults(query: string): LiveBookResult[] {
  const normalized = normalizeLibraryQuery(query);
  if (normalized.length < MIN_LIBRARY_QUERY_LENGTH) return [];
  const cached = SEARCH_PROVIDER_NAMES.flatMap((provider) =>
    readProviderCache(providerCacheKey(provider, normalized))?.results ?? []
  );
  return assembleSearchResults(getSuggestedMatches(normalized), cached);
}

async function fetchSearchProvider(provider: SearchProvider, query: string, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, PROVIDER_TIMEOUT_MS);
  signal?.addEventListener('abort', abort, { once: true });
  // End the whole request, including body parsing, even if fetch ignores the signal.
  const aborted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true });
  });
  try {
    return await Promise.race([SEARCH_PROVIDERS[provider](query, controller.signal), aborted]);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export interface LiveBookSearchUpdate {
  results: LiveBookResult[];
  allFailed: boolean;
  pendingProviders: SearchProvider[];
  googleRateLimited: boolean;
}

export async function searchBooksLive(
  query: string,
  signal?: AbortSignal,
  onUpdate?: (update: LiveBookSearchUpdate) => void
): Promise<LiveBookSearchUpdate> {
  signal?.throwIfAborted();
  const normalized = normalizeLibraryQuery(query);
  if (normalized.length < MIN_LIBRARY_QUERY_LENGTH) {
    return { results: [], allFailed: false, pendingProviders: [], googleRateLimited: false };
  }

  const suggested = getSuggestedMatches(normalized);
  const combined: LiveBookResult[] = [];
  const pending = new Set<SearchProvider>();
  let googleRateLimited = false;
  let fulfilledCount = 0;

  for (const provider of SEARCH_PROVIDER_NAMES) {
    const cached = readProviderCache(providerCacheKey(provider, normalized));
    if (cached) {
      combined.push(...cached.results);
      fulfilledCount += 1;
    } else if (provider === 'Google Books' && Date.now() < googleBooksCooldownUntil) {
      googleRateLimited = true;
    } else {
      pending.add(provider);
    }
  }

  const publish = (): LiveBookSearchUpdate => {
    const update = {
      results: assembleSearchResults(suggested, combined),
      allFailed: pending.size === 0 && fulfilledCount === 0 && suggested.length === 0,
      pendingProviders: [...pending],
      googleRateLimited,
    };
    if (!signal?.aborted) onUpdate?.(update);
    return update;
  };

  let latest = publish();
  await Promise.all([...pending].map(async (provider) => {
    if (signal?.aborted) return;
    try {
      const results = await fetchSearchProvider(provider, normalized, signal);
      if (signal?.aborted) return;
      if (results === null) {
        googleRateLimited = true;
      } else {
        fulfilledCount += 1;
        cacheProviderResults(providerCacheKey(provider, normalized), results);
        combined.push(...results);
      }
    } catch {
      // Failed or timed-out providers leave the other results available.
    }
    pending.delete(provider);
    if (!signal?.aborted) latest = publish();
  }));
  signal?.throwIfAborted();
  return latest;
}

const ENRICHMENT_CACHE_KEY = 'lamplit_book_enrichment_v2';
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
    const info = data.items?.find(({ volumeInfo }) =>
      volumeInfo?.title && volumeInfo.authors?.some((candidate) =>
        normalizeBookKey(volumeInfo.title!, candidate) === normalizeBookKey(title, author)
      )
    )?.volumeInfo;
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
