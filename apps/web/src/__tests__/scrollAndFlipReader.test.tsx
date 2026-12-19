import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  BackgroundAudioPlayer,
  dispatchRoomAudioMode,
} from '@/components/audio/BackgroundAudioPlayer';
import {
  CoffeePour,
  computeTaperedStreamWidths,
  computeTargetSurfaceY,
  easeOutCubic,
} from '@/components/effects/CoffeePour';
import { FooterQuote } from '@/components/layout/FooterQuote';
import { FOOTER_QUOTES, pickRandomQuote } from '@/data/quotes';
import { BookCover, resolveBookCoverUrl } from '@/features/library/BookCover';
import { BookFlipReader } from '@/features/library/BookFlipReader';
import { paginateChapters } from '@/features/library/pagination';

describe('Scroll-First UI, CoffeePour Full Fill, Calligraphy Quotes & Book Flip Reader', () => {
  it('fills 100% of viewport with 60px overshoot at scroll bottom and >=35% on short pages', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);

    // Tall page scrolled to bottom (progress = 1) -> surfaceY = -60 (zero cream gap at top)
    expect(computeTargetSurfaceY(1000, 2000, 1000)).toBeCloseTo(-60, 5);
    // Short page that barely scrolls -> at least 35% of viewport filled
    expect(computeTargetSurfaceY(0, 1000, 1000)).toBe(650);

    const calm = computeTaperedStreamWidths(0, 1);
    expect(calm.spoutWidth).toBe(10);
    expect(calm.neckWidth).toBe(6);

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
  });

  it('picks from the exact 10 footer quotes without repeating back-to-back', () => {
    expect(FOOTER_QUOTES).toHaveLength(10);
    const first = pickRandomQuote();
    const second = pickRandomQuote();
    expect(FOOTER_QUOTES.some((q) => q.text === first.text && q.author === first.author)).toBe(true);
    expect(second.text).not.toBe(first.text);

    render(<FooterQuote />);
    expect(screen.getByTestId('footer-quote')).toBeInTheDocument();
  });

  it('renders real Gutenberg/OpenLibrary cover images and falls back on error', () => {
    expect(resolveBookCoverUrl(null, '9780141439518')).toBe(
      'https://covers.openlibrary.org/b/isbn/9780141439518-L.jpg?default=false'
    );

    render(
      <BookCover
        title="Example Regency Novel"
        author="Jane Austen"
        coverCandidates={[
          'https://books.google.com/cover1.jpg',
          'https://covers.openlibrary.org/b/id/99-L.jpg?default=false',
        ]}
        coverUrl="https://books.google.com/cover1.jpg"
      />
    );

    const img = screen.getByAltText('Cover of Example Regency Novel') as HTMLImageElement;
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img.src).toContain('cover1.jpg');

    // First candidate reports < 60px placeholder -> advances to Open Library fallback
    Object.defineProperty(img, 'naturalWidth', { value: 30, configurable: true });
    Object.defineProperty(img, 'naturalHeight', { value: 30, configurable: true });
    fireEvent.load(img);

    const nextImg = screen.getByAltText('Cover of Example Regency Novel') as HTMLImageElement;
    expect(nextImg.src).toContain('covers.openlibrary.org/b/id/99-L.jpg');

    // Second candidate errors -> falls back to generated LAMPLIT cover
    fireEvent.error(nextImg);
    expect(screen.queryByAltText('Cover of Example Regency Novel')).not.toBeInTheDocument();
    expect(screen.getByText('Example Regency Novel')).toBeInTheDocument();
  });

  it('controls BackgroundAudioPlayer, displays steaming cup icon, and pauses in Silent Rooms', async () => {
    render(<BackgroundAudioPlayer />);
    expect(screen.getByTestId('steaming-coffee-cup')).toBeInTheDocument();
    const toggleBtn = screen.getByRole('button', { name: /ambient reading music/i });

    const user = userEvent.setup();
    await user.click(toggleBtn);
    expect(
      await screen.findByRole('button', { name: /Pause ambient reading music/i })
    ).toBeInTheDocument();

    act(() => {
      dispatchRoomAudioMode('silent');
    });
    expect(
      await screen.findByRole('button', { name: /Ambient music paused in Silent Room/i })
    ).toBeInTheDocument();

    act(() => {
      dispatchRoomAudioMode(null);
    });
    expect(
      await screen.findByRole('button', { name: /Pause ambient reading music/i })
    ).toBeInTheDocument();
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
