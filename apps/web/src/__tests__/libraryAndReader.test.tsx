import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { bookTextStats, isReadable } from '@/lib/bookText';
import { MockDataAdapter } from '@/lib/data/mockAdapter';
import { createInitialSeedState, DEMO_ADMIN_ID, DEMO_ALICE_ID, DEMO_BOB_ID } from '@/lib/data/seedData';
import {
  formatBookPrice,
  isTrulyFreeBook,
  mergeBookResults,
  normalizeGoogleThumbnail,
  searchBooksLive,
} from '@/lib/librarySearch';

function importTestBook(client: MockDataAdapter) {
  return client.importBook(DEMO_ADMIN_ID, {
    title: 'Test Catalogue Novel',
    author: 'Example Author',
    description: 'Reader integration test.',
    categorySlug: 'classics',
    sourceUrl: null,
    license: 'Public Domain',
    isStudentResource: false,
    contentText: Array.from({ length: 5 }, (_, index) =>
      `Chapter ${index + 1}\n${'Test paragraph for reader verification. '.repeat(800)}`
    ).join('\n'),
  });
}

describe('Phase 2 & Part 4 Digital Library: Live Search, Merge, Reader & Bookshelf', () => {
  it('enforces private notes per user and merges multi-API book results by ISBN/title', async () => {
    const client = new MockDataAdapter({ isolatedSession: true });
    await importTestBook(client);
    const books = await client.listBooks({ search: 'Test Catalogue Novel' });
    expect(books).toHaveLength(1);

    // Alice saves a private note; Bob must NOT see it
    await client.saveNote(DEMO_ALICE_ID, {
      bookId: books[0].id,
      chapterIndex: 0,
      highlightText: 'Arctic expedition',
      noteText: 'Alice private study note',
      isPrivate: true,
    });
    expect(await client.listNotes(DEMO_ALICE_ID, books[0].id)).toHaveLength(1);
    expect(await client.listNotes(DEMO_BOB_ID, books[0].id)).toHaveLength(0);

    // Merge deduplication test
    const merged = mergeBookResults([
      {
        id: 'gb:1',
        title: 'Example Regency Novel',
        authors: ['Jane Austen'],
        description: 'A novel of manners.',
        category: 'Classics',
        coverUrl: null,
        isbn: '9780141439518',
        availability: 'paid',
        priceAmount: 299,
        priceCurrency: 'INR',
        sources: [{ provider: 'Google Books', availability: 'paid', label: '₹299' }],
      },
      {
        id: 'ol:1',
        title: 'Example Regency Novel',
        authors: ['Jane Austen'],
        description: '',
        category: 'Open Library',
        coverUrl: 'https://covers.openlibrary.org/b/id/1-L.jpg?default=false',
        isbn: '978-0-14-143951-8',
        availability: 'free',
        freeSourceName: 'Open Library',
        readLink: 'https://openlibrary.org/works/OL1W',
        sources: [
          {
            provider: 'Open Library',
            availability: 'free',
            label: 'Free',
            ebookAccess: 'public',
            readLink: 'https://openlibrary.org/works/OL1W',
          },
        ],
      },
    ]);

    expect(merged).toHaveLength(1);
    expect(merged[0].availability).toBe('free');
    expect(isTrulyFreeBook(merged[0])).toBe(true);
    expect(merged[0].sources).toHaveLength(2);
    expect(formatBookPrice(399, 'INR')).toContain('399');

    // Google Books thumbnail normalization strips &edge=curl, forces https & zoom=1
    expect(
      normalizeGoogleThumbnail(
        'http://books.google.com/books/content?id=123&printsec=frontcover&img=1&zoom=5&edge=curl&source=gbs_api'
      )
    ).toBe('https://books.google.com/books/content?id=123&printsec=frontcover&img=1&zoom=1&source=gbs_api');

    // Audit: "The Silent Patient" with no_ebook / borrowable / NOT_FOR_SALE is NEVER labelled free
    const silentMerged = mergeBookResults([
      {
        id: 'ol:/works/OL2000W',
        title: 'The Silent Patient',
        authors: ['Alex Michaelides'],
        description: '',
        category: 'Open Library',
        coverUrl: null,
        isbn: '9781250301697',
        availability: 'borrow',
        readLink: 'https://openlibrary.org/works/OL2000W',
        sources: [
          {
            provider: 'Open Library',
            availability: 'borrow',
            label: 'Borrow free (Open Library account)',
            ebookAccess: 'borrowable',
          },
        ],
      },
      {
        id: 'gb:silent',
        title: 'The Silent Patient',
        authors: ['Alex Michaelides'],
        description: 'Psychological thriller.',
        category: 'Fiction',
        coverUrl: null,
        isbn: '9781250301697',
        availability: 'preview',
        previewLink: 'https://books.google.co.in/books?id=silent',
        sources: [
          {
            provider: 'Google Books',
            availability: 'preview',
            label: 'Preview',
            googleSaleability: 'NOT_FOR_SALE',
          },
        ],
      },
    ]);
    expect(silentMerged).toHaveLength(1);
    expect(silentMerged[0].availability).toBe('borrow');
    expect(isTrulyFreeBook(silentMerged[0])).toBe(false);

    const { results, allFailed } = await searchBooksLive('The Art of War');
    expect(allFailed).toBe(false);
    expect(results.some((r) => r.title === 'The Art of War')).toBe(true);
  });

  it('starts with an empty shelf and adds a full-text book from Explore', async () => {
    const client = new MockDataAdapter({ isolatedSession: true });
    const book = await importTestBook(client);
    expect(bookTextStats(book)).toEqual({ chapterCount: 5, wordCount: 20_000, pageCount: 67 });
    expect(isReadable({
      ...book,
      chapters: [{ ...book.chapters[0], content: book.contentText }],
    })).toBe(false);
    expect(isReadable({
      ...book,
      chapters: [{ ...book.chapters[0], content: book.chapters[0].content.replace('Test ', '') }, ...book.chapters.slice(1)],
    })).toBe(false);
    expect(await client.listBooks()).toEqual([book]);
    expect(await client.getUserBooks(DEMO_ALICE_ID)).toEqual([]);

    window.history.pushState({}, '', '/my-books');
    const scrolledTo = vi.fn(function (this: HTMLElement) {
      return this.id;
    });
    const originalScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrolledTo });
    try {
      await verifyBookshelfNavigation(book.id, book.title, scrolledTo);
    } finally {
      if (originalScroll) {
        Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScroll);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
      }
    }
  });

  it('seeds short samples only in development', () => {
    const { books } = createInitialSeedState();
    expect(books).toHaveLength(4);
    expect(books.every((book) => !isReadable(book))).toBe(true);

    vi.stubEnv('DEV', false);
    vi.stubEnv('PROD', true);
    try {
      const state = createInitialSeedState();
      expect(state.books).toEqual([]);
      expect(state.reviews).toEqual([]);
      expect(state.rooms.every(({ bookId }) => bookId === null)).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  async function verifyBookshelfNavigation(bookId: string, title: string, scrolledTo: ReturnType<typeof vi.fn>) {
    render(<App />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Alice \(Reader\)/i }));
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    const nav = within(await screen.findByRole('navigation', { name: 'Main navigation' }));
    const explore = nav.getByRole('link', { name: 'Explore Library' });
    const myBooks = nav.getByRole('link', { name: 'My Books' });
    expect(myBooks).toHaveAttribute('aria-current', 'page');
    for (const input of ['click', '{Enter}', ' ', 'touch']) {
      const browse = await screen.findByRole('button', { name: 'Browse Library' });
      if (input === 'click') {
        await user.click(browse);
      } else if (input === 'touch') {
        await user.pointer({ keys: '[TouchA]', target: browse });
      } else {
        browse.focus();
        await user.keyboard(input);
      }
      expect(window.location.pathname + window.location.hash).toBe(explore.getAttribute('href'));
      expect(explore).toHaveAttribute('aria-current', 'page');
      expect(scrolledTo).toHaveLastReturnedWith('library');
      await user.click(myBooks);
    }

    await user.click(nav.getByRole('link', { name: 'Dashboard' }));
    await user.click(screen.getByRole('link', { name: 'Scroll down' }));
    expect(scrolledTo).toHaveLastReturnedWith('dashboard-overview');
    await user.click(screen.getByRole('link', { name: 'Join a Reading Room' }));
    expect(nav.getByRole('link', { name: 'Reading Rooms' })).toHaveAttribute('aria-current', 'page');
    await user.click(nav.getByRole('link', { name: 'Community' }));
    expect(scrolledTo).toHaveLastReturnedWith('community');
    await user.click(nav.getByRole('link', { name: 'My Progress' }));
    expect(scrolledTo).toHaveLastReturnedWith('progress');
    await user.click(within(document.getElementById('dashboard')!).getAllByRole('link', { name: 'Explore Library' })[1]);
    expect(explore).toHaveAttribute('aria-current', 'page');

    const library = within(document.getElementById('library')!);
    await user.click(await library.findByRole('link', { name: new RegExp(title) }));
    expect(window.location.pathname).toBe(`/library/${bookId}`);
    await user.click(await screen.findByRole('link', { name: 'Back to Library' }));
    await user.click(await screen.findByRole('button', { name: 'Add to My Books' }));
    expect(await screen.findByRole('button', { name: 'Added to My Books' })).toBeDisabled();

    await user.click(myBooks);
    const shelf = within(document.getElementById('my-books')!);
    expect(await shelf.findByRole('heading', { name: title })).toBeInTheDocument();
    await user.click(shelf.getByRole('link', { name: 'Details' }));
    await user.click(await nav.findByRole('link', { name: 'My Books' }));
    const readerLink = await screen.findByRole('link', { name: 'Open Reader' });
    expect(readerLink).toHaveAttribute('href', `/library/${bookId}/read`);
    await user.click(readerLink);

    expect(await screen.findByRole('region', { name: /Book spread reader/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Bookmarks/i }));
    await user.type(screen.getByLabelText(/Bookmark Label/i), 'Test Bookmark');
    await user.click(screen.getByRole('button', { name: /^Add$/i }));
    expect(await screen.findByText('Test Bookmark')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next Page' }));
    await user.click(screen.getByRole('link', { name: 'Book Details' }));
    await user.click(await screen.findByRole('link', { name: /Continue Reading/ }));
    await user.click(screen.getByRole('button', { name: 'Back to Library' }));
    expect(explore).toHaveAttribute('aria-current', 'page');
  }

  it.each(['/missing-page', '/#missing-section'])('shows a recovery link for %s', async (path) => {
    const client = new MockDataAdapter();
    await client.signIn('alice@lamplit.edu', 'Password123!');
    window.history.pushState({}, '', path);
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to Dashboard' }));
    expect(await screen.findByRole('heading', { name: /Welcome back/ })).toBeInTheDocument();
  });

  it('excludes catalog entries and offers without a reading or purchase link', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      items: [
        { id: 'preview', volumeInfo: { title: 'A Preview', authors: ['A. Writer'], previewLink: 'https://books.google.com/books?id=preview' } },
        { id: 'missing', volumeInfo: { title: 'Missing Full Text', authors: ['A. Writer'] }, saleInfo: { saleability: 'FREE' } },
        {
          id: 'available',
          volumeInfo: { title: 'Available Edition', authors: ['A. Writer'] },
          saleInfo: { saleability: 'FOR_SALE', buyLink: 'https://play.google.com/store/books/details?id=available', retailPrice: { amount: 100 } },
        },
      ],
    })));
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      docs: [{ title: 'Catalog Only', author_name: ['A. Writer'], key: '/works/OL123W', ebook_access: 'no_ebook' }],
    })));
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ results: [] })));
    const { results } = await searchBooksLive('Available Edition');
    expect(results.map(({ title }) => title)).toEqual(['Available Edition']);
  });

  it('searches on Enter and changes price filters without requesting providers again', async () => {
    const client = new MockDataAdapter();
    await client.signIn('alice@lamplit.edu', 'Password123!');
    window.history.pushState({}, '', '/library');
    const fetchSearch = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.hostname === 'www.googleapis.com' && url.searchParams.get('maxResults') === '20') {
        return Response.json({ items: [{
          id: 'available-for-sale',
          volumeInfo: {
            title: 'A Paid Edition', authors: ['A. Writer'], description: 'A paid book for testing.',
            imageLinks: { thumbnail: 'https://books.google.com/books/content?id=available-for-sale' },
          },
          saleInfo: {
            saleability: 'FOR_SALE', buyLink: 'https://play.google.com/store/books/details?id=available-for-sale',
            retailPrice: { amount: 4, currencyCode: 'USD' },
          },
        }] });
      }
      if (url.pathname === '/search.json') {
        return Response.json({ docs: [{
          key: '/works/OL123W', title: 'A Borrowable Edition', author_name: ['B. Writer'],
          ebook_access: 'borrowable', cover_i: 123,
        }] });
      }
      return Response.json({ results: [] });
    });
    const providerCalls = () => fetchSearch.mock.calls.filter(([input]) => {
      const url = new URL(String(input));
      return url.searchParams.get('maxResults') === '20' ||
        url.pathname === '/search.json' || url.hostname === 'gutendex.com';
    });
    vi.stubGlobal('fetch', fetchSearch);

    try {
      render(<App />);
      const input = await screen.findByRole('textbox', { name: 'Search library' });
      const library = within(document.getElementById('library')!);
      fireEvent.change(input, { target: { value: 'xy' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(providerCalls()).toHaveLength(0);
      fireEvent.change(input, { target: { value: 'price filter integration' } });
      expect(providerCalls()).toHaveLength(0);
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(providerCalls()).toHaveLength(3);

      const user = userEvent.setup();
      const group = library.getByRole('group', { name: 'Availability filters' });
      const chips = within(group);
      await user.click(await chips.findByRole('button', { name: 'Under ₹300 (0)' }));
      expect(library.getByText('No books match this price range. Try All or a higher budget.')).toBeInTheDocument();
      await user.click(library.getByRole('button', { name: 'Show All' }));
      expect(chips.getByRole('button', { name: 'All (2)' })).toHaveAttribute('aria-pressed', 'true');
      expect(library.getByText('A Borrowable Edition')).toBeInTheDocument();
      expect(library.getByText('Borrow', { selector: 'div' })).toBeInTheDocument();
      await user.click(chips.getByRole('button', { name: 'Under ₹500 (1)' }));
      expect(library.getByText('A Paid Edition')).toBeInTheDocument();
      expect(library.getByText(/≈₹360/)).toBeInTheDocument();
      expect(library.queryByText('A Borrowable Edition')).not.toBeInTheDocument();
      expect(providerCalls()).toHaveLength(3);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
