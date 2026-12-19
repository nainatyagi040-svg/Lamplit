import { afterEach, describe, expect, it, vi } from 'vitest';
import { getInstantBookResults, searchBooksLive, type LiveBookSearchUpdate } from '@/lib/librarySearch';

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
