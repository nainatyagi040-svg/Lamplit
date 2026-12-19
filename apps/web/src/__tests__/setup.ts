import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { beforeEach, vi } from 'vitest';
import { resetDataClientForTests } from '@/lib/data';
import { resetMockDatabase } from '@/lib/data/mockAdapter';

vi.stubEnv('VITE_ALLOW_MOCK', 'true');
configure({ asyncUtilTimeout: 5000 });

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() =>
    null) as typeof HTMLCanvasElement.prototype.getContext;
}

if (typeof HTMLMediaElement !== 'undefined') {
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  HTMLMediaElement.prototype.pause = vi.fn();
}

if (typeof IntersectionObserver === 'undefined') {
  class MockIntersectionObserver implements IntersectionObserver {
    readonly root = null;
    readonly rootMargin = '0px';
    readonly thresholds = [0];
    private callback: IntersectionObserverCallback;

    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback;
    }
    observe(target: Element) {
      this.callback(
        [
          {
            isIntersecting: true,
            intersectionRatio: 1,
            target,
            boundingClientRect: target.getBoundingClientRect(),
            intersectionRect: target.getBoundingClientRect(),
            rootBounds: null,
            time: Date.now(),
          },
        ],
        this
      );
    }
    unobserve() {}
    disconnect() {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  globalThis.IntersectionObserver = MockIntersectionObserver;
}

// Default offline-safe mock for live book APIs in jsdom tests
globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
  const url = String(input);
  if (url.includes('googleapis.com/books')) {
    const q = new URL(url).searchParams.get('q') ?? '';
    const isArt = q.toLowerCase().includes('art of war');
    return new Response(
      JSON.stringify({
        items: [
          {
            id: isArt ? 'gb-art' : 'gb-atomic',
            volumeInfo: {
              title: isArt ? 'The Art of War' : 'Atomic Habits',
              authors: [isArt ? 'Sun Tzu' : 'James Clear'],
              description: isArt
                ? 'Classic treatise on strategy and focus.'
                : 'Practical guide to building good habits.',
              categories: [isArt ? 'Classics' : 'Self-Growth'],
              previewLink: 'https://books.google.co.in/books?id=demo',
              industryIdentifiers: [
                { type: 'ISBN_13', identifier: isArt ? '9781590302255' : '9780735211292' },
              ],
            },
            saleInfo: isArt
              ? { saleability: 'FREE' }
              : {
                  saleability: 'FOR_SALE',
                  listPrice: { amount: 399, currencyCode: 'INR' },
                  buyLink: 'https://books.google.co.in/buy/demo',
                },
            accessInfo: isArt ? { webReaderLink: 'https://books.google.co.in/read/demo' } : {},
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }
  if (url.includes('openlibrary.org/search.json')) {
    return new Response(
      JSON.stringify({
        docs: [
          {
            key: '/works/OL123W',
            title: 'Example Regency Novel',
            author_name: ['Jane Austen'],
            isbn: ['9780141439518'],
            ebook_access: 'public',
            first_publish_year: 1813,
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }
  if (url.includes('gutendex.com/books')) {
    const q = new URL(url).searchParams.get('search') ?? '';
    const isArt = q.toLowerCase().includes('art of war');
    return new Response(
      JSON.stringify({
        results: [
          {
            id: isArt ? 132 : 1342,
            title: isArt ? 'The Art of War' : 'Example Regency Novel',
            authors: [{ name: isArt ? 'Tzu, Sun' : 'Austen, Jane' }],
            subjects: ['Classic Literature'],
            formats: {
              'text/html': `https://www.gutenberg.org/ebooks/${isArt ? 132 : 1342}.html.images`,
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }
  return new Response('{}', { status: 404 });
}) as typeof fetch;

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv('VITE_ALLOW_MOCK', 'true');
  resetDataClientForTests();
  resetMockDatabase();
  window.localStorage.clear();
});
