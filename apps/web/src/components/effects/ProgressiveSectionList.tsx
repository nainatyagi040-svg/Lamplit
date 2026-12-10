import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

interface ProgressiveSectionListProps<T> {
  items: T[];
  initialCount?: number;
  stepCount?: number;
  resetKey?: string;
  className?: string;
  renderItem: (item: T, index: number) => React.ReactNode;
}

export function ProgressiveSectionList<T>({
  items,
  initialCount = 6,
  stepCount = 6,
  resetKey = '',
  className,
  renderItem,
}: ProgressiveSectionListProps<T>) {
  const [visibleCount, setVisibleCount] = useState(initialCount);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(initialCount);
  }, [initialCount, resetKey]);

  const hasMore = visibleCount < items.length;

  useEffect(() => {
    if (!hasMore || !sentinelRef.current || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(items.length, prev + stepCount));
        }
      },
      { rootMargin: '140px' }
    );

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, items.length, stepCount]);

  const sliced = items.slice(0, visibleCount);

  return (
    <div className="space-y-4">
      <div className={className}>{sliced.map((item, idx) => renderItem(item, idx))}</div>
      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setVisibleCount((prev) => Math.min(items.length, prev + stepCount))}
          >
            Load more ({items.length - visibleCount} remaining)
          </Button>
        </div>
      )}
    </div>
  );
}
