import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  LiquidLayer,
  computeLiquidLevelRatio,
  updateSubmergedElements,
} from '@/components/effects/LiquidLayer';
import { BookFlipReader } from '@/features/library/BookFlipReader';
import { paginateChapters } from '@/features/library/pagination';

describe('Scroll-First UI, LiquidLayer & Book Flip Reader', () => {
  it('computes scroll-driven liquid level ratio from 0.08 to 0.85', () => {
    expect(computeLiquidLevelRatio(0, 2000, 1000)).toBe(0.08);
    expect(computeLiquidLevelRatio(500, 2000, 1000)).toBe(0.465);
    expect(computeLiquidLevelRatio(1000, 2000, 1000)).toBe(0.85);
    expect(computeLiquidLevelRatio(0, 800, 800)).toBe(0.14);
  });

  it('renders 3-wave LiquidLayer with crema, refraction strip, and simplified mode', () => {
    const { container, rerender } = render(
      <LiquidLayer level={0.45} waveAmplitude={12} bubbleCount={20} />
    );
    expect(screen.getByTestId('pour-coffee-layer')).toBeInTheDocument();
    expect(screen.getByTestId('surface-refraction-strip')).toBeInTheDocument();
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(4);
    expect(container.querySelector('path[stroke="var(--cream)"]')).toBeInTheDocument();

    // Simplified flat tint for Reader & Live Reading Rooms
    rerender(<LiquidLayer simplified />);
    expect(screen.queryByTestId('pour-coffee-layer')).not.toBeInTheDocument();
    expect(screen.getByTestId('liquid-layer-simplified')).toBeInTheDocument();

    // Disabled state
    rerender(<LiquidLayer disabled />);
    expect(screen.queryByTestId('liquid-layer-simplified')).not.toBeInTheDocument();
  });

  it('flips submerged element colors and splits headings crossing the waterline', () => {
    const card = document.createElement('div');
    card.setAttribute('data-submerge', '');
    card.getBoundingClientRect = () =>
      ({ top: 500, bottom: 600, height: 100, left: 0, right: 200, width: 200 }) as DOMRect;

    const above = document.createElement('div');
    above.setAttribute('data-submerge', '');
    above.getBoundingClientRect = () =>
      ({ top: 100, bottom: 200, height: 100, left: 0, right: 200, width: 200 }) as DOMRect;

    const heading = document.createElement('h2');
    heading.setAttribute('data-submerge-split', '');
    heading.getBoundingClientRect = () =>
      ({ top: 380, bottom: 420, height: 40, left: 0, right: 200, width: 200 }) as DOMRect;

    document.body.append(card, above, heading);

    updateSubmergedElements(400);

    expect(card.dataset.submerged).toBe('true');
    expect(above.dataset.submerged).toBe('false');
    expect(heading.dataset.crossing).toBe('true');
    expect(heading.style.getPropertyValue('--split-y')).toBe('50.0%');

    card.remove();
    above.remove();
    heading.remove();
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
