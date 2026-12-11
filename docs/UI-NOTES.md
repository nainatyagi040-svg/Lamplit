# Lamplit — UI & Design Token Notes

Lamplit pairs a warm cream/espresso light theme with a calm warm-charcoal dark mode, frosted opaque-glass surfaces for guaranteed WCAG AA readability, a 100vh lamp Hero, `@fontsource/great-vibes` calligraphy animations, real book covers + live internet library search, a full-fill spout-anchored `<CoffeePour />` canvas, and a floating ambient audio control with a steaming cup icon.

---

## 1. Design Tokens & Typography (`apps/web/src/index.css` & `tailwind.config.ts`)

### Light Mode Tokens
- `--cream`: `#FAF5EC` (page background), `--surface-glass`: `rgba(255, 250, 242, 0.94)` with `backdrop-blur-[8px]` and `--surface-border`: `rgba(123, 82, 57, 0.16)`
- `--foreground`: `#3B2418`, `--muted-foreground`: `#6B4730`
- `--caramel`: `#A06E3F` (buttons, active nav pill), `--mocha`: `#7B5239` (headings, icons), `--foam`: `#D9B88A`

### Soothing Dark Mode Tokens (`.dark`, `300ms` smooth transition)
- Page background: `#1c1917` → `#231d1a` subtle vertical gradient (grain overlay suppressed in dark mode)
- `--surface-glass`: `rgba(42, 35, 32, 0.94)` (`--card`: `#2a2320`), `--surface-border`: `rgba(255, 235, 210, 0.08)`
- `--foreground`: `#f3e9dc`, `--muted-foreground`: `#bfae9b`
- `--primary`: muted amber `#c9955a` with `#1c1917` text

### Typography & Calligraphy (`Priestacy Signature` / `@fontsource/mrs-saint-delafield`)
- Headings: **`--font-serif`** (`Lora`)
- Body/UI: **`--font-sans`** (`Inter`)
- Signature Script: **`--font-script`** (`"Priestacy Signature", "Mrs Saint Delafield", "Snell Roundhand", cursive`, weight `400`) via top-level `@font-face` (`/fonts/priestacy-signature.ttf`) with `@fontsource/mrs-saint-delafield` imported in `apps/web/src/main.tsx` as fallback.
  - **Hero title** (`"Lamplit"`): `clamp(40px, 5.5vw, 80px)`, centered above `.hero-tagline` with `6px` spacing.
  - **Hero tagline** (`.hero-tagline`, `"A cup of coffee, a page at a time."`, `clamp(34px, 4vw, 60px)`): `3s` pen-writing left-to-right `clip-path` reveal + blur fade + traveling glowing pen-nib dot (instant under `prefers-reduced-motion`).
  - **Footer quote** (`.footer-quote`, `24px` mobile / `32px` desktop minimum): uses `apps/web/src/data/quotes.js` with non-repeating `localStorage` selection, `IntersectionObserver` (`threshold: 0.6`, once), `4.5s` pen reveal, `0.4s`-delayed uppercase Inter attribution, and faint warm candlelight glow in dark mode.
  - **Section micro-lines** (`--font-cursive`, `@fontsource/great-vibes`): Explore Library (`"Brew a cup, find your next chapter."`) and Reading Rooms (`"Grab your coffee, find your quiet corner."`).

---

## 2. Layering & `<CoffeePour />` (`apps/web/src/components/effects/CoffeePour.tsx`)

- `<CoffeePour />` is fixed at **`z-0`** (`pointer-events: none`), while `<main>` and `<footer>` sit at **`z-[1]`** and the sticky navbar sits at **`z-40`**.
- **Full-Viewport Fill Physics**: Tracks scroll progress across window or scrollable wrapper, recomputes via `ResizeObserver` and route changes, smooths with `0.08` lerp, enforces `>= 35%` fill on short pages, and maps `surfaceY = viewportHeight * (1 - easeOutCubic(progress))` with `-60px` overshoot at `progress > 0.98` so coffee fills behind the navbar with zero cream gap at the bottom of scroll. Liquid opacity stays capped (`<= 0.58`) for readability.
- **Kettle & Spout Tracking**: On the Dashboard (`/` and `/dashboard`), the ceramic kettle SVG sits at the top-right corner (`coffee-pot-source`) and pours only while scrolling (stopping ~1s after idle). Its `<circle ref={spoutAnchorRef}>` is transformed via `getScreenCTM()` so the stream starts inside the spout opening, curves out, and falls straight.
- **Draw Order**: `<canvas>` (stream + waves + splashes + bubbles + steam) renders before the kettle SVG so the spout mouth overlaps the stream start.
- **Calm Non-Dashboard Mode (`calmLiquidOnly`)**: Other routes hide the kettle and stream and render only the soft ambient liquid (`#3a2616`→`#5a3b22` with `#8a6a48` foam in dark mode). Inside the Book Reader and Live Reading Rooms, `simplified` renders a flat low-opacity tint.

---

## 3. Soothing Background Audio & Steaming Cup (`BackgroundAudioPlayer.tsx`)

- Bottom-left floating control features a tiny steaming ceramic cup (`steaming-coffee-cup`) beside the round music button, hover/focus mini volume slider (`default 0.25`), and Cafe/Rain toggle (`/audio/rain.mp3` at `0.1`), auto-pausing inside Silent Reading Rooms.
