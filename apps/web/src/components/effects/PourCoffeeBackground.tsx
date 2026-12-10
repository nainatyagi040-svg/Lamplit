import { useEffect, useRef, useState } from 'react';

export function computeCoffeeFillPercent(
  scrollY: number,
  scrollHeight: number,
  innerHeight: number
): number {
  const maxScroll = Math.max(0, scrollHeight - innerHeight);
  if (maxScroll <= 0) return 12;
  const ratio = Math.min(1, Math.max(0, scrollY / maxScroll));
  // Subtle base presence at 8% rising smoothly up to 88% at full scroll
  return Math.round((8 + ratio * 80) * 10) / 10;
}

export function PourCoffeeBackground({ disabled = false }: { disabled?: boolean }) {
  const [fillPercent, setFillPercent] = useState(12);
  const [reducedMotion, setReducedMotion] = useState(false);
  const rafId = useRef<number | null>(null);

  useEffect(() => {
    if (disabled || typeof window === 'undefined') return;

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const isReduced = mediaQuery?.matches ?? false;
    setReducedMotion(isReduced);

    if (isReduced) {
      setFillPercent(26);
      return;
    }

    const updateFill = () => {
      rafId.current = null;
      const doc = document.documentElement;
      const next = computeCoffeeFillPercent(window.scrollY, doc.scrollHeight, window.innerHeight);
      setFillPercent(next);
    };

    const onScroll = () => {
      if (rafId.current !== null) return;
      rafId.current = window.requestAnimationFrame(updateFill);
    };

    updateFill();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId.current !== null) {
        window.cancelAnimationFrame(rafId.current);
      }
    };
  }, [disabled]);

  if (disabled) {
    return null;
  }

  // translateY(100 - fillPercent)% moves the liquid column cleanly on the GPU
  const translateYPercent = 100 - fillPercent;

  return (
    <div
      data-testid="pour-coffee-layer"
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      <div
        className="absolute inset-x-0 bottom-0 h-[112vh] will-change-transform"
        style={{
          transform: `translate3d(0, ${translateYPercent}%, 0)`,
          transition: reducedMotion ? 'none' : 'transform 140ms linear',
        }}
      >
        {/* Back wave layer (--coffee-dark, slower) */}
        <div
          className={
            reducedMotion
              ? 'absolute -top-10 left-0 w-[200%] h-14 opacity-[0.08]'
              : 'absolute -top-10 left-0 w-[200%] h-14 opacity-[0.08] lamplit-wave-slow'
          }
        >
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <path
              d="M0,48 C150,90 300,6 450,48 C600,90 750,6 900,48 C1050,90 1150,24 1200,48 L1200,120 L0,120 Z"
              fill="var(--coffee-dark)"
            />
          </svg>
        </div>

        {/* Front wave layer (--coffee, faster) */}
        <div
          className={
            reducedMotion
              ? 'absolute -top-8 left-0 w-[200%] h-12 opacity-[0.11]'
              : 'absolute -top-8 left-0 w-[200%] h-12 opacity-[0.11] lamplit-wave-fast'
          }
        >
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <path
              d="M0,56 C180,10 320,96 480,52 C640,8 820,94 980,50 C1080,22 1140,40 1200,56 L1200,120 L0,120 Z"
              fill="var(--coffee)"
            />
          </svg>
        </div>

        {/* Solid warm coffee body below wave surface */}
        <div
          className="absolute inset-x-0 top-3 bottom-0 opacity-[0.10]"
          style={{ backgroundColor: 'var(--coffee)' }}
        />
      </div>
    </div>
  );
}
