import { useEffect, useRef, useState } from 'react';

export interface CoffeePourProps {
  /** Simplified flat tint for Digital Reader and Live Reading Rooms. */
  simplified?: boolean;
  /** Hide kettle & stream on non-Dashboard routes, showing only calm bottom liquid. */
  calmLiquidOnly?: boolean;
  /** Current pathname/route key to trigger target recomputation on navigation. */
  routeKey?: string;
  /** Completely hide the CoffeePour overlay. */
  disabled?: boolean;
}

interface SplashDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

interface SurfaceRipple {
  x: number;
  radiusX: number;
  alpha: number;
}

interface ImpactBubble {
  x: number;
  y: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
}

interface SteamWisp {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  drift: number;
  alpha: number;
  phase: number;
}

interface DetachedDrop {
  yProgress: number;
  offsetX: number;
  radius: number;
  speed: number;
}

export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Computes the target surface Y coordinate in viewport pixels:
 * - Short pages that barely scroll still sit at >= 35% of viewport height
 * - Tall pages map progress = scrollY / (scrollHeight - viewportHeight) via easeOutCubic
 * - At progress > 0.98 overshoots up to -60px so zero cream gap remains above the coffee
 */
export function computeTargetSurfaceY(
  scrollY: number,
  scrollHeight: number,
  viewportHeight: number
): number {
  const vh = Math.max(1, viewportHeight);
  const maxScroll = scrollHeight - vh;

  if (maxScroll <= 24) {
    return vh * (1 - 0.35);
  }

  const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
  const eased = easeOutCubic(progress);
  const minFloor = maxScroll < 200 ? 0.35 : 0.08;
  const level = Math.max(minFloor, eased);
  const overshoot = progress > 0.98 ? ((progress - 0.98) / 0.02) * 60 : 0;

  return vh * (1 - level) - overshoot;
}

/**
 * Computes stream width at spout (10-14px) and neck (6-8px) based on scroll speed & thickness factor.
 */
export function computeTaperedStreamWidths(
  scrollIntensity: number,
  thicknessFactor: number
): { spoutWidth: number; neckWidth: number; capWidth: number } {
  const intensity = Math.min(1, Math.max(0, scrollIntensity));
  const factor = Math.min(1, Math.max(0, thicknessFactor));
  const spoutWidth = (10 + intensity * 4) * factor;
  const neckWidth = (6 + intensity * 2) * factor;
  const capWidth = (9 + intensity * 3) * factor;
  return {
    spoutWidth: Math.round(spoutWidth * 10) / 10,
    neckWidth: Math.round(neckWidth * 10) / 10,
    capWidth: Math.round(capWidth * 10) / 10,
  };
}

/**
 * Computes exact viewport coordinates of the SVG spout mouth using getScreenCTM,
 * automatically tracking window resize, kettle rotation, and sway transforms.
 */
export function getSpoutScreenCoords(
  svgEl: SVGSVGElement | null,
  anchorEl: SVGCircleElement | null,
  fallbackW: number
): { x: number; y: number } {
  if (svgEl && anchorEl && typeof svgEl.createSVGPoint === 'function') {
    const ctm = anchorEl.getScreenCTM();
    if (ctm) {
      const pt = svgEl.createSVGPoint();
      pt.x = Number(anchorEl.getAttribute('cx') ?? 14);
      pt.y = Number(anchorEl.getAttribute('cy') ?? 65);
      const mapped = pt.matrixTransform(ctm);
      return { x: mapped.x, y: mapped.y };
    }
    const rect = svgEl.getBoundingClientRect();
    if (rect.width > 0) {
      return { x: rect.left + rect.width * 0.12, y: rect.top + rect.height * 0.48 };
    }
  }
  return { x: Math.max(120, fallbackW - 88), y: 112 };
}

function readActiveScrollMetrics(): { scrollY: number; scrollHeight: number; viewportHeight: number } {
  const vh = window.innerHeight;
  const overflowEl = document.querySelector<HTMLElement>('[data-scroll-container]');
  if (overflowEl && overflowEl.scrollHeight > overflowEl.clientHeight + 4) {
    return {
      scrollY: overflowEl.scrollTop,
      scrollHeight: overflowEl.scrollHeight,
      viewportHeight: overflowEl.clientHeight || vh,
    };
  }
  const doc = document.documentElement;
  return {
    scrollY: window.scrollY || doc.scrollTop || 0,
    scrollHeight: Math.max(doc.scrollHeight, document.body?.scrollHeight ?? 0),
    viewportHeight: vh,
  };
}

