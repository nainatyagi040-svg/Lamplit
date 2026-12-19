import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  countBooksByPrice,
  filterAndSortBooks,
  getBookPrice,
  getInstantBookResults,
  mergeBookResults,
  searchBooksLive,
  type BookSourceOffer,
  type LiveBookResult,
  type LiveBookSearchUpdate,
} from '@/lib/librarySearch';

describe('progressive library search', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('shows local, fast, and slow results in order and aborts the unresponsive provider', async () => {
    vi.useFakeTimers();
    let openLibrarySignal: AbortSignal | null | undefined;
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const host = new URL(String(input)).hostname;
      if (host === 'openlibrary.org') {
        openLibrarySignal = init?.signal;
        // Deliberately ignore abort so the timeout must settle the search itself.
        return new Promise<Response>(() => {});
      }
      const google = host === 'www.googleapis.com';
      return new Promise<Response>((resolve) => setTimeout(() => resolve(Response.json(google ? {
        items: [{
          id: 'fast',
          volumeInfo: { title: 'Fast result', authors: ['A. Writer'] },
          saleInfo: { saleability: 'FREE' },
          accessInfo: { webReaderLink: 'https://books.google.com/books?id=fast' },
        }],
      } : {
        results: [
          { id: 111, title: 'Slow result', authors: [{ name: 'Writer, B.' }] },
          { id: 7164, title: 'Gitanjali', authors: [{ name: 'Tagore, Rabindranath' }] },
        ],
      })), google ? 100 : 1_500));
    });
    vi.stubGlobal('fetch', fetchMock);

    const updates: LiveBookSearchUpdate[] = [];
    const titles = () => updates.at(-1)?.results.map((book) => book.title);
    const search = searchBooksLive(' GITANJALI ', undefined, (update) => updates.push(update));
    expect(titles()).toEqual(['Gitanjali']);
    expect(updates.at(-1)?.pendingProviders).toEqual(['Google Books', 'Open Library', 'Gutenberg']);

    await vi.advanceTimersByTimeAsync(100);
    expect(titles()).toEqual(['Gitanjali', 'Fast result']);
    expect(updates.at(-1)?.pendingProviders).toEqual(['Open Library', 'Gutenberg']);

    await vi.advanceTimersByTimeAsync(1_400);
    expect(titles()).toEqual(['Gitanjali', 'Fast result', 'Slow result']);
    expect(updates.at(-1)?.pendingProviders).toEqual(['Open Library']);

    await vi.advanceTimersByTimeAsync(4_499);
    expect(openLibrarySignal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(openLibrarySignal?.aborted).toBe(true);
    await expect(search).resolves.toMatchObject({ pendingProviders: [], allFailed: false });
    expect(titles()).toEqual(['Gitanjali', 'Fast result', 'Slow result']);

    // Use a fresh module to check the session cache independently of the in-memory cache.
    vi.resetModules();
    const reloaded = await import('@/lib/librarySearch');
    expect(reloaded.getInstantBookResults('gitanjali').map((book) => book.title)).toEqual(titles());
    fetchMock.mockResolvedValueOnce(Response.json({ docs: [] }));
    await reloaded.searchBooksLive('gitanjali');
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(String(fetchMock.mock.lastCall?.[0])).toContain('openlibrary.org');

    await reloaded.searchBooksLive('  Gitanjali  ');
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(reloaded.getInstantBookResults('gitanjali').map((book) => book.title)).toEqual(['Gitanjali']);
  });

  it('skips short queries and reports Google cooldown without caching it', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      new URL(String(input)).hostname === 'www.googleapis.com'
        ? new Response(null, { status: 429 })
        : Response.json({ docs: [], results: [] })
    );
    vi.stubGlobal('fetch', fetchMock);
    await searchBooksLive(' AB ');
    expect(fetchMock).not.toHaveBeenCalled();

    const onUpdate = vi.fn();
    await expect(searchBooksLive('cooldown example', undefined, onUpdate)).resolves.toMatchObject({ googleRateLimited: true });
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ googleRateLimited: true }));
    await expect(searchBooksLive('cooldown example')).resolves.toMatchObject({ googleRateLimited: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await vi.advanceTimersByTimeAsync(60_000);
    fetchMock.mockResolvedValueOnce(Response.json({ items: [] }));
    await expect(searchBooksLive('cooldown example')).resolves.toMatchObject({ googleRateLimited: false });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(getInstantBookResults('cooldown example')).toEqual([]);
  });
});

