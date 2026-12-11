import { useEffect, useRef, useState } from 'react';

export interface LiquidLayerColors {
  surface?: string;
  mid?: string;
  deep?: string;
  crema?: string;
  middleWave?: string;
}

export interface LiquidLayerProps {
  /** Override liquid fill level (0 to 0.85). When omitted, driven by scroll progress. */
  level?: number;
  /** Base wave amplitude in px (6 to 18). Defaults to 10. */
  waveAmplitude?: number;
  /** CSS color token overrides for the coffee gradient, waves, and crema foam. */
  colors?: LiquidLayerColors;
  /** Maximum rising bubbles/specks inside the liquid (max ~30). Defaults to 26. */
  bubbleCount?: number;
  /** Flat, distraction-free tint for Digital Reader and Live Reading Rooms. */
  simplified?: boolean;
  /** Completely hides the layer. */
  disabled?: boolean;
}

interface BubbleParticle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  driftX: number;
  alpha: number;
  phase: number;
}

const INTRO_SESSION_KEY = 'lamplit_pour_intro_done';

export function computeLiquidLevelRatio(
  scrollY: number,
  scrollHeight: number,
  innerHeight: number
): number {
  const maxScroll = Math.max(0, scrollHeight - innerHeight);
  if (maxScroll <= 0) return 0.14;
  const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
  // 0.08 base pool rising smoothly to max 0.85 (never covers top header)
  return Math.round((0.08 + progress * 0.77) * 1000) / 1000;
}

export function updateSubmergedElements(surfaceY: number): void {
  if (typeof document === 'undefined') return;

  const targets = document.querySelectorAll<HTMLElement>('[data-submerge]');
  for (let i = 0; i < targets.length; i++) {
    const el = targets[i];
    const rect = el.getBoundingClientRect();
    const centerY = rect.top + rect.height / 2;
    const isSubmerged = centerY >= surfaceY;
    const nextVal = isSubmerged ? 'true' : 'false';
    if (el.dataset.submerged !== nextVal) {
      el.dataset.submerged = nextVal;
    }
  }

  const splitHeadings = document.querySelectorAll<HTMLElement>('[data-submerge-split]');
  for (let i = 0; i < splitHeadings.length; i++) {
    const el = splitHeadings[i];
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) continue;

    if (rect.bottom <= surfaceY) {
      el.dataset.crossing = 'false';
      el.dataset.submerged = 'false';
    } else if (rect.top >= surfaceY) {
      el.dataset.crossing = 'false';
      el.dataset.submerged = 'true';
    } else {
      const splitPct = Math.min(
        100,
        Math.max(0, ((surfaceY - rect.top) / rect.height) * 100)
      );
      el.dataset.crossing = 'true';
      el.dataset.submerged = 'false';
      el.style.setProperty('--split-y', `${splitPct.toFixed(1)}%`);
    }
  }
}

export function clearSubmergedAttributes(): void {
  if (typeof document === 'undefined') return;
  document.querySelectorAll<HTMLElement>('[data-submerge]').forEach((el) => {
    delete el.dataset.submerged;
  });
  document.querySelectorAll<HTMLElement>('[data-submerge-split]').forEach((el) => {
    delete el.dataset.submerged;
    delete el.dataset.crossing;
    el.style.removeProperty('--split-y');
  });
}

function createBubbles(count: number, width: number, height: number): BubbleParticle[] {
  const clamped = Math.min(30, Math.max(0, count));
  return Array.from({ length: clamped }, () => ({
    x: Math.random() * Math.max(320, width),
    y: Math.random() * Math.max(240, height),
    size: 2 + Math.random() * 4, // 2 to 6px
    speedY: 10 + Math.random() * 18,
    driftX: (Math.random() - 0.5) * 8,
    alpha: 0.08 + Math.random() * 0.14,
    phase: Math.random() * Math.PI * 2,
  }));
}

