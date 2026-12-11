# Lamplit — UI & Design Token Notes

Lamplit pairs a warm cream/espresso light theme with a calm warm-charcoal dark mode, frosted opaque-glass surfaces for guaranteed WCAG AA readability, a 100vh lamp Hero, Caveat cursive micro-copy, real Project Gutenberg/Open Library covers, a spout-anchored `<CoffeePour />` canvas, and a floating ambient audio control with a steaming cup icon.

---

## 1. Design Tokens & Typography (`apps/web/src/index.css` & `tailwind.config.ts`)

### Light Mode Tokens
- `--cream`: `#FAF5EC` (page background), `--surface-glass`: `rgba(255, 250, 242, 0.92)` with `backdrop-blur-[8px]` and `--surface-border`: `rgba(123, 82, 57, 0.16)`
- `--foreground`: `#3B2418` (`13.92:1` on `#FFFAF2`), `--muted-foreground`: `#6B4730` (`7.87:1` on `#FFFAF2`)
- `--caramel`: `#A06E3F` (buttons, active nav pill), `--mocha`: `#7B5239` (headings, icons), `--foam`: `#D9B88A`

### Soothing Dark Mode Tokens (`.dark`, `300ms` smooth transition)
- Page background: `#1c1917` → `#231d1a` subtle vertical gradient (grain overlay removed in dark mode)
- `--surface-glass`: `rgba(38, 32, 30, 0.92)` (`--card`: `#2a2320`), `--surface-border`: `rgba(255, 235, 210, 0.08)`
- `--foreground`: `#f3e9dc` (`14.57:1` on `#1c1917`, `12.87:1` on `#2a2320`)
- `--muted-foreground`: `#bfae9b` (`8.11:1` on `#1c1917`, `7.17:1` on `#2a2320`)
- `--primary`: muted amber `#c9955a` with `#1c1917` text (`6.60:1`)

### Typography
- Headings: **`--font-serif`** (`Lora`)
- Body/UI: **`--font-sans`** (`Inter`)
- Cursive accents: **`--font-cursive`** (`Caveat`, `font-display: swap`) — Hero tagline `"A cup of coffee, a page at a time."` (1.6s handwriting reveal), Explore Library `"Brew a cup, find your next chapter."`, and Reading Rooms `"Grab your coffee, find your quiet corner."`.

---

## 2. Layering & `<CoffeePour />` (`apps/web/src/components/effects/CoffeePour.tsx`)

- `<CoffeePour />` is fixed at **`z-0`** (`pointer-events: none`), while `<main>` and `<footer>` sit at **`z-[1]`** and the sticky navbar sits at **`z-40`**.
- **Kettle & Spout Tracking**: On the Dashboard (`/` and `/dashboard`), the ceramic kettle SVG sits at the top-right corner (`coffee-pot-source`) and tilts from `-16deg` (idle) to `-40deg` (pouring) when scrolling. Its `<circle ref={spoutAnchorRef}>` is transformed via `getScreenCTM()` so the stream starts precisely inside the spout mouth across resizes and sway motion.
- **Draw Order**: `<canvas>` (stream + waves + splashes + bubbles + steam) renders before the kettle SVG so the spout mouth overlaps the stream start and coffee visibly emerges from it.
- **Calm Non-Dashboard Mode (`calmLiquidOnly`)**: Other routes hide the kettle and stream and render only the soft ambient liquid (`0.58–0.64` opacity; dark roast `#3a2616`→`#5a3b22` with `#8a6a48` foam in dark mode). Inside the Book Reader and Live Reading Rooms, `simplified` renders a flat low-opacity tint.

---

## 3. Soothing Background Audio & Steaming Cup (`BackgroundAudioPlayer.tsx`)

- Bottom-left floating control features a tiny steaming ceramic cup (`steaming-coffee-cup`) beside the round music button, hover/focus mini volume slider (`default 0.25`), and Cafe/Rain toggle (`/audio/rain.mp3` at `0.1`), auto-pausing inside Silent Reading Rooms.