function edition(id: string, source: BookSourceOffer): LiveBookResult {
  return {
    id, title: id, authors: ['A. Writer'], description: '', category: 'General',
    coverUrl: null, isbn: null, availability: source.availability, sources: [source],
    priceAmount: source.priceAmount, priceCurrency: source.priceCurrency,
  };
}

function paid(id: string, amount?: number, currency?: string): LiveBookResult {
  return edition(id, {
    provider: 'Google Books', availability: 'paid', label: `${currency} ${amount}`,
    priceAmount: amount, priceCurrency: currency, googleSaleability: 'FOR_SALE',
    buyLink: `https://play.google.com/store/books/details?id=${id}`,
  });
}

describe('filterAndSortBooks', () => {
  const free = edition('free', {
    provider: 'Project Gutenberg', availability: 'free', label: 'Free',
    readLink: 'https://www.gutenberg.org/ebooks/7164',
  });
  const borrow = edition('borrow', {
    provider: 'Open Library', availability: 'borrow', label: 'Borrow', ebookAccess: 'borrowable',
    readLink: 'https://openlibrary.org/works/OL123W', priceAmount: 1, priceCurrency: 'INR',
  });

  it('keeps price ranges nested and includes only verified free and qualifying paid books', () => {
    const unsafe = edition('unsafe', { ...free.sources[0], readLink: 'https://example.com/ebooks/7164' });
    const books = [
      paid('above-500', 500.01, 'INR'), paid('at-500', 500, 'INR'),
      paid('above-300', 300.01, 'INR'), paid('at-300', 300, 'INR'), free, borrow, unsafe,
    ];
    expect(filterAndSortBooks(books, 'free', 'free_first')).toEqual([free]);
    expect(filterAndSortBooks(books, 'under_300', 'free_first').map((book) => book.id)).toEqual(['free', 'at-300']);
    expect(filterAndSortBooks(books, 'under_500', 'free_first').map((book) => book.id))
      .toEqual(['free', 'at-300', 'above-300', 'at-500']);
    expect(filterAndSortBooks(books, 'all', 'free_first')).toHaveLength(books.length);
    expect(countBooksByPrice(books)).toEqual({ all: 7, free: 1, under_300: 2, under_500: 4 });
  });

  it('keeps a borrowable title under All and recognizes an independently verified free edition', () => {
    const buyEdition = { ...paid('buy', 100, 'INR'), title: borrow.title };
    const borrowedAndPaid = mergeBookResults([borrow, buyEdition]);
    expect(filterAndSortBooks(borrowedAndPaid, 'under_500', 'price_asc')).toEqual([]);
    expect(filterAndSortBooks(borrowedAndPaid, 'all', 'price_asc')).toEqual(borrowedAndPaid);

    const borrowedAndFree = mergeBookResults([...borrowedAndPaid, { ...free, title: borrow.title }]);
    expect(filterAndSortBooks(borrowedAndFree, 'free', 'price_asc')).toEqual(borrowedAndFree);
    expect(borrowedAndFree).toHaveLength(1);
  });

  it('filters and sorts converted prices in INR and explains why unknown prices stay under All', () => {
    const usd = paid('usd', 5, ' usd ');
    const gbp = paid('gbp', 2.5, 'GBP');
    const eur = paid('eur', 2, 'EUR');
    const unsupported = paid('unsupported', 2, 'CAD');
    const noPrice = paid('no-price', undefined, 'INR');
    const noCurrency = paid('no-currency', 2);
    const books = [usd, gbp, eur, unsupported, noPrice, noCurrency, paid('inr', 225, 'INR')];

    expect(filterAndSortBooks(books, 'under_300', 'price_asc').map((book) => book.id)).toEqual(['eur', 'inr', 'gbp']);
    expect(filterAndSortBooks(books, 'under_500', 'price_asc').map((book) => book.id)).toEqual(['eur', 'inr', 'gbp', 'usd']);
    expect(filterAndSortBooks(books, 'all', 'price_asc')).toHaveLength(7);
    expect(getBookPrice(usd)?.label).toContain('≈₹450');
    expect(getBookPrice(unsupported)?.label).toContain('Currency unsupported for INR filters');
    expect(getBookPrice(noPrice)?.label).toBe('Price unavailable');
    expect(getBookPrice(noCurrency)?.label).toContain('currency unavailable');

    const mergedOffers = mergeBookResults([usd, { ...paid('inr-edition', 260, 'INR'), title: usd.title }]);
    expect(getBookPrice(mergedOffers[0])).toMatchObject({ inr: 260, label: '₹260' });
    expect(filterAndSortBooks(mergedOffers, 'under_300', 'price_asc')).toEqual(mergedOffers);
  });
});
