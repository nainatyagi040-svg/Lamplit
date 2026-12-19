import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { getPageQuote } from '@/data/quotes';
import { cn } from '@/lib/utils';

export function FooterQuote() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [quote] = useState(getPageQuote);
  const [revealed, setRevealed] = useState(() => typeof IntersectionObserver === 'undefined');
  const writeDuration = Math.min(12_000, Math.max(7_000, quote.text.length * 90));

  useEffect(() => {
    if (revealed || !containerRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.6)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.6 }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [revealed]);

  return (
    <div
      ref={containerRef}
      data-testid="footer-quote"
      className="relative min-w-0 max-w-[520px] py-1"
      style={{ '--write-duration': `${writeDuration}ms` } as CSSProperties}
    >
      {/* Faint warm candlelight glow behind text in dark mode */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 hidden dark:block opacity-60 blur-xl"
        style={{
          background:
            'radial-gradient(ellipse at 40% 50%, rgba(201, 149, 90, 0.14) 0%, transparent 72%)',
        }}
      />

      <div className="relative inline-block">
        <p
          className={cn(
            'footer-quote break-words text-[17px] md:text-[22px] text-cream',
            revealed ? 'lamplit-handwrite-footer-active' : 'lamplit-handwrite-footer'
          )}
        >
          “{quote.text}”
        </p>
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-cream shadow-[0_0_8px_rgba(250,245,236,0.9)]',
            revealed ? 'lamplit-pen-nib-footer-active' : 'lamplit-pen-nib-footer'
          )}
        />
      </div>

      <p
        className={cn(
          'mt-1.5 flex items-center gap-2 font-sans text-[11px] uppercase tracking-[0.12em] text-cream',
          revealed ? 'lamplit-footer-author-active' : 'lamplit-footer-author'
        )}
      >
        <span className="inline-block h-px w-5 bg-cream/60" aria-hidden="true" />
        <span>{quote.author}</span>
      </p>
    </div>
  );
}