export function CoffeePour({
  simplified = false,
  calmLiquidOnly = false,
  routeKey = '',
  disabled = false,
}: CoffeePourProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const potRef = useRef<HTMLDivElement | null>(null);
  const potSvgRef = useRef<SVGSVGElement | null>(null);
  const spoutAnchorRef = useRef<SVGCircleElement | null>(null);
  const gooGroupRef = useRef<SVGGElement | null>(null);

  const targetSurfaceYRef = useRef<number | null>(null);
  const currentSurfaceYRef = useRef<number | null>(null);
  const scrollVelocityRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const lastScrollTimestampRef = useRef<number>(-10000);

  const pourExtensionRef = useRef(0);
  const streamThicknessRef = useRef(0);
  const potTiltRef = useRef(-16);

  const dropletsRef = useRef<SplashDroplet[]>([]);
  const ripplesRef = useRef<SurfaceRipple[]>([]);
  const bubblesRef = useRef<ImpactBubble[]>([]);
  const steamRef = useRef<SteamWisp[]>([]);
  const detachedDropsRef = useRef<DetachedDrop[]>([]);

  const [reducedMotion, setReducedMotion] = useState(false);

  // Recompute target surfaceY immediately on route change
  useEffect(() => {
    if (disabled || simplified || typeof window === 'undefined') return;
    const m = readActiveScrollMetrics();
    targetSurfaceYRef.current = computeTargetSurfaceY(m.scrollY, m.scrollHeight, m.viewportHeight);
    lastScrollYRef.current = m.scrollY;
  }, [routeKey, disabled, simplified]);

  useEffect(() => {
    if (disabled || simplified || typeof window === 'undefined') {
      return;
    }

    const isReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    setReducedMotion(isReduced);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const initParticles = (w: number, h: number) => {
      if (bubblesRef.current.length === 0) {
        bubblesRef.current = Array.from({ length: 14 }, () => ({
          x: Math.random() * w,
          y: h - Math.random() * (h * 0.22),
          vy: -(10 + Math.random() * 14),
          radius: 1.5 + Math.random() * 2.5,
          alpha: 0.08 + Math.random() * 0.1,
          phase: Math.random() * Math.PI * 2,
        }));
      }
      if (steamRef.current.length === 0) {
        steamRef.current = Array.from({ length: 5 }, () => ({
          x: w * 0.25 + Math.random() * (w * 0.55),
          y: h * 0.75,
          radius: 24 + Math.random() * 28,
          speedY: 12 + Math.random() * 10,
          drift: (Math.random() - 0.5) * 10,
          alpha: 0.035 + Math.random() * 0.03,
          phase: Math.random() * Math.PI * 2,
        }));
      }
    };

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      initParticles(w, h);
    };

    const syncMetrics = (markScrollEvent: boolean) => {
      const m = readActiveScrollMetrics();
      targetSurfaceYRef.current = computeTargetSurfaceY(m.scrollY, m.scrollHeight, m.viewportHeight);
      if (markScrollEvent) {
        const dy = Math.abs(m.scrollY - lastScrollYRef.current);
        lastScrollYRef.current = m.scrollY;
        if (dy > 0.5) {
          lastScrollTimestampRef.current = performance.now();
          scrollVelocityRef.current = Math.min(1, scrollVelocityRef.current + dy * 0.008);
        }
      }
    };

    const drawStaticFrame = (surfaceY: number) => {
      resizeCanvas();
      if (!ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const clampedTop = Math.min(h, surfaceY);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const isDark = document.documentElement.classList.contains('dark');
      const grad = ctx.createLinearGradient(0, clampedTop, 0, h);
      if (isDark) {
        grad.addColorStop(0, 'rgba(90, 59, 34, 0.58)');
        grad.addColorStop(1, 'rgba(58, 38, 22, 0.60)');
      } else {
        grad.addColorStop(0, 'rgba(168, 112, 58, 0.56)');
        grad.addColorStop(0.5, 'rgba(90, 58, 41, 0.58)');
        grad.addColorStop(1, 'rgba(43, 22, 8, 0.60)');
      }

      ctx.fillStyle = grad;
      ctx.fillRect(0, Math.min(0, clampedTop), w, h - Math.min(0, clampedTop));

      if (clampedTop > -12) {
        ctx.fillStyle = isDark ? 'rgba(138, 106, 72, 0.35)' : 'rgba(217, 184, 138, 0.65)';
        ctx.fillRect(0, clampedTop, w, 3.5);
      }
    };

    syncMetrics(false);
    if (currentSurfaceYRef.current === null) {
      currentSurfaceYRef.current = targetSurfaceYRef.current ?? window.innerHeight * 0.65;
    }

    if (isReduced) {
      drawStaticFrame(targetSurfaceYRef.current ?? window.innerHeight * 0.65);
      const onReducedScroll = () => {
        syncMetrics(false);
        drawStaticFrame(targetSurfaceYRef.current ?? window.innerHeight * 0.65);
      };
      window.addEventListener('scroll', onReducedScroll, { passive: true });
      window.addEventListener('resize', onReducedScroll, { passive: true });
      return () => {
        window.removeEventListener('scroll', onReducedScroll);
        window.removeEventListener('resize', onReducedScroll);
      };
    }

    resizeCanvas();
    const onScroll = () => syncMetrics(true);
    const onResize = () => {
      resizeCanvas();
      syncMetrics(false);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      resizeObserver = new ResizeObserver(() => syncMetrics(false));
      resizeObserver.observe(document.body);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let impactCooldown = 0;

    const spawnCrownSplash = (impactX: number, surfaceY: number, intensity: number) => {
      if (surfaceY < 16) return;
      const count = Math.round(5 + intensity * 7);
      for (let i = 0; i < count; i++) {
        if (dropletsRef.current.length >= 34) break;
        const spread = (i / Math.max(1, count - 1) - 0.5) * 2;
        const vx = spread * (50 + Math.random() * 80) + (Math.random() - 0.5) * 16;
        const vy = -(60 + Math.random() * 90);
        dropletsRef.current.push({
          x: impactX + spread * 4,
          y: surfaceY,
          vx,
          vy,
          radius: 1.5 + Math.random() * 2.2,
          alpha: 0.78,
        });
      }
      if (ripplesRef.current.length < 7) {
        ripplesRef.current.push({ x: impactX, radiusX: 6, alpha: 0.55 });
      }
      for (let b = 0; b < 2; b++) {
        if (bubblesRef.current.length < 22) {
          bubblesRef.current.push({
            x: impactX + (Math.random() - 0.5) * 14,
            y: surfaceY + 4,
            vy: 34 + Math.random() * 20,
            radius: 1.4 + Math.random() * 1.8,
            alpha: 0.18,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }
    };

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const dtMs = Math.min(50, Math.max(4, now - lastTime));
      const dt = dtMs / 1000;
      lastTime = now;
      const t = now * 0.001;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const targetY = targetSurfaceYRef.current ?? h * 0.65;
      const currentY = currentSurfaceYRef.current ?? targetY;

      // Smooth lerp (~0.08 per 60Hz frame)
      const lerpAlpha = 1 - Math.pow(1 - 0.08, dt * 60);
      currentSurfaceYRef.current = currentY + (targetY - currentY) * lerpAlpha;
      const surfaceY = currentSurfaceYRef.current;

      scrollVelocityRef.current = Math.max(0, scrollVelocityRef.current * Math.pow(0.08, dt));

      const idleMs = now - lastScrollTimestampRef.current;
      const isActivelyPouring = !calmLiquidOnly && idleMs < 1000 && surfaceY > 8;

      if (isActivelyPouring) {
        pourExtensionRef.current = Math.min(1, pourExtensionRef.current + dt / 0.6);
        streamThicknessRef.current = Math.min(1, streamThicknessRef.current + dt / 0.35);
      } else {
        streamThicknessRef.current = Math.max(0, streamThicknessRef.current - dt / 0.4);
        if (streamThicknessRef.current <= 0.02) {
          pourExtensionRef.current = 0;
        }
      }

      const targetTilt = isActivelyPouring ? -40 : -16;
      potTiltRef.current += (targetTilt - potTiltRef.current) * Math.min(1, dt * 4.5);
      const potSwayY = Math.sin(t * 1.1) * 1.5;

      if (potRef.current && !calmLiquidOnly) {
        potRef.current.style.transform = `translate3d(0, ${potSwayY.toFixed(2)}px, 0) rotate(${potTiltRef.current.toFixed(2)}deg)`;
      }

      const spout = getSpoutScreenCoords(potSvgRef.current, spoutAnchorRef.current, w);
      const spoutX = spout.x;
      const spoutY = spout.y;
      const arcOutX = 28;
      const impactX = spoutX - arcOutX;

      const streamActive =
        !calmLiquidOnly &&
        streamThicknessRef.current > 0.03 &&
        pourExtensionRef.current > 0.02 &&
        surfaceY > spoutY + 10;
      const streamTipY = spoutY + Math.max(0, surfaceY - spoutY) * pourExtensionRef.current;
      const streamHittingSurface = streamActive && pourExtensionRef.current >= 0.92;

      impactCooldown = Math.max(0, impactCooldown - dt);
      if (streamHittingSurface && impactCooldown <= 0) {
        spawnCrownSplash(impactX, surfaceY, scrollVelocityRef.current);
        impactCooldown = Math.max(0.14, 0.34 - scrollVelocityRef.current * 0.16);
      }

      if (streamActive && Math.random() < 0.07 && detachedDropsRef.current.length < 5) {
        detachedDropsRef.current.push({
          yProgress: 0.25 + Math.random() * 0.4,
          offsetX: (Math.random() - 0.5) * 5,
          radius: 2 + Math.random() * 2,
          speed: 0.95 + Math.random() * 0.55,
        });
      }

      const nextDetached: DetachedDrop[] = [];
      for (const drop of detachedDropsRef.current) {
        drop.yProgress += drop.speed * dt;
        if (drop.yProgress < 1) nextDetached.push(drop);
      }
      detachedDropsRef.current = nextDetached;

      if (gooGroupRef.current) {
        const circles = gooGroupRef.current.querySelectorAll('circle');
        for (let i = 0; i < circles.length; i++) {
          const drop = detachedDropsRef.current[i];
          const el = circles[i];
          if (drop && streamActive) {
            const p = drop.yProgress;
            const y = spoutY + (streamTipY - spoutY) * p;
            const dy = y - spoutY;
            const arcFactor = dy < 32 ? 1 - Math.pow(1 - dy / 32, 2) : 1;
            const x = spoutX - arcOutX * arcFactor + drop.offsetX;
            el.setAttribute('cx', x.toFixed(1));
            el.setAttribute('cy', y.toFixed(1));
            el.setAttribute('r', drop.radius.toFixed(1));
            el.setAttribute('opacity', '0.72');
          } else {
            el.setAttribute('opacity', '0');
          }
        }
      }

      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const isDark = document.documentElement.classList.contains('dark');
        const espressoColor = isDark ? '#3a2616' : '#2b1608';
        const coffeeColor = isDark ? '#4a311c' : '#5a3a29';
        const caramelColor = isDark ? '#5a3b22' : '#a8703a';
        const foamColor = isDark ? 'rgba(138, 106, 72, 0.36)' : 'rgba(217, 184, 138, 0.72)';
        const bubbleAlphaScale = isDark ? 0.45 : 1;
        const steamAlphaScale = isDark ? 0.35 : 1;
        // Capped at <= 0.60 so content always remains readable behind the cards
        const liquidAlpha = 0.58;

        // 1. Back sine wave layer
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          const wy = surfaceY + Math.sin(x * 0.012 + t * 1.3) * 4.5 - 2.5;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = isDark ? 'rgba(58, 38, 22, 0.30)' : 'rgba(90, 58, 41, 0.26)';
        ctx.fill();

        // 2. Main soft liquid pool (opacity capped at 0.58, rising up to overshoot -60px)
        const gradTop = Math.max(-60, surfaceY);
        const liquidGrad = ctx.createLinearGradient(0, gradTop, 0, h);
        liquidGrad.addColorStop(0, caramelColor);
        liquidGrad.addColorStop(0.42, coffeeColor);
        liquidGrad.addColorStop(1, espressoColor);

        ctx.beginPath();
        ctx.moveTo(0, h);
        const crestPoints: Array<{ x: number; y: number }> = [];
        const waveAmp = surfaceY <= 0 ? 2.5 : 5;
        for (let x = 0; x <= w; x += 14) {
          const distImpact = Math.abs(x - impactX);
          const impactSwirl =
            streamHittingSurface && distImpact < 85
              ? Math.sin(distImpact / 14 - t * 9) * (1 - distImpact / 85) * 4
              : 0;
          const wy =
            surfaceY +
            Math.sin(x * 0.016 - t * 2.0) * waveAmp +
            Math.cos(x * 0.008 + t * 0.9) * 2 +
            impactSwirl;
          crestPoints.push({ x, y: wy });
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.globalAlpha = liquidAlpha;
        ctx.fillStyle = liquidGrad;
        ctx.fill();
        ctx.globalAlpha = 1;

        // 3. Soft crema foam band along crest (when crest is in/near viewport)
        if (surfaceY > -12) {
          ctx.beginPath();
          crestPoints.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.strokeStyle = foamColor;
          ctx.lineWidth = 3.5;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        if (streamHittingSurface) {
          ctx.beginPath();
          ctx.ellipse(
            impactX + Math.sin(t * 3) * 3,
            surfaceY + 2,
            24 + Math.sin(t * 4) * 4,
            4.5,
            0,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = foamColor;
          ctx.globalAlpha = 0.42;
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // 4. Tapered stream from exact spout mouth (28px parabolic arc -> vertical gravity fall)
        if (streamActive) {
          const { spoutWidth, neckWidth, capWidth } = computeTaperedStreamWidths(
            scrollVelocityRef.current,
            streamThicknessRef.current
          );
          const steps = 24;
          const leftEdge: Array<{ x: number; y: number }> = [];
          const rightEdge: Array<{ x: number; y: number }> = [];

          for (let i = 0; i <= steps; i++) {
            const p = i / steps;
            const y = spoutY + (streamTipY - spoutY) * p;
            const dy = y - spoutY;
            const arcRatio = dy < 28 ? 1 - Math.pow(1 - dy / 28, 2) : 1;
            const centerX =
              spoutX -
              arcOutX * arcRatio +
              (dy >= 28 ? Math.sin(p * Math.PI * 3 - t * 10) * 1.4 : 0);

            let halfW: number;
            if (p < 0.78) {
              const tMid = p / 0.78;
              halfW = (spoutWidth + (neckWidth - spoutWidth) * tMid) * 0.5;
            } else {
              const tCap = (p - 0.78) / 0.22;
              halfW = (neckWidth + (capWidth - neckWidth) * tCap) * 0.5;
            }

            leftEdge.push({ x: centerX - halfW, y });
            rightEdge.push({ x: centerX + halfW, y });
          }

          const streamGrad = ctx.createLinearGradient(impactX - 10, 0, spoutX + 10, 0);
          streamGrad.addColorStop(0, espressoColor);
          streamGrad.addColorStop(0.5, caramelColor);
          streamGrad.addColorStop(1, espressoColor);

          ctx.beginPath();
          ctx.moveTo(leftEdge[0].x, leftEdge[0].y);
          for (let i = 1; i < leftEdge.length; i++) {
            ctx.lineTo(leftEdge[i].x, leftEdge[i].y);
          }
          const lastL = leftEdge[leftEdge.length - 1];
          const lastR = rightEdge[rightEdge.length - 1];
          ctx.quadraticCurveTo(
            (lastL.x + lastR.x) * 0.5,
            lastL.y + capWidth * 0.5,
            lastR.x,
            lastR.y
          );
          for (let i = rightEdge.length - 2; i >= 0; i--) {
            ctx.lineTo(rightEdge[i].x, rightEdge[i].y);
          }
          ctx.closePath();

          ctx.globalAlpha = isDark ? 0.68 : 0.88;
          ctx.fillStyle = streamGrad;
          ctx.fill();
          ctx.globalAlpha = 1;

          ctx.beginPath();
          for (let i = 0; i < leftEdge.length; i++) {
            const hx = leftEdge[i].x + 1.4;
            const hy = leftEdge[i].y;
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.strokeStyle = isDark ? 'rgba(243, 233, 220, 0.16)' : 'rgba(250, 245, 236, 0.42)';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }

        // 5. Crown splash droplets
        const nextDroplets: SplashDroplet[] = [];
        for (const d of dropletsRef.current) {
          d.vy += 420 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.alpha -= 1.25 * dt;
          d.radius = Math.max(0.4, d.radius - 1.1 * dt);
          if (d.alpha > 0.04 && d.y < h) {
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
            ctx.fillStyle = caramelColor;
            ctx.globalAlpha = d.alpha * (isDark ? 0.55 : 0.85);
            ctx.fill();
            nextDroplets.push(d);
          }
        }
        dropletsRef.current = nextDroplets;
        ctx.globalAlpha = 1;

        // 6. Expanding ripple rings
        const nextRipples: SurfaceRipple[] = [];
        for (const r of ripplesRef.current) {
          r.radiusX += 42 * dt;
          r.alpha -= 0.72 * dt;
          if (r.alpha > 0.03) {
            ctx.beginPath();
            ctx.ellipse(r.x, surfaceY + 2, r.radiusX, r.radiusX * 0.22, 0, 0, Math.PI * 2);
            ctx.strokeStyle = foamColor;
            ctx.globalAlpha = r.alpha;
            ctx.lineWidth = 1.3;
            ctx.stroke();
            nextRipples.push(r);
          }
        }
        ripplesRef.current = nextRipples;
        ctx.globalAlpha = 1;

        // 7. Tiny bubbles inside liquid
        const minBubbleY = Math.max(8, surfaceY + 6);
        for (const b of bubblesRef.current) {
          b.vy -= 55 * dt;
          b.vy = Math.max(-24, b.vy);
          b.y += b.vy * dt;
          b.x += Math.sin(t + b.phase) * 4.5 * dt;
          if (b.y < minBubbleY) {
            b.y = h - 4 - Math.random() * 18;
            b.x = Math.random() * w;
            b.vy = -(10 + Math.random() * 12);
          }
          if (b.y > minBubbleY) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(250, 245, 236, ${(b.alpha * bubbleAlphaScale).toFixed(3)})`;
            ctx.fill();
          }
        }

        // 8. Soft steam wisps when waterline is visible
        if (surfaceY > 40) {
          for (const s of steamRef.current) {
            s.y -= s.speedY * dt;
            s.x += Math.sin(t * 0.7 + s.phase) * s.drift * dt;
            if (s.y < surfaceY - 190 || s.y > surfaceY) {
              s.y = surfaceY - 8 - Math.random() * 20;
              s.x = w * 0.25 + Math.random() * (w * 0.55);
            }
            const steamGrad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.radius);
            steamGrad.addColorStop(
              0,
              `rgba(250, 245, 236, ${(s.alpha * steamAlphaScale).toFixed(3)})`
            );
            steamGrad.addColorStop(1, 'rgba(250, 245, 236, 0)');
            ctx.fillStyle = steamGrad;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden) lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [calmLiquidOnly, disabled, simplified]);

  if (disabled) {
    return null;
  }

  if (simplified) {
    return (
      <div
        data-testid="coffee-pour-simplified"
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-coffee/[0.04]"
      />
    );
  }

  return (
    <div
      data-testid="coffee-pour-layer"
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* 1. Draw stream & droplets FIRST so the kettle mouth paints cleanly ON TOP */}
      {!calmLiquidOnly && !reducedMotion && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
          <defs>
            <filter id="lamplit-gooey">
              <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"
                result="goo"
              />
            </filter>
          </defs>
          <g ref={gooGroupRef} filter="url(#lamplit-gooey)">
            <circle cx="0" cy="0" r="3" fill="var(--caramel-bright)" opacity="0" />
            <circle cx="0" cy="0" r="3" fill="var(--caramel-bright)" opacity="0" />
            <circle cx="0" cy="0" r="3" fill="var(--caramel-bright)" opacity="0" />
            <circle cx="0" cy="0" r="3" fill="var(--caramel-bright)" opacity="0" />
            <circle cx="0" cy="0" r="3" fill="var(--caramel-bright)" opacity="0" />
          </g>
        </svg>
      )}

      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* 2. Kettle SVG rendered AFTER canvas so the spout opening overlaps the stream start */}
      {!calmLiquidOnly && (
        <div
          ref={potRef}
          data-testid="coffee-pot-source"
          className="absolute top-16 right-2 w-36 h-28 origin-[85%_45%] drop-shadow-[0_8px_12px_rgba(43,22,8,0.24)]"
          style={{
            transform: reducedMotion ? 'rotate(-36deg)' : 'rotate(-16deg)',
          }}
        >
          <svg
            ref={potSvgRef}
            viewBox="0 0 180 140"
            className="w-full h-full overflow-visible"
          >
            <defs>
              <radialGradient id="lamplit-pot-body" cx="34%" cy="25%" r="75%">
                <stop offset="0%" stopColor="#fff8ec" />
                <stop offset="57%" stopColor="#ead5b7" />
                <stop offset="84%" stopColor="#c69a71" />
                <stop offset="100%" stopColor="#976240" />
              </radialGradient>
              <linearGradient id="lamplit-pot-trim" x1="18%" y1="0%" x2="64%" y2="100%">
                <stop offset="0%" stopColor="#f9e6c9" />
                <stop offset="50%" stopColor="#d8b18a" />
                <stop offset="100%" stopColor="#a26d46" />
              </linearGradient>
              <linearGradient id="lamplit-pot-glaze" x1="0%" y1="0%" x2="100%" y2="65%">
                <stop offset="0%" stopColor="#9b6246" />
                <stop offset="45%" stopColor="#ac7452" />
                <stop offset="100%" stopColor="#70442f" />
              </linearGradient>
            </defs>

            <g stroke="#744a33" strokeWidth="1.7" strokeLinejoin="round">
              {/* Handle and spout sit behind the body at their joins. */}
              <path
                d="M 128 49 C 144 33 168 35 174 51 C 181 70 163 94 137 98 L 135 87
                   C 154 83 167 66 164 55 C 161 46 147 47 136 59 Z"
                fill="url(#lamplit-pot-trim)"
              />
              <path
                d="M 11 57 C 21 54 30 55 37 65 C 43 74 48 75 59 67 L 62 93
                   C 44 96 30 86 25 76 C 21 70 17 71 12 73 Z"
                fill="url(#lamplit-pot-trim)"
              />
              <ellipse cx="14" cy="65" rx="5.5" ry="8.5" fill="#45291d" stroke="#bc8d65" transform="rotate(-19 14 65)" />
              <circle ref={spoutAnchorRef} cx="14" cy="65" r="1" opacity="0" />

              {/* Foot, glazed belly, and lid. */}
              <path
                d="M 67 108 H 127 L 124 118 C 113 125 80 125 70 118 Z"
                fill="url(#lamplit-pot-trim)"
              />
              <path
                d="M 71 42 C 56 49 46 61 46 79 C 46 104 66 117 95 118
                   C 123 119 144 106 146 82 C 148 63 136 47 120 42 Z"
                fill="url(#lamplit-pot-body)"
              />
              <path
                d="M 48 92 C 74 106 120 108 144 92 C 141 102 133 109 123 113
                   C 106 120 80 120 64 111 C 56 107 51 101 48 92 Z"
                fill="url(#lamplit-pot-glaze)"
                stroke="none"
              />
              <path
                d="M 46 79 C 46 104 66 117 95 118 C 123 119 144 106 146 82"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d="M 65 43 C 71 35 81 31 96 31 C 111 31 122 35 128 43
                   C 127 53 66 53 65 43 Z"
                fill="url(#lamplit-pot-trim)"
              />
              <path
                d="M 89 31 C 89 29 91 28 90 26 C 85 21 89 16 96 16
                   C 103 16 107 21 102 26 C 101 28 103 29 103 31 Q 96 35 89 31 Z"
                fill="url(#lamplit-pot-trim)"
              />
            </g>
            <g fill="none" strokeLinecap="round">
              <path d="M 59 70 C 63 62 71 57 80 55" stroke="#fff9ef" strokeWidth="3" opacity="0.7" />
              <path d="M 72 43 C 82 46 107 47 120 43" stroke="#fff1db" strokeWidth="1.4" opacity="0.85" />
              <path d="M 53 96 C 76 108 118 109 139 96" stroke="#e6bd96" strokeWidth="1.2" opacity="0.75" />
            </g>
          </svg>
        </div>
      )}
    </div>
  );
}
