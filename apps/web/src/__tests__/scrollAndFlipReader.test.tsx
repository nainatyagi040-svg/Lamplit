import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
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
import { FOOTER_QUOTES } from '@/data/quotes';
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

  it('picks a different short quote index across page loads even with the same random value', async () => {
    expect(FOOTER_QUOTES).toHaveLength(30);
    expect(FOOTER_QUOTES.every(({ text, author }) => text.length <= 100 && author.trim())).toBe(true);
    const key = 'lamplit_last_quote_idx';
    let storedIndex: string | null = null;
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => storedIndex);
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation((_, value) => { storedIndex = value; });

    try {
      vi.resetModules();
      const firstLoad = await import('@/data/quotes');
      expect(firstLoad.pickRandomQuote()).toEqual(FOOTER_QUOTES[0]);
      expect(write).toHaveBeenLastCalledWith(key, '0');

      vi.resetModules();
      const secondLoad = await import('@/data/quotes');
      expect(secondLoad.pickRandomQuote()).toEqual(FOOTER_QUOTES[1]);
      expect(write).toHaveBeenLastCalledWith(key, '1');
      expect(read).toHaveBeenCalledWith(key);
    } finally {
      random.mockRestore();
      read.mockRestore();
      write.mockRestore();
    }
  });

  it('picks safely when accessing localStorage throws', async () => {
    const storage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      vi.resetModules();
      const { pickRandomQuote } = await import('@/data/quotes');
      expect(pickRandomQuote()).toEqual(FOOTER_QUOTES[0]);
      expect(pickRandomQuote()).toEqual(FOOTER_QUOTES[1]);
    } finally {
      storage.mockRestore();
      random.mockRestore();
    }
  });

  it('renders the same quote that was saved by the first StrictMode render', () => {
    const key = 'lamplit_last_quote_idx';
    localStorage.setItem(key, '0');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      const { unmount } = render(<StrictMode><FooterQuote /></StrictMode>);
      expect(screen.getByTestId('footer-quote')).toHaveTextContent(FOOTER_QUOTES[1].text);
      unmount();
      render(<StrictMode><FooterQuote /></StrictMode>);
      expect(screen.getByTestId('footer-quote')).toHaveTextContent(FOOTER_QUOTES[1].text);
      expect(write.mock.calls.filter(([storageKey]) => storageKey === key)).toEqual([[key, '1']]);
    } finally {
      write.mockRestore();
      random.mockRestore();
      localStorage.removeItem(key);
    }
  });

  it('starts the footer reveal at 60% visibility using a shared writing duration', () => {
    let notify: IntersectionObserverCallback | undefined;
    const observe = vi.fn();
    const disconnect = vi.fn();
    const observer = { observe, disconnect } as unknown as IntersectionObserver;
    const createObserver = vi.fn(function (callback: IntersectionObserverCallback) {
      notify = callback;
      return observer;
    });
    vi.stubGlobal('IntersectionObserver', createObserver);
    try {
      render(<FooterQuote />);
      const footer = screen.getByTestId('footer-quote');
      const quote = footer.querySelector('.footer-quote')!;
      expect(createObserver).toHaveBeenCalledWith(expect.any(Function), { threshold: 0.6 });
      expect(observe).toHaveBeenCalledWith(footer);
      expect(quote).toHaveClass('lamplit-handwrite-footer');

      const intersect = (intersectionRatio: number) => act(() => {
        notify?.([{ isIntersecting: true, intersectionRatio } as IntersectionObserverEntry], observer);
      });
      intersect(0.59);
      expect(quote).toHaveClass('lamplit-handwrite-footer');
      intersect(0.6);
      expect(quote).toHaveClass('lamplit-handwrite-footer-active');
      expect(footer.querySelector('.lamplit-pen-nib-footer-active')).toBeInTheDocument();
      expect(footer.querySelector('.lamplit-footer-author-active')).toBeInTheDocument();
      const length = (quote.textContent ?? '').length - 2; // Exclude quotation marks.
      expect(footer.style.getPropertyValue('--write-duration')).toBe(`${Math.min(12000, Math.max(7000, 90 * length))}ms`);
      expect(disconnect).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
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
