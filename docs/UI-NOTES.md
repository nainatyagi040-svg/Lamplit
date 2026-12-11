# Lamplit — UI & Design Token Notes

Lamplit uses a warm coffee-house aesthetic (`--cream`, `--latte`, `--oat`, `--caramel`, `--mocha`, `--coffee`, `--espresso`, `--sage-accent`) with a scroll-first workspace, a realistic `<LiquidLayer />` coffee-pour scroll effect, submerged text flipping, and a two-page Book Flip Reader.

---

## 1. Design Tokens & Typography (`apps/web/src/index.css` & `tailwind.config.ts`)

All colors, fonts, shadows, and theme presets live in **`apps/web/src/index.css`** (plus RGB triplets `--*-rgb` for Tailwind opacity modifiers) and are mapped in **`apps/web/tailwind.config.ts`**. Never hardcode colors or fonts in components.

### Coffee-House Palette & WCAG AA Contrast
- `--cream`: `#FBF5EC` (page background, steamed-milk surface; `--background`)
- `--latte`: `#EADBC8` (semi-transparent frosted cards/surfaces at 20% alpha with `backdrop-blur-[4px]`)
- `--oat`: `#D9C3A5` (borders, dividers, subtle fills; `--border`, `--muted`)
- `--caramel`: `#A06E3F` (primary buttons, active nav, surface of coffee gradient; darkened from `#B9824F` after WCAG AA contrast check with `--cream` text)
- `--mocha`: `#7B5239` (headings, icons, middle coffee wave; `6.23:1` on `--cream`)
- `--coffee`: `#5A3A29` (main coffee body & back wave; `9.35:1` with `--cream`)
- `--espresso`: `#3B2418` (body text on light, front coffee wave, deep bottom gradient, footer; `13.35:1` on `--cream`)
- `--sage-accent`: `#8A9A7B` (small accents only: online presence dots, success badges; `4.81:1` with `--espresso` text)
- `--fg-current` / `--border-current`: CSS variables updated dynamically on `[data-submerge]` elements so submerged cards, buttons, borders, and text flip smoothly to `--cream` (`5.79:1` on frosted `--latte/20` over `--coffee`, `9.35:1`–`13.35:1` directly over `--coffee`/`--espresso`).

### Reading Room & Reader Themes
- `[data-room-theme="..."]` in `index.css` defines the 5 swappable Reading Room themes: `cozy_library`, `rainy_day`, `midnight_library` (soft `--espresso` with `--cream` text), `vintage_library`, and `modern_study`.
- `[data-reader-theme="..."]` defines `light`, `sepia`, and `night`.

---

## 2. `<LiquidLayer />` (`apps/web/src/components/effects/LiquidLayer.tsx`)

The page behaves like a glass filling with coffee as the user scrolls (`z-index: 0; pointer-events: none`), while transparent page sections and frosted translucent cards sit above (`z-index: 10`).

### Tunable Props
| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `level` | `number` (`0–0.85`) | scroll-driven (`0.08–0.85`) | Optional controlled fill ratio override. When omitted, tracks smoothed scroll progress via exponential lerp. |
| `waveAmplitude` | `number` (`6–18`) | `10` | Base wave height in px. Increases slightly with scroll velocity ("sloshing") and eases back to calm. |
| `colors` | `LiquidLayerColors` | CSS tokens | Override `{ surface, mid, deep, crema, middleWave }` (`--caramel`, `--coffee`, `--espresso`, `--cream`, `--mocha`). |
| `bubbleCount` | `number` (`0–30`) | `26` | Rising `2–6px` bubbles/specks drawn on a DPR-capped (`<= 1.5`) `<canvas>` strictly below the waterline. |
| `simplified` | `boolean` | `false` | Renders a calm flat coffee tint (`bg-coffee/[0.06]`) with no waves, bubbles, or text flipping inside the Reader and Live Rooms. |
| `disabled` | `boolean` | `false` | Completely hides the layer. |

### Visual & Performance Details
- **Three layered waves**: Back wave (`--coffee`, 35%), Middle wave (`--mocha`, 50%, opposite direction), Front wave (`--espresso`, 70%) with a `6px` `--cream` **"crema" foam crest** and `2px` specular meniscus line.
- **Surface refraction strip**: A `28px` strip positioned at the waterline uses an SVG `feTurbulence` + `feDisplacementMap` (`scale="4"`) filter only at the surface.
- **Submerged color flip & split headings**: Throttled rAF checks `[data-submerge]` vertical centers against `surfaceY`, and sets `--split-y` on `[data-submerge-split]` headings crossing the waterline using `background-clip: text`.
- **Adaptive FPS & Reduced Motion**: Automatically pauses when `document.hidden`, degrades waves/bubbles/displacement if FPS drops, and under `prefers-reduced-motion: reduce` renders a static partial fill (`24%`) with instant scroll color flips and zero wave/bubble/intro motion.

---

## 3. Book Flip Reader (`BookFlipReader.tsx` & `pagination.ts`)

- Code-split via `React.lazy` in `ReaderPage.tsx`.
- `pagination.ts` recomputes page breaks on container resize (`ResizeObserver`) and `fontSize` / `lineHeight` changes.
- Two-page spread on desktop (`>= 768px`), single page on mobile, with click/drag/swipe/arrow-key navigation and a plain **Scroll Mode** fallback toggle.
