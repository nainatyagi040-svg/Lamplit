import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { BookChapter, ReaderPreferences } from '@/types/domain';
import { paginateChapters } from './pagination';

interface BookFlipReaderProps {
  chapters: BookChapter[];
  prefs: ReaderPreferences;
  currentChapterIndex: number;
  onPageChange: (chapterIndex: number, progressPercent: number) => void;
}

export function BookFlipReader({
  chapters,
  prefs,
  currentChapterIndex,
  onPageChange,
}: BookFlipReaderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerStartX = useRef<number | null>(null);

  const [size, setSize] = useState({ width: 760, height: 480 });
  const [pageCursor, setPageCursor] = useState(0);
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);

  const isDesktopSpread = size.width >= 768;
  const stepSize = isDesktopSpread ? 2 : 1;

  // Recompute pagination on container resize
  useEffect(() => {
    if (!containerRef.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0) {
        setSize({
          width: Math.round(rect.width),
          height: Math.max(420, Math.round(rect.height)),
        });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const pages = useMemo(() => {
    const singlePageWidth = isDesktopSpread ? Math.floor(size.width / 2) : size.width;
    return paginateChapters(chapters, {
      fontSize: prefs.fontSize,
      lineHeight: prefs.lineHeight,
      pageWidth: singlePageWidth,
      pageHeight: 460,
    });
  }, [chapters, isDesktopSpread, prefs.fontSize, prefs.lineHeight, size.width]);

  // Sync cursor when user selects a chapter from dropdown or bookmark
  useEffect(() => {
    const idx = pages.findIndex((p) => p.chapterIndex === currentChapterIndex);
    if (idx >= 0) {
      const aligned = isDesktopSpread ? idx - (idx % 2) : idx;
      setPageCursor(aligned);
    }
  }, [currentChapterIndex, isDesktopSpread, pages]);

  const safeCursor = Math.min(pageCursor, Math.max(0, pages.length - 1));
  const leftPage = pages[safeCursor];
  const rightPage = isDesktopSpread ? pages[safeCursor + 1] ?? null : null;

  const triggerTurn = (nextCursor: number, dir: 'next' | 'prev') => {
    const bounded = Math.max(0, Math.min(pages.length - 1, nextCursor));
    const aligned = isDesktopSpread ? bounded - (bounded % 2) : bounded;
    if (aligned === safeCursor) return;
    setFlipDirection(dir);
    setPageCursor(aligned);
    const activePage = pages[aligned];
    const maxReachable = Math.min(pages.length, aligned + stepSize);
    const progress = maxReachable === pages.length
      ? 100
      : Math.min(99, Math.round((maxReachable / Math.max(1, pages.length)) * 100));
    onPageChange(activePage.chapterIndex, progress);
    setTimeout(() => setFlipDirection(null), 320);
  };

  const handleNext = () => triggerTurn(safeCursor + stepSize, 'next');
  const handlePrev = () => triggerTurn(safeCursor - stepSize, 'prev');

  // Keyboard arrow navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    const delta = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (delta < -40) handleNext();
    else if (delta > 40) handlePrev();
  };

  return (
    <div
      ref={containerRef}
      data-reader-theme={prefs.theme}
      className="rounded-xl border bg-reader-bg text-reader-fg p-4 md:p-6 space-y-4 select-none"
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        role="region"
        aria-label="Book spread reader (use Left and Right arrow keys or swipe to turn pages)"
        className={cn(
          'lamplit-book-perspective grid gap-4 min-h-[440px]',
          isDesktopSpread ? 'grid-cols-2' : 'grid-cols-1'
        )}
      >
        {/* Left (or single mobile) Page */}
        <article
          onClick={isDesktopSpread ? handlePrev : undefined}
          className={cn(
            'lamplit-book-leaf rounded-lg border border-border/60 bg-reader-bg p-6 md:p-8 flex flex-col justify-between shadow-sm',
            isDesktopSpread && safeCursor > 0 && 'cursor-pointer',
            flipDirection === 'prev' && '[transform:rotateY(-8deg)] opacity-90'
          )}
        >
          <div className="space-y-4">
            <p className="text-xs uppercase tracking-wider text-reader-muted font-medium">
              {leftPage?.chapterTitle}
            </p>
            <div
              className="font-serif whitespace-pre-line"
              style={{ fontSize: `${prefs.fontSize}px`, lineHeight: prefs.lineHeight }}
            >
              {leftPage?.content}
            </div>
          </div>
          <p className="text-xs text-reader-muted pt-4">
            Page {safeCursor + 1} of {pages.length}
          </p>
        </article>

        {/* Right Page (Desktop 2-Page Spread) */}
        {isDesktopSpread && (
          <article
            onClick={rightPage ? handleNext : undefined}
            className={cn(
              'lamplit-book-leaf rounded-lg border border-border/60 bg-reader-bg p-6 md:p-8 flex flex-col justify-between shadow-sm',
              rightPage && safeCursor + 2 < pages.length && 'cursor-pointer',
              flipDirection === 'next' && '[transform:rotateY(8deg)] opacity-90'
            )}
          >
            {rightPage ? (
              <>
                <div className="space-y-4">
                  <p className="text-xs uppercase tracking-wider text-reader-muted font-medium">
                    {rightPage.chapterTitle}
                  </p>
                  <div
                    className="font-serif whitespace-pre-line"
                    style={{ fontSize: `${prefs.fontSize}px`, lineHeight: prefs.lineHeight }}
                  >
                    {rightPage.content}
                  </div>
                </div>
                <p className="text-xs text-reader-muted pt-4 text-right">
                  Page {safeCursor + 2} of {pages.length}
                </p>
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-reader-muted italic font-serif">
                End of section
              </div>
            )}
          </article>
        )}
      </div>

      {/* Spread Controls */}
      <div className="flex items-center justify-between border-t border-border/60 pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={safeCursor === 0}
          onClick={handlePrev}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>Previous Page</span>
        </Button>

        <span className="text-xs text-reader-muted">
          Use arrow keys, click page, or swipe
        </span>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={safeCursor + stepSize >= pages.length}
          onClick={handleNext}
        >
          <span>Next Page</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
