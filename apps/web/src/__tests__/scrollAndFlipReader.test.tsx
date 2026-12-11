import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  BackgroundAudioPlayer,
  dispatchRoomAudioMode,
} from '@/components/audio/BackgroundAudioPlayer';
import { CoffeePour, computeTaperedStreamWidths } from '@/components/effects/CoffeePour';
import {
  LiquidLayer,
  computeLiquidLevelRatio,
  updateSubmergedElements,
} from '@/components/effects/LiquidLayer';
import { BookCover, resolveBookCoverUrl } from '@/features/library/BookCover';
import { BookFlipReader } from '@/features/library/BookFlipReader';
import { paginateChapters } from '@/features/library/pagination';

describe('Scroll-First UI, CoffeePour, BookCover, Audio & Book Flip Reader', () => {
  it('computes scroll-driven liquid level and tapered stream widths cleanly', () => {
    expect(computeLiquidLevelRatio(0, 2000, 1000)).toBe(0.08);
    expect(computeLiquidLevelRatio(1000, 2000, 1000)).toBe(0.85);

    const calm = computeTaperedStreamWidths(0, 1);
    expect(calm.spoutWidth).toBe(10);
    expect(calm.neckWidth).toBe(6);
    expect(calm.spoutWidth).toBeGreaterThan(calm.neckWidth);

    const fast = computeTaperedStreamWidths(1, 1);
    expect(fast.spoutWidth).toBe(14);
    expect(fast.neckWidth).toBe(8);
  });

  it('renders CoffeePour with tilted ceramic pot source on Dashboard and calmLiquidOnly elsewhere', () => {
    const { rerender } = render(<CoffeePour />);
    expect(screen.getByTestId('coffee-pour-layer')).toBeInTheDocument();
    expect(screen.getByTestId('coffee-pot-source')).toBeInTheDocument();

    rerender(<CoffeePour calmLiquidOnly />);
    expect(screen.getByTestId('coffee-pour-layer')).toBeInTheDocument();
    expect(screen.queryByTestId('coffee-pot-source')).not.toBeInTheDocument();

    rerender(<CoffeePour simplified />);
    expect(screen.queryByTestId('coffee-pour-layer')).not.toBeInTheDocument();
    expect(screen.getByTestId('coffee-pour-simplified')).toBeInTheDocument();

    rerender(<CoffeePour disabled />);
    expect(screen.queryByTestId('coffee-pour-simplified')).not.toBeInTheDocument();
  });

  it('renders LiquidLayer and flips submerged elements & split headings', () => {
    render(<LiquidLayer level={0.45} waveAmplitude={12} bubbleCount={20} />);
    expect(screen.getByTestId('pour-coffee-layer')).toBeInTheDocument();

    const card = document.createElement('div');
    card.setAttribute('data-submerge', '');
    card.getBoundingClientRect = () =>
      ({ top: 500, bottom: 600, height: 100, left: 0, right: 200, width: 200 }) as DOMRect;

    const heading = document.createElement('h2');
    heading.setAttribute('data-submerge-split', '');
    heading.getBoundingClientRect = () =>
      ({ top: 380, bottom: 420, height: 40, left: 0, right: 200, width: 200 }) as DOMRect;

    document.body.append(card, heading);
    updateSubmergedElements(400);

    expect(card.dataset.submerged).toBe('true');
    expect(heading.dataset.crossing).toBe('true');
    expect(heading.style.getPropertyValue('--split-y')).toBe('50.0%');

    card.remove();
    heading.remove();
  });

  it('renders real Gutenberg/OpenLibrary cover images and falls back on error', () => {
    expect(resolveBookCoverUrl(null, '9780141439518')).toBe(
      'https://covers.openlibrary.org/b/isbn/9780141439518-L.jpg?default=false'
    );

    render(
      <BookCover
        title="Pride and Prejudice"
        author="Jane Austen"
        coverUrl="https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg"
      />
    );

    const img = screen.getByAltText('Cover of Pride and Prejudice');
    expect(img).toHaveAttribute('loading', 'lazy');
    fireEvent.error(img);
    expect(screen.queryByAltText('Cover of Pride and Prejudice')).not.toBeInTheDocument();
    expect(screen.getByText('Pride and Prejudice')).toBeInTheDocument();
  });

  it('controls BackgroundAudioPlayer, displays steaming cup icon, and pauses in Silent Rooms', async () => {
    render(<BackgroundAudioPlayer />);
    expect(screen.getByTestId('steaming-coffee-cup')).toBeInTheDocument();
    const toggleBtn = screen.getByRole('button', { name: /ambient reading music/i });
    expect(toggleBtn).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(toggleBtn);
    expect(await screen.findByRole('button', { name: /Pause ambient reading music/i })).toBeInTheDocument();

    act(() => {
      dispatchRoomAudioMode('silent');
    });
    expect(
      await screen.findByRole('button', { name: /Ambient music paused in Silent Room/i })
    ).toBeInTheDocument();

    act(() => {
      dispatchRoomAudioMode(null);
    });
    expect(await screen.findByRole('button', { name: /Pause ambient reading music/i })).toBeInTheDocument();
  });

  it('paginates book text dynamically and turns pages in BookFlipReader', async () => {
    const longText = Array.from({ length: 90 }, (_, i) => `Reading passage word ${i + 1} here.`).join(' ');
    const chapters = [
      { index: 0, title: 'Chapter 1', content: longText },
      { index: 1, title: 'Chapter 2', content: longText },
    ];
    expect(
      paginateChapters(chapters, { fontSize: 24, lineHeight: 2, pageWidth: 420, pageHeight: 460 })
        .length
    ).toBeGreaterThan(
      paginateChapters(chapters, { fontSize: 16, lineHeight: 1.5, pageWidth: 420, pageHeight: 460 })
        .length
    );

    let lastProgress = 0;
    render(
      <BookFlipReader
        chapters={chapters}
        prefs={{ fontSize: 18, lineHeight: 1.7, theme: 'sepia' }}
        currentChapterIndex={0}
        onPageChange={(_ch, pct) => {
          lastProgress = pct;
        }}
      />
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Next Page/i }));
    expect(lastProgress).toBeGreaterThan(0);

    await user.keyboard('{ArrowRight}');
    expect(lastProgress).toBeGreaterThan(0);
  });
});
