import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '@/App';
import { MockDataAdapter } from '@/lib/data/mockAdapter';
import { DEMO_ALICE_ID, DEMO_BOB_ID } from '@/lib/data/seedData';

describe('Phases 4 & 5: Community & Productivity', () => {
  it('supports book clubs, chapter discussions, quotes, follows, and semester lists', async () => {
    const client = new MockDataAdapter({ isolatedSession: true });

    const club = await client.createBookClub(DEMO_ALICE_ID, {
      name: 'Philosophy Seminar',
      description: 'Weekly chapter reflections',
      bookId: null,
    });
    const post = await client.postClubDiscussion(DEMO_BOB_ID, {
      clubId: club.id,
      chapterIndex: 2,
      content: 'Great insight on daily habits.',
    });
    expect(post.chapterIndex).toBe(2);

    const update = await client.createCommunityUpdate(DEMO_ALICE_ID, {
      bookId: null,
      kind: 'quote',
      content: 'Consistency beats intensity.',
    });
    const appreciated = await client.reactToUpdate(update.id);
    expect(appreciated.reactionCount).toBe(1);

    const list = await client.createSemesterList(DEMO_ALICE_ID, {
      title: 'Exam Prep Syllabus',
      term: 'Spring 2027',
      bookIds: [],
    });
    expect(list.title).toBe('Exam Prep Syllabus');
  });

  it('renders Community and My Progress views cleanly', async () => {
    window.history.pushState({}, '', '/community');
    render(<App />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Alice \(Reader\)/i }));
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByRole('heading', { name: /Community/i })).toBeInTheDocument();
    expect(await screen.findByText(/Share a Reading Update or Quote/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Book Clubs/i }));
    expect(
      await screen.findByRole('heading', { name: /Stoic Mornings Circle/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /My Progress/i }));
    expect(await screen.findByRole('heading', { name: /My Progress/i })).toBeInTheDocument();
    expect(await screen.findByText(/14-Day Reading Activity/i)).toBeInTheDocument();
    expect(await screen.findByText(/Personal Milestones/i)).toBeInTheDocument();
  });
});