export function LiquidLayer({
  level,
  waveAmplitude = 10,
  colors,
  bubbleCount = 26,
  simplified = false,
  disabled = false,
}: LiquidLayerProps) {
  const palette = {
    surface: colors?.surface ?? 'var(--caramel)',
    mid: colors?.mid ?? 'var(--coffee)',
    deep: colors?.deep ?? 'var(--espresso)',
    crema: colors?.crema ?? 'var(--cream)',
    middleWave: colors?.middleWave ?? 'var(--mocha)',
  };

  const clampedAmp = Math.min(18, Math.max(6, waveAmplitude));

  const [reducedMotion, setReducedMotion] = useState(false);
  const [degradedMode, setDegradedMode] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [displayLevel, setDisplayLevel] = useState<number>(level ?? 0.14);

  const liquidContainerRef = useRef<HTMLDivElement | null>(null);
  const distortionStripRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const targetLevelRef = useRef<number>(level ?? 0.14);
  const currentLevelRef = useRef<number>(level ?? 0.14);
  const lastScrollYRef = useRef<number>(0);
  const velocityBoostRef = useRef<number>(0);
  const bubblesRef = useRef<BubbleParticle[]>([]);
  const lowFpsCountRef = useRef<number>(0);

  // Sync controlled level prop
  useEffect(() => {
    if (typeof level === 'number') {
      const clamped = Math.min(0.85, Math.max(0, level));
      targetLevelRef.current = clamped;
      currentLevelRef.current = clamped;
      setDisplayLevel(clamped);
    }
  }, [level]);

  // First-load 1.2s pour intro (once per session)
  useEffect(() => {
    if (disabled || simplified || typeof window === 'undefined') return;
    const isReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (isReduced) return;
    if (!window.sessionStorage.getItem(INTRO_SESSION_KEY)) {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
      setShowIntro(true);
      const timer = window.setTimeout(() => setShowIntro(false), 1250);
      return () => window.clearTimeout(timer);
    }
  }, [disabled, simplified]);

  // Main animation, scroll tracking, bubbles canvas, and submerged text sync
  useEffect(() => {
    if (disabled || simplified || typeof window === 'undefined') {
      clearSubmergedAttributes();
      return;
    }

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const isReduced = mediaQuery?.matches ?? false;
    setReducedMotion(isReduced);

    const computeScrollTarget = () => {
      if (typeof level === 'number') return Math.min(0.85, Math.max(0, level));
      const doc = document.documentElement;
      return computeLiquidLevelRatio(window.scrollY, doc.scrollHeight, window.innerHeight);
    };

    if (isReduced) {
      const staticLevel = typeof level === 'number' ? level : 0.24;
      currentLevelRef.current = staticLevel;
      setDisplayLevel(staticLevel);
      const syncReduced = () => {
        const next = computeScrollTarget();
        currentLevelRef.current = next;
        setDisplayLevel(next);
        updateSubmergedElements(window.innerHeight * (1 - next));
      };
      syncReduced();
      window.addEventListener('scroll', syncReduced, { passive: true });
      return () => {
        window.removeEventListener('scroll', syncReduced);
        clearSubmergedAttributes();
      };
    }

    lastScrollYRef.current = window.scrollY;
    targetLevelRef.current = computeScrollTarget();
    currentLevelRef.current = targetLevelRef.current;

    const onScroll = () => {
      const nextY = window.scrollY;
      const delta = Math.abs(nextY - lastScrollYRef.current);
      lastScrollYRef.current = nextY;
      velocityBoostRef.current = Math.min(1.65, velocityBoostRef.current + delta * 0.012);
      targetLevelRef.current = computeScrollTarget();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let lastDomSync = 0;

    const setupCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      if (bubblesRef.current.length === 0) {
        bubblesRef.current = createBubbles(bubbleCount, w, h);
      }
    };

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const dtMs = Math.min(64, Math.max(4, now - lastTime));
      const dtSec = dtMs / 1000;
      lastTime = now;

      // Adaptive FPS guard
      if (dtMs > 30) {
        lowFpsCountRef.current += 1;
        if (lowFpsCountRef.current > 12 && !degradedMode) {
          setDegradedMode(true);
        }
      } else {
        lowFpsCountRef.current = Math.max(0, lowFpsCountRef.current - 1);
      }

      // Smooth lerp toward target level
      const diff = targetLevelRef.current - currentLevelRef.current;
      currentLevelRef.current += diff * Math.min(1, dtSec * 8);
      velocityBoostRef.current = Math.max(0, velocityBoostRef.current * Math.pow(0.08, dtSec));

      const vh = window.innerHeight;
      const surfaceY = vh * (1 - currentLevelRef.current);
      const sloshScale = 1 + velocityBoostRef.current * 0.38;

      if (liquidContainerRef.current) {
        liquidContainerRef.current.style.transform = `translate3d(0, ${surfaceY.toFixed(1)}px, 0)`;
        liquidContainerRef.current.style.setProperty('--slosh-scale', sloshScale.toFixed(3));
      }

      if (distortionStripRef.current) {
        distortionStripRef.current.style.transform = `translate3d(0, ${(surfaceY - 14).toFixed(1)}px, 0)`;
      }

      // Throttled submerged text & waterline split-heading updates (~30Hz)
      if (now - lastDomSync > 32) {
        lastDomSync = now;
        updateSubmergedElements(surfaceY);
      }

      // Render bubbles & faint vertical caustics on capped-DPR canvas
      const canvas = canvasRef.current;
      if (canvas) {
        setupCanvas();
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, window.innerWidth, vh);

          const activeCount = degradedMode
            ? Math.ceil(bubblesRef.current.length / 2)
            : bubblesRef.current.length;

          // Faint vertical light caustics inside liquid
          const causticTop = Math.max(0, surfaceY + 8);
          for (let c = 0; c < 4; c++) {
            const cx =
              ((c + 0.5) / 4) * window.innerWidth + Math.sin(now * 0.0004 + c) * 32;
            const grad = ctx.createLinearGradient(cx, causticTop, cx, vh);
            grad.addColorStop(0, 'rgba(251, 245, 236, 0.07)');
            grad.addColorStop(1, 'rgba(251, 245, 236, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(cx - 18, causticTop, 36, Math.max(0, vh - causticTop));
          }

          // Rising bubbles & specks drawn only below surfaceY
          for (let i = 0; i < activeCount; i++) {
            const b = bubblesRef.current[i];
            b.y -= b.speedY * dtSec;
            b.x += Math.sin(now * 0.001 + b.phase) * b.driftX * dtSec;

            if (b.y < surfaceY + 4) {
              b.y = vh - 6 - Math.random() * 24;
              b.x = Math.random() * window.innerWidth;
            }

            if (b.y > surfaceY + 4) {
              ctx.beginPath();
              ctx.arc(b.x, b.y, b.size * 0.5, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(251, 245, 236, ${b.alpha.toFixed(2)})`;
              ctx.fill();
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      clearSubmergedAttributes();
    };
  }, [bubbleCount, degradedMode, disabled, level, simplified]);

  if (disabled) {
    return null;
  }

  // Simplified flat tint mode for Digital Reader & Live Reading Rooms
  if (simplified) {
    return (
      <div
        data-testid="liquid-layer-simplified"
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-coffee/[0.06]"
      />
    );
  }

  const initialSurfaceVh = `${Math.round((1 - displayLevel) * 100)}vh`;

  return (
    <div
      data-testid="pour-coffee-layer"
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* First-load 1.2s pour stream intro */}
      {showIntro && !reducedMotion && (
        <div
          data-testid="pour-intro-stream"
          className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-full lamplit-pour-stream opacity-70"
          style={{
            background: `linear-gradient(to bottom, ${palette.surface}, ${palette.mid})`,
          }}
        />
      )}

      {/* Thin surface-only SVG feTurbulence + feDisplacementMap refraction strip */}
      {!reducedMotion && !degradedMode && (
        <div
          ref={distortionStripRef}
          data-testid="surface-refraction-strip"
          className="absolute inset-x-0 top-0 h-7 will-change-transform opacity-40"
          style={{
            transform: `translate3d(0, calc(${initialSurfaceVh} - 14px), 0)`,
            filter: 'url(#lamplit-surface-refraction)',
            backdropFilter: 'blur(0.5px)',
          }}
        />
      )}

      {/* Main GPU-translated liquid column */}
      <div
        ref={liquidContainerRef}
        className="absolute inset-x-0 top-0 h-[115vh] will-change-transform"
        style={{
          transform: `translate3d(0, ${initialSurfaceVh}, 0)`,
        }}
      >
        <svg className="sr-only" aria-hidden="true">
          <defs>
            <filter id="lamplit-surface-refraction" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.018 0.05"
                numOctaves="1"
                result="noise"
              >
                <animate
                  attributeName="baseFrequency"
                  dur="7s"
                  values="0.018 0.05;0.024 0.07;0.018 0.05"
                  repeatCount="indefinite"
                />
              </feTurbulence>
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" />
            </filter>
          </defs>
        </svg>

        {/* Wave 1 (Back): --coffee at 35% opacity, amplitude ~8px */}
        {!degradedMode && (
          <div
            className={
              reducedMotion
                ? 'absolute -top-8 left-0 w-[200%] opacity-[0.35]'
                : 'absolute -top-8 left-0 w-[200%] opacity-[0.35] lamplit-wave-slow'
            }
            style={{
              height: `${Math.round(clampedAmp * 3.2)}px`,
              transform: 'scaleY(var(--slosh-scale, 1))',
            }}
          >
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-full h-full">
              <path
                d="M0,56 C140,18 280,94 420,54 C560,14 700,90 840,52 C980,16 1100,82 1200,56 L1200,120 L0,120 Z"
                fill={palette.mid}
              />
            </svg>
          </div>
        )}

        {/* Wave 2 (Middle): --mocha at 50% opacity, moving opposite direction */}
        {!degradedMode && (
          <div
            className={
              reducedMotion
                ? 'absolute -top-7 left-0 w-[200%] opacity-[0.50]'
                : 'absolute -top-7 left-0 w-[200%] opacity-[0.50] lamplit-wave-mid'
            }
            style={{
              height: `${Math.round(clampedAmp * 3.6)}px`,
              transform: 'scaleY(var(--slosh-scale, 1))',
            }}
          >
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-full h-full">
              <path
                d="M0,64 C190,12 370,100 560,52 C750,8 940,96 1200,64 L1200,120 L0,120 Z"
                fill={palette.middleWave}
              />
            </svg>
          </div>
        )}

        {/* Wave 3 (Front) + Main Liquid Body (caramel -> coffee -> espresso gradient, ~93% opaque) */}
        <div
          className={
            reducedMotion
              ? 'relative -top-6 left-0 w-[200%]'
              : 'relative -top-6 left-0 w-[200%] lamplit-wave-fast'
          }
          style={{ height: `${Math.round(clampedAmp * 4)}px` }}
        >
          <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-full h-full">
            <defs>
              <linearGradient id="lamplit-wave-front-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette.surface} stopOpacity="0.92" />
                <stop offset="100%" stopColor={palette.mid} stopOpacity="0.95" />
              </linearGradient>
            </defs>
            {/* Front wave body */}
            <path
              d="M0,58 C180,14 340,98 520,52 C700,10 880,96 1040,48 C1120,26 1165,42 1200,58 L1200,120 L0,120 Z"
              fill={palette.deep}
              fillOpacity={0.7}
            />
            {/* Thin lighter crema foam band along top crest */}
            <path
              d="M0,58 C180,14 340,98 520,52 C700,10 880,96 1040,48 C1120,26 1165,42 1200,58"
              fill="none"
              stroke={palette.crema}
              strokeOpacity={0.78}
              strokeWidth="6"
              strokeLinecap="round"
            />
            {/* Soft specular meniscus highlight line just below surface */}
            <path
              d="M0,67 C180,23 340,107 520,61 C700,19 880,105 1040,57 C1120,35 1165,51 1200,67"
              fill="none"
              stroke={palette.crema}
              strokeOpacity={0.3}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Continuous Vertical Depth Body: caramel near surface -> coffee mid -> espresso deep */}
        <div
          className="absolute inset-x-0 top-3 bottom-0 opacity-[0.93]"
          style={{
            background: `linear-gradient(to bottom, ${palette.surface} 0%, ${palette.mid} 38%, ${palette.deep} 100%)`,
          }}
        >
          {/* Subtle slow-moving coffee swirl shimmer */}
          {!reducedMotion && (
            <div
              className="absolute inset-0 opacity-[0.14] lamplit-swirl-layer"
              style={{
                background: `radial-gradient(ellipse at 35% 30%, ${palette.surface} 0%, transparent 60%)`,
              }}
            />
          )}
        </div>
      </div>

      {/* Bubbles & Faint Vertical Caustics Canvas (capped DPR, paused when hidden) */}
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      )}
    </div>
  );
}
