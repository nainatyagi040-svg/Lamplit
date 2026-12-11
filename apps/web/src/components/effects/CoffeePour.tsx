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
  y: number;
  radiusX: number;
  alpha: number;
}

interface Bubble {
  x: number;
  y: number;
  radius: number;
  speed: number;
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

export function computePourStreamWidth(progress: number): number {
  const clamped = Math.min(1, Math.max(0, progress));
  return Math.round((3 + clamped * 11) * 10) / 10;
}

export function CoffeePour({ simplified = false, disabled = false }: CoffeePourProps) {
  const { scrollYProgress } = useScroll();
  const fillRatioMotion = useTransform(scrollYProgress, [0, 1], [0.08, 0.78]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gooGroupRef = useRef<SVGGElement | null>(null);

  const targetProgressRef = useRef(0);
  const currentProgressRef = useRef(0);
  const targetLevelRef = useRef(0.08);
  const currentLevelRef = useRef(0.08);
  const scrollVelocityRef = useRef(0);
  const lastScrollProgressRef = useRef(0);

  const dropletsRef = useRef<SplashDroplet[]>([]);
  const ripplesRef = useRef<SurfaceRipple[]>([]);
  const bubblesRef = useRef<Bubble[]>([]);
  const steamRef = useRef<SteamWisp[]>([]);

  const [reducedMotion, setReducedMotion] = useState(false);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const delta = Math.abs(latest - lastScrollProgressRef.current);
    lastScrollProgressRef.current = latest;
    targetProgressRef.current = latest;
    scrollVelocityRef.current = Math.min(3.5, scrollVelocityRef.current + delta * 45);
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
        bubblesRef.current = Array.from({ length: 18 }, () => ({
          x: Math.random() * w,
          y: h - Math.random() * (h * 0.35),
          radius: 1.5 + Math.random() * 3,
          speed: 12 + Math.random() * 18,
          alpha: 0.1 + Math.random() * 0.15,
          phase: Math.random() * Math.PI * 2,
        }));
      }
      if (steamRef.current.length === 0) {
        steamRef.current = Array.from({ length: 7 }, () => ({
          x: w * 0.25 + Math.random() * (w * 0.55),
          y: h * 0.65 + Math.random() * 80,
          radius: 26 + Math.random() * 34,
          speedY: 14 + Math.random() * 14,
          drift: (Math.random() - 0.5) * 14,
          alpha: 0.04 + Math.random() * 0.05,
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

    const spawnSplash = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        if (dropletsRef.current.length >= 40) break;
        const angle = -Math.PI * (0.15 + Math.random() * 0.7);
        const speed = 55 + Math.random() * 145;
        dropletsRef.current.push({
          x: x + (Math.random() - 0.5) * 10,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 1.8 + Math.random() * 3.2,
          alpha: 0.85,
        });
      }
      if (ripplesRef.current.length < 8) {
        ripplesRef.current.push({ x, y: y + 2, radiusX: 6, alpha: 0.65 });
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

      currentProgressRef.current +=
        (targetProgressRef.current - currentProgressRef.current) * Math.min(1, dt * 8);
      currentLevelRef.current +=
        (targetLevelRef.current - currentLevelRef.current) * Math.min(1, dt * 8);
      scrollVelocityRef.current = Math.max(0, scrollVelocityRef.current * Math.pow(0.06, dt));

      const w = window.innerWidth;
      const h = window.innerHeight;
      const surfaceY = h * (1 - currentLevelRef.current);
      const streamX = w * 0.72;
      const streamWidth = computePourStreamWidth(currentProgressRef.current);

      if (now - lastSubmergeSync > 32) {
        lastSubmergeSync = now;
        updateSubmergedElements(surfaceY);
      }

      // Spawn splash droplets when scrolling or periodically at stream impact
      if (scrollVelocityRef.current > 0.12) {
        const extra = Math.min(8, Math.ceil(scrollVelocityRef.current * 3));
        spawnSplash(streamX, surfaceY, extra);
      } else if (Math.random() < 0.14 && dropletsRef.current.length < 22) {
        spawnSplash(streamX, surfaceY, 1);
      }

      // Sync SVG gooey stream highlight overlay if present
      if (gooGroupRef.current) {
        const pathEl = gooGroupRef.current.querySelector('path');
        if (pathEl) {
          const wobble = Math.sin(t * 4.2) * 8;
          const endY = Math.max(40, surfaceY + 4);
          pathEl.setAttribute(
            'd',
            `M ${streamX.toFixed(1)} 0 Q ${(streamX + wobble).toFixed(1)} ${(endY * 0.5).toFixed(1)} ${streamX.toFixed(1)} ${endY.toFixed(1)}`
          );
          pathEl.setAttribute('stroke-width', String(streamWidth));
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
          const wy =
            surfaceY +
            Math.sin(x * 0.012 + t * 1.4) * (5 + scrollVelocityRef.current * 3) -
            3;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = isDark ? 'rgba(59, 36, 24, 0.55)' : 'rgba(90, 58, 41, 0.45)';
        ctx.fill();

        // 2. Main liquid pool with front sine wave
        const liquidGrad = ctx.createLinearGradient(0, surfaceY, 0, h);
        liquidGrad.addColorStop(0, caramelColor);
        liquidGrad.addColorStop(0.32, coffeeColor);
        liquidGrad.addColorStop(1, espressoColor);

        ctx.beginPath();
        ctx.moveTo(0, h);
        const crestPoints: Array<{ x: number; y: number }> = [];
        for (let x = 0; x <= w; x += 16) {
          const wy =
            surfaceY +
            Math.sin(x * 0.016 - t * 2.1) * (6 + scrollVelocityRef.current * 4) +
            Math.cos(x * 0.008 + t * 0.9) * 3;
          crestPoints.push({ x, y: wy });
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.globalAlpha = 0.93;
        ctx.fillStyle = liquidGrad;
        ctx.fill();
        ctx.globalAlpha = 1;

        // 3. Crema foam band (#d9b88a) & glossy specular highlight along wave crest
        ctx.beginPath();
        crestPoints.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.strokeStyle = foamColor;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        crestPoints.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y + 4);
          else ctx.lineTo(pt.x, pt.y + 4);
        });
        ctx.strokeStyle = 'rgba(250, 245, 236, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 4. Curved wobbling coffee stream from top
        const streamGrad = ctx.createLinearGradient(0, 0, 0, surfaceY);
        streamGrad.addColorStop(0, espressoColor);
        streamGrad.addColorStop(1, caramelColor);

        const wobble = Math.sin(t * 4.2) * 8;
        ctx.beginPath();
        ctx.moveTo(streamX, 0);
        ctx.quadraticCurveTo(streamX + wobble, surfaceY * 0.5, streamX, surfaceY + 4);
        ctx.strokeStyle = streamGrad;
        ctx.lineWidth = streamWidth;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Specular highlight edge on stream
        ctx.beginPath();
        ctx.moveTo(streamX - streamWidth * 0.24, 0);
        ctx.quadraticCurveTo(
          streamX + wobble - streamWidth * 0.24,
          surfaceY * 0.5,
          streamX - streamWidth * 0.24,
          surfaceY
        );
        ctx.strokeStyle = 'rgba(250, 245, 236, 0.35)';
        ctx.lineWidth = Math.max(1, streamWidth * 0.18);
        ctx.stroke();

        // 5. Splash droplets with gravity
        const nextDroplets: SplashDroplet[] = [];
        for (const d of dropletsRef.current) {
          d.vy += 420 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.alpha -= 1.15 * dt;
          d.radius = Math.max(0.4, d.radius - 1.2 * dt);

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

        // 6. Expanding ripple rings on liquid surface
        const nextRipples: SurfaceRipple[] = [];
        for (const r of ripplesRef.current) {
          r.radiusX += 46 * dt;
          r.alpha -= 0.75 * dt;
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

        // 7. Rising bubbles inside liquid
        for (const b of bubblesRef.current) {
          b.y -= b.speed * dt;
          b.x += Math.sin(t + b.phase) * 6 * dt;
          if (b.y < surfaceY + 6) {
            b.y = h - 4 - Math.random() * 20;
            b.x = Math.random() * w;
          }
          if (b.y > surfaceY + 6) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(250, 245, 236, ${b.alpha.toFixed(2)})`;
            ctx.fill();
          }
        }

        // 8. Light steam wisps drifting upward above liquid
        for (const s of steamRef.current) {
          s.y -= s.speedY * dt;
          s.x += Math.sin(t * 0.7 + s.phase) * s.drift * dt;
          if (s.y < surfaceY - 220 || s.y > surfaceY) {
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
      {/* Gooey SVG stream merge accent */}
      {!reducedMotion && (
        <svg className="absolute inset-0 w-full h-full opacity-55" aria-hidden="true">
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
            <path
              d="M 0 0 Q 0 50 0 100"
              fill="none"
              stroke="var(--caramel-bright)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        </svg>
      )}

      {/* Single capped-DPR canvas for stream, 2-wave pool, crema, splashes, bubbles & steam */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
