import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  PourCoffeeBackground,
  computeCoffeeFillPercent,
} from '@/components/effects/PourCoffeeBackground';
import { BookFlipReader } from '@/features/library/BookFlipReader';
import { paginateChapters } from '@/features/library/pagination';

describe('Scroll-First UI, Pour-Coffee Effect & Book Flip Reader', () => {
  it('computes scroll-driven coffee fill percentage cleanly from 8% to 88%', () => {
    expect(computeCoffeeFillPercent(0, 2000, 1000)).toBe(8);
    expect(computeCoffeeFillPercent(500, 2000, 1000)).toBe(48);
    expect(computeCoffeeFillPercent(1000, 2000, 1000)).toBe(88);
    expect(computeCoffeeFillPercent(0, 800, 800)).toBe(12);
  });

  it('renders PourCoffeeBackground with 3 layered waves and crema unless disabled', () => {
    const { container, rerender } = render(<PourCoffeeBackground />);
    expect(screen.getByTestId('pour-coffee-layer')).toBeInTheDocument();
    expect(container.querySelectorAll('svg')).toHaveLength(3);
    expect(container.querySelector('path[stroke="var(--cream)"]')).toBeInTheDocument();

    rerender(<PourCoffeeBackground disabled />);
    expect(screen.queryByTestId('pour-coffee-layer')).not.toBeInTheDocument();
  });

  it('paginates book text dynamically when fontSize changes', () => {
    const longText = Array.from({ length: 80 }, (_, i) => `Sentence number ${i + 1} for study.`).join(' ');
    const chapters = [{ index: 0, title: 'Chapter 1', content: longText }];

    const compactPages = paginateChapters(chapters, {
      fontSize: 16,
      lineHeight: 1.5,
      pageWidth: 420,
      pageHeight: 460,
    });
    const largePages = paginateChapters(chapters, {
      fontSize: 24,
      lineHeight: 2.0,
      pageWidth: 420,
      pageHeight: 460,
    });

    expect(largePages.length).toBeGreaterThan(compactPages.length);
  });

  it('turns pages in BookFlipReader via Next Page button and ArrowRight key', async () => {
    const longText = Array.from({ length: 90 }, (_, i) => `Reading passage word ${i + 1} here.`).join(' ');
    const chapters = [
      { index: 0, title: 'Chapter 1', content: longText },
      { index: 1, title: 'Chapter 2', content: longText },
    ];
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
    expect(screen.getByText(/Page 1 of/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Next Page/i }));
    expect(lastProgress).toBeGreaterThan(0);

    await user.keyboard('{ArrowRight}');
    expect(lastProgress).toBeGreaterThan(0);
  });
});
