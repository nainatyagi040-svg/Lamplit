import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '@/App';
import { MockDataAdapter } from '@/lib/data/mockAdapter';
import { DEMO_ALICE_ID, DEMO_BOB_ID } from '@/lib/data/seedData';
import {
  formatBookPrice,
  isTrulyFreeBook,
  mergeBookResults,
  normalizeGoogleThumbnail,
  searchBooksLive,
} from '@/lib/librarySearch';

describe('Phase 2 & Part 4 Digital Library: Live Search, Merge, Reader & Bookshelf', () => {
  it('enforces private notes per user and merges multi-API book results by ISBN/title', async () => {
    const client = new MockDataAdapter({ isolatedSession: true });
    const books = await client.listBooks({ search: 'Frankenstein' });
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
        title: 'Pride and Prejudice',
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
        title: 'Pride and Prejudice',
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

  it('renders live Explore Library search, opens Details, adds to My Books, and uses Flip Reader', async () => {
    window.history.pushState({}, '', '/library');
    render(<App />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Alice \(Reader\)/i }));
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByRole('heading', { name: /Explore Library/i })).toBeInTheDocument();
    const librarySection = document.getElementById('library')!;
    expect(
      within(librarySection).getByText(/Search any book\. See where to read it free or what it costs\./i)
    ).toBeInTheDocument();

    // Live debounced search for "The Art of War"
    await user.type(within(librarySection).getByLabelText(/Search library/i), 'The Art of War');
    await waitFor(() => {
      expect(
        within(librarySection).getAllByRole('heading', { name: 'The Art of War' }).length
      ).toBeGreaterThan(0);
    });

    // Open Details modal and Add to My Books
    const detailsBtns = within(librarySection).getAllByRole('button', { name: /^Details$/i });
    await user.click(detailsBtns[0]);
    expect(await screen.findByText(/Where to Buy/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Check price on Amazon\.in/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add to My Books/i }));
    expect(await screen.findByRole('button', { name: /Added to My Books/i })).toBeInTheDocument();

    // Close dialog and open internal Reader from My Books
    await user.click(screen.getByRole('button', { name: /Close dialog/i }));
    const myBooksSection = document.getElementById('my-books')!;
    const readerLinks = within(myBooksSection).getAllByRole('link', { name: /Open Reader/i });
    await user.click(readerLinks[0]);

    expect(
      await screen.findByRole('region', { name: /Book spread reader/i })
    ).toBeInTheDocument();

    // Add Bookmark in Reader
    await user.click(screen.getByRole('tab', { name: /Bookmarks/i }));
    await user.type(screen.getByLabelText(/Bookmark Label/i), 'Key Strategy Note');
    await user.click(screen.getByRole('button', { name: /Add/i }));

    expect(await screen.findByText('Key Strategy Note')).toBeInTheDocument();
  });
});
