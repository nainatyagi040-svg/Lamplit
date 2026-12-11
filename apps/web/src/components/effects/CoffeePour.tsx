import { useEffect, useRef, useState } from 'react';
import { useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import {
  clearSubmergedAttributes,
  updateSubmergedElements,
} from './LiquidLayer';

export interface CoffeePourProps {
  /** Simplified flat tint for Digital Reader and Live Reading Rooms. */
  simplified?: boolean;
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

export function CoffeePour({ simplified = false, disabled = false }: CoffeePourProps) {
  const { scrollYProgress } = useScroll();
  const fillRatioMotion = useTransform(scrollYProgress, [0, 1], [0.08, 0.78]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const potRef = useRef<HTMLDivElement | null>(null);
  const gooGroupRef = useRef<SVGGElement | null>(null);

  const targetLevelRef = useRef(0.08);
  const currentLevelRef = useRef(0.08);
  const scrollVelocityRef = useRef(0);
  const lastScrollProgressRef = useRef(0);
  const lastScrollTimestampRef = useRef<number>(-10000);

  // Stream lifecycle: grows over 0.6s on scroll, thins out after 1s idle
  const pourExtensionRef = useRef(0); // 0 to 1
  const streamThicknessRef = useRef(0); // 0 to 1
  const potTiltRef = useRef(-20); // degrees: -20 rest, -38 active pour

  const dropletsRef = useRef<SplashDroplet[]>([]);
  const ripplesRef = useRef<SurfaceRipple[]>([]);
  const bubblesRef = useRef<ImpactBubble[]>([]);
  const steamRef = useRef<SteamWisp[]>([]);
  const detachedDropsRef = useRef<DetachedDrop[]>([]);

  const [reducedMotion, setReducedMotion] = useState(false);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const delta = Math.abs(latest - lastScrollProgressRef.current);
    lastScrollProgressRef.current = latest;
    if (delta > 0.0001) {
      lastScrollTimestampRef.current = performance.now();
      scrollVelocityRef.current = Math.min(1, scrollVelocityRef.current + delta * 32);
    }
  });

  useMotionValueEvent(fillRatioMotion, 'change', (latest) => {
    targetLevelRef.current = latest;
  });

  useEffect(() => {
    if (disabled || simplified || typeof window === 'undefined') {
      clearSubmergedAttributes();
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
        bubblesRef.current = Array.from({ length: 16 }, () => ({
          x: Math.random() * w,
          y: h - Math.random() * (h * 0.25),
          vy: -(12 + Math.random() * 16),
          radius: 1.5 + Math.random() * 2.8,
          alpha: 0.1 + Math.random() * 0.14,
          phase: Math.random() * Math.PI * 2,
        }));
      }
      if (steamRef.current.length === 0) {
        steamRef.current = Array.from({ length: 6 }, () => ({
          x: w * 0.25 + Math.random() * (w * 0.55),
          y: h * 0.72,
          radius: 26 + Math.random() * 32,
          speedY: 14 + Math.random() * 12,
          drift: (Math.random() - 0.5) * 12,
          alpha: 0.04 + Math.random() * 0.04,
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

    const drawStaticFrame = (level: number) => {
      resizeCanvas();
      const w = window.innerWidth;
      const h = window.innerHeight;
      const surfaceY = h * (1 - level);
      updateSubmergedElements(surfaceY);
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const isDark = document.documentElement.classList.contains('dark');
      const grad = ctx.createLinearGradient(0, surfaceY, 0, h);
      grad.addColorStop(0, isDark ? 'rgba(110, 71, 34, 0.92)' : 'rgba(168, 112, 58, 0.92)');
      grad.addColorStop(0.4, isDark ? 'rgba(59, 36, 24, 0.95)' : 'rgba(90, 58, 41, 0.94)');
      grad.addColorStop(1, isDark ? 'rgba(22, 11, 4, 0.97)' : 'rgba(43, 22, 8, 0.96)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, surfaceY, w, h - surfaceY);

      ctx.fillStyle = isDark ? 'rgba(180, 148, 108, 0.45)' : 'rgba(217, 184, 138, 0.72)';
      ctx.fillRect(0, surfaceY, w, 4);
    };

    // Respect prefers-reduced-motion: static pot & pool, no stream
    if (isReduced) {
      drawStaticFrame(0.2);
      const onReducedScroll = () => {
        const doc = document.documentElement;
        const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
        const p = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        drawStaticFrame(0.08 + p * 0.7);
      };
      window.addEventListener('scroll', onReducedScroll, { passive: true });
      return () => {
        window.removeEventListener('scroll', onReducedScroll);
        clearSubmergedAttributes();
      };
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let lastSubmergeSync = 0;
    let impactCooldown = 0;

    const spawnCrownSplash = (impactX: number, surfaceY: number, intensity: number) => {
      const count = Math.round(5 + intensity * 7); // 5-12 crown droplets
      for (let i = 0; i < count; i++) {
        if (dropletsRef.current.length >= 36) break;
        const spread = (i / Math.max(1, count - 1) - 0.5) * 2; // -1 to +1
        const vx = spread * (55 + Math.random() * 85) + (Math.random() - 0.5) * 18;
        const vy = -(65 + Math.random() * 95);
        dropletsRef.current.push({
          x: impactX + spread * 4,
          y: surfaceY,
          vx,
          vy,
          radius: 1.6 + Math.random() * 2.4,
          alpha: 0.9,
        });
      }
      if (ripplesRef.current.length < 8) {
        ripplesRef.current.push({ x: impactX, radiusX: 6, alpha: 0.7 });
      }
      // Sink a couple of tiny impact bubbles that rise back up
      for (let b = 0; b < 2; b++) {
        if (bubblesRef.current.length < 24) {
          bubblesRef.current.push({
            x: impactX + (Math.random() - 0.5) * 14,
            y: surfaceY + 4,
            vy: 38 + Math.random() * 22, // sinks downward first, then buoyancy lifts it
            radius: 1.5 + Math.random() * 2,
            alpha: 0.24,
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

      currentLevelRef.current +=
        (targetLevelRef.current - currentLevelRef.current) * Math.min(1, dt * 8);
      scrollVelocityRef.current = Math.max(0, scrollVelocityRef.current * Math.pow(0.08, dt));

      const idleMs = now - lastScrollTimestampRef.current;
      const isActivelyPouring = idleMs < 1000;

      // Grow stream over ~0.6s on scroll; thin out and stop after ~1s idle
      if (isActivelyPouring) {
        pourExtensionRef.current = Math.min(1, pourExtensionRef.current + dt / 0.6);
        streamThicknessRef.current = Math.min(1, streamThicknessRef.current + dt / 0.35);
      } else {
        streamThicknessRef.current = Math.max(0, streamThicknessRef.current - dt / 0.45);
        if (streamThicknessRef.current <= 0.02) {
          pourExtensionRef.current = 0;
        }
      }

      // Smooth pot tilt (-38deg active pour -> -20deg idle) + slow 1.5px vertical sway
      const targetTilt = isActivelyPouring ? -38 : -20;
      potTiltRef.current += (targetTilt - potTiltRef.current) * Math.min(1, dt * 4.5);
      const potSwayY = Math.sin(t * 1.1) * 1.6;

      if (potRef.current) {
        potRef.current.style.transform = `translate3d(0, ${potSwayY.toFixed(2)}px, 0) rotate(${potTiltRef.current.toFixed(2)}deg)`;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      const surfaceY = h * (1 - currentLevelRef.current);

      // Spout tip position near top-right corner below navbar
      const spoutX = w - 82;
      const spoutY = 104 + potSwayY;
      const impactX = spoutX - 52; // parabolic arc drifts left from tilted spout

      if (now - lastSubmergeSync > 32) {
        lastSubmergeSync = now;
        updateSubmergedElements(surfaceY);
      }

      const streamActive = streamThicknessRef.current > 0.03 && pourExtensionRef.current > 0.02;
      const streamTipY = spoutY + (surfaceY - spoutY) * pourExtensionRef.current;
      const streamHittingSurface = streamActive && pourExtensionRef.current >= 0.92;

      impactCooldown = Math.max(0, impactCooldown - dt);
      if (streamHittingSurface && impactCooldown <= 0) {
        spawnCrownSplash(impactX, surfaceY, scrollVelocityRef.current);
        impactCooldown = Math.max(0.12, 0.34 - scrollVelocityRef.current * 0.18);
      }

      // Detached droplets breaking off the stream for SVG gooey filter
      if (streamActive && Math.random() < 0.08 && detachedDropsRef.current.length < 6) {
        detachedDropsRef.current.push({
          yProgress: 0.2 + Math.random() * 0.4,
          offsetX: (Math.random() - 0.5) * 6,
          radius: 2.2 + Math.random() * 2.2,
          speed: 0.9 + Math.random() * 0.6,
        });
      }

      const nextDetached: DetachedDrop[] = [];
      for (const drop of detachedDropsRef.current) {
        drop.yProgress += drop.speed * dt;
        if (drop.yProgress < 1) {
          nextDetached.push(drop);
        }
      }
      detachedDropsRef.current = nextDetached;

      // Sync SVG gooey droplet overlay
      if (gooGroupRef.current) {
        const circles = gooGroupRef.current.querySelectorAll('circle');
        for (let i = 0; i < circles.length; i++) {
          const drop = detachedDropsRef.current[i];
          const el = circles[i];
          if (drop && streamActive) {
            const p = drop.yProgress;
            const arcX = spoutX + (impactX - spoutX) * (1 - Math.pow(1 - p, 2)) + drop.offsetX;
            const arcY = spoutY + (streamTipY - spoutY) * p;
            el.setAttribute('cx', arcX.toFixed(1));
            el.setAttribute('cy', arcY.toFixed(1));
            el.setAttribute('r', drop.radius.toFixed(1));
            el.setAttribute('opacity', '0.85');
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
        const espressoColor = isDark ? '#1a0d05' : '#2b1608';
        const coffeeColor = isDark ? '#3b2418' : '#5a3a29';
        const caramelColor = isDark ? '#7b5239' : '#a8703a';
        const foamColor = isDark ? 'rgba(217, 184, 138, 0.5)' : 'rgba(217, 184, 138, 0.86)';

        // 1. Back wave layer
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          const wy = surfaceY + Math.sin(x * 0.012 + t * 1.4) * 5 - 3;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = isDark ? 'rgba(59, 36, 24, 0.55)' : 'rgba(90, 58, 41, 0.45)';
        ctx.fill();

        // 2. Main liquid pool with front sine wave + localized foam swirl near impactX
        const liquidGrad = ctx.createLinearGradient(0, surfaceY, 0, h);
        liquidGrad.addColorStop(0, caramelColor);
        liquidGrad.addColorStop(0.32, coffeeColor);
        liquidGrad.addColorStop(1, espressoColor);

        ctx.beginPath();
        ctx.moveTo(0, h);
        const crestPoints: Array<{ x: number; y: number }> = [];
        for (let x = 0; x <= w; x += 14) {
          const distImpact = Math.abs(x - impactX);
          const impactSwirl =
            streamHittingSurface && distImpact < 90
              ? Math.sin((distImpact / 14) - t * 9) * (1 - distImpact / 90) * 4.5
              : 0;
          const wy =
            surfaceY +
            Math.sin(x * 0.016 - t * 2.1) * 6 +
            Math.cos(x * 0.008 + t * 0.9) * 3 +
            impactSwirl;
          crestPoints.push({ x, y: wy });
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.globalAlpha = 0.93;
        ctx.fillStyle = liquidGrad;
        ctx.fill();
        ctx.globalAlpha = 1;

        // 3. Crema foam band (#d9b88a) + glossy highlight along crest
        ctx.beginPath();
        crestPoints.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.strokeStyle = foamColor;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Swirl ring of thicker crema foam around impact point
        if (streamHittingSurface) {
          ctx.beginPath();
          ctx.ellipse(
            impactX + Math.sin(t * 3) * 3,
            surfaceY + 2,
            26 + Math.sin(t * 4) * 4,
            5,
            0,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = foamColor;
          ctx.globalAlpha = 0.45;
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // 4. Realistic Tapered Parabolic Coffee Stream (when scrolling)
        if (streamActive && streamTipY > spoutY + 4) {
          const { spoutWidth, neckWidth, capWidth } = computeTaperedStreamWidths(
            scrollVelocityRef.current,
            streamThicknessRef.current
          );
          const steps = 22;
          const leftEdge: Array<{ x: number; y: number }> = [];
          const rightEdge: Array<{ x: number; y: number }> = [];

          for (let i = 0; i <= steps; i++) {
            const p = i / steps;
            // Parabolic curve leaving the tilted spout, transitioning to vertical fall
            const centerX =
              spoutX +
              (impactX - spoutX) * (1 - Math.pow(1 - p, 2.2)) +
              Math.sin(p * Math.PI * 3 - t * 10) * (1.8 * p);
            const y = spoutY + (streamTipY - spoutY) * p;

            // Width: 10-14px at spout -> narrows to 6-8px mid-fall -> widens slightly at splash cap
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

          const streamGrad = ctx.createLinearGradient(
            impactX - 12,
            0,
            spoutX + 12,
            0
          );
          streamGrad.addColorStop(0, espressoColor);
          streamGrad.addColorStop(0.5, caramelColor);
          streamGrad.addColorStop(1, espressoColor);

          ctx.beginPath();
          ctx.moveTo(leftEdge[0].x, leftEdge[0].y);
          for (let i = 1; i < leftEdge.length; i++) {
            ctx.lineTo(leftEdge[i].x, leftEdge[i].y);
          }
          // Rounded splash cap at the bottom of the stream
          const lastL = leftEdge[leftEdge.length - 1];
          const lastR = rightEdge[rightEdge.length - 1];
          ctx.quadraticCurveTo(
            (lastL.x + lastR.x) * 0.5,
            lastL.y + capWidth * 0.55,
            lastR.x,
            lastR.y
          );
          for (let i = rightEdge.length - 2; i >= 0; i--) {
            ctx.lineTo(rightEdge[i].x, rightEdge[i].y);
          }
          ctx.closePath();

          ctx.globalAlpha = 0.9;
          ctx.fillStyle = streamGrad;
          ctx.fill();
          ctx.globalAlpha = 1;

          // Thin glossy light highlight line along left edge of stream
          ctx.beginPath();
          for (let i = 0; i < leftEdge.length; i++) {
            const hx = leftEdge[i].x + 1.5;
            const hy = leftEdge[i].y;
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.strokeStyle = 'rgba(250, 245, 236, 0.42)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        // 5. Crown splash droplets with gravity
        const nextDroplets: SplashDroplet[] = [];
        for (const d of dropletsRef.current) {
          d.vy += 420 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.alpha -= 1.2 * dt;
          d.radius = Math.max(0.4, d.radius - 1.1 * dt);

          if (d.alpha > 0.04 && d.y < h) {
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
            ctx.fillStyle = caramelColor;
            ctx.globalAlpha = d.alpha;
            ctx.fill();
            nextDroplets.push(d);
          }
        }
        dropletsRef.current = nextDroplets;
        ctx.globalAlpha = 1;

        // 6. Expanding ripple rings on surface
        const nextRipples: SurfaceRipple[] = [];
        for (const r of ripplesRef.current) {
          r.radiusX += 46 * dt;
          r.alpha -= 0.72 * dt;
          if (r.alpha > 0.03) {
            ctx.beginPath();
            ctx.ellipse(r.x, surfaceY + 2, r.radiusX, r.radiusX * 0.22, 0, 0, Math.PI * 2);
            ctx.strokeStyle = foamColor;
            ctx.globalAlpha = r.alpha;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            nextRipples.push(r);
          }
        }
        ripplesRef.current = nextRipples;
        ctx.globalAlpha = 1;

        // 7. Tiny bubbles that sink at impact and rise gently inside the liquid
        for (const b of bubblesRef.current) {
          b.vy -= 55 * dt; // buoyancy pulls velocity negative (upward)
          b.vy = Math.max(-28, b.vy);
          b.y += b.vy * dt;
          b.x += Math.sin(t + b.phase) * 5 * dt;
          if (b.y < surfaceY + 5) {
            b.y = h - 4 - Math.random() * 20;
            b.x = Math.random() * w;
            b.vy = -(12 + Math.random() * 14);
          }
          if (b.y > surfaceY + 5) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(250, 245, 236, ${b.alpha.toFixed(2)})`;
            ctx.fill();
          }
        }

        // 8. Light steam wisps rising above surface
        for (const s of steamRef.current) {
          s.y -= s.speedY * dt;
          s.x += Math.sin(t * 0.7 + s.phase) * s.drift * dt;
          if (s.y < surfaceY - 210 || s.y > surfaceY) {
            s.y = surfaceY - 8 - Math.random() * 24;
            s.x = w * 0.25 + Math.random() * (w * 0.55);
          }
          const steamGrad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.radius);
          steamGrad.addColorStop(0, `rgba(250, 245, 236, ${s.alpha.toFixed(3)})`);
          steamGrad.addColorStop(1, 'rgba(250, 245, 236, 0)');
          ctx.fillStyle = steamGrad;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
          ctx.fill();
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
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('visibilitychange', onVisibility);
      clearSubmergedAttributes();
    };
  }, [disabled, simplified]);

  if (disabled) {
    return null;
  }

  if (simplified) {
    return (
      <div
        data-testid="coffee-pour-simplified"
        aria-hidden="true"
        className="fixed inset-0 z-[5] pointer-events-none bg-coffee/[0.05]"
      />
    );
  }

  return (
    <div
      data-testid="coffee-pour-layer"
      aria-hidden="true"
      className="fixed inset-0 z-[5] pointer-events-none overflow-hidden select-none"
    >
      {/* Tilted ceramic coffee pot peeking in from top-right edge (behind navbar & content) */}
      <div
        ref={potRef}
        data-testid="coffee-pot-source"
        className="absolute top-14 -right-12 w-36 h-28 origin-right drop-shadow-[0_10px_18px_rgba(43,22,8,0.28)]"
        style={{
          transform: reducedMotion ? 'rotate(-36deg)' : 'rotate(-20deg)',
        }}
      >
        <svg viewBox="0 0 180 140" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="lamplit-pot-body" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--cream)" />
              <stop offset="55%" stopColor="var(--latte)" />
              <stop offset="100%" stopColor="var(--oat)" />
            </linearGradient>
          </defs>
          {/* Spout peeking down-left */}
          <path
            d="M 52 56 Q 24 52 8 64 Q 20 74 44 82 Z"
            fill="url(#lamplit-pot-body)"
            stroke="var(--mocha)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Ceramic pitcher body cropped off-screen to the right */}
          <path
            d="M 48 48 C 44 96 66 126 120 126 L 180 126 L 180 34 L 68 34 C 54 34 49 40 48 48 Z"
            fill="url(#lamplit-pot-body)"
            stroke="var(--mocha)"
            strokeWidth="2.5"
          />
          {/* Warm brown decorative ceramic band */}
          <path
            d="M 54 68 Q 112 72 180 68"
            fill="none"
            stroke="var(--caramel)"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Lid rim */}
          <ellipse
            cx="116"
            cy="34"
            rx="56"
            ry="10"
            fill="var(--mocha)"
            stroke="var(--espresso)"
            strokeWidth="2"
          />
        </svg>
      </div>

      {/* SVG gooey filter for detached droplets */}
      {!reducedMotion && (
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
            <circle cx="0" cy="0" r="3" fill="var(--caramel-bright)" opacity="0" />
          </g>
        </svg>
      )}

      {/* Single capped-DPR canvas: tapered parabolic stream, crown splash, ripples, bubbles & steam */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
