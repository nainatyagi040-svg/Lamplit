import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '@/App';
import { MockDataAdapter } from '@/lib/data/mockAdapter';
import { DEMO_ALICE_ID, DEMO_BOB_ID } from '@/lib/data/seedData';

describe('Phase 2 Digital Library: Catalogue, Reader, Notes & Bookshelf', () => {
  it('enforces private notes per user and filters catalogue accurately', async () => {
    const client = new MockDataAdapter({ isolatedSession: true });
    const books = await client.listBooks({ search: 'Frankenstein' });
    expect(books).toHaveLength(1);
    expect(books[0].title).toContain('Frankenstein');

    const resources = await client.listBooks({ onlyStudentResources: true });
    expect(resources).toHaveLength(1);
    expect(resources[0].isStudentResource).toBe(true);

    // Alice saves a private note; Bob must NOT see it
    await client.saveNote(DEMO_ALICE_ID, {
      bookId: books[0].id,
      chapterIndex: 0,
      highlightText: 'Arctic expedition',
      noteText: 'Alice private study note',
      isPrivate: true,
    });

    const aliceNotes = await client.listNotes(DEMO_ALICE_ID, books[0].id);
    const bobNotes = await client.listNotes(DEMO_BOB_ID, books[0].id);
    expect(aliceNotes).toHaveLength(1);
    expect(bobNotes).toHaveLength(0);
  });

  it('renders Explore Library, navigates to Reader, and adds a bookmark', async () => {
    window.history.pushState({}, '', '/library');
    render(<App />);

    // Sign in as Alice first
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Alice \(Reader\)/i }));
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByRole('heading', { name: /Explore Library/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Pride and Prejudice' })).toBeInTheDocument();

    // Filter search
    await user.type(screen.getByLabelText(/Search library/i), 'Art of War');
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Pride and Prejudice' })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'The Art of War' })).toBeInTheDocument();
    });

    // Open Reader
    await user.click(screen.getByRole('link', { name: /^Read$/i }));
    expect(
      await screen.findByRole('heading', { name: /Chapter I — Laying Plans/i })
    ).toBeInTheDocument();

    // Add Bookmark
    await user.click(screen.getByRole('tab', { name: /Bookmarks/i }));
    await user.type(screen.getByLabelText(/Bookmark Label/i), 'Key Strategy Note');
    await user.click(screen.getByRole('button', { name: /Add/i }));

    expect(await screen.findByText('Key Strategy Note')).toBeInTheDocument();
  });
});
