# Lamplit — UI & Design Token Notes

Lamplit uses a warm coffee-house aesthetic (`#faf5ec` cream, `#eadbc8` latte, `#a06e3f`/`#a8703a` caramel brown, `#2b1608`/`#3b2418` espresso) with a 100vh warm lamp Hero, real book cover imagery, a scroll-driven `<CoffeePour />` canvas splash effect, soothing ambient background audio, and a two-page Book Flip Reader.

---

## 1. Design Tokens & Typography (`apps/web/src/index.css` & `tailwind.config.ts`)

All colors, fonts, shadows, and theme presets live in **`apps/web/src/index.css`** (plus `--*-rgb` triplets) and are mapped in **`apps/web/tailwind.config.ts`**.

### Palette & WCAG AA Contrast
- `--cream`: `#FAF5EC` (page background, steamed-milk surface)
- `--latte`: `#EADBC8` (frosted cards at 20% alpha with `backdrop-blur-[4px]`)
- `--oat`: `#D9C3A5` (borders, dividers)
- `--foam`: `#D9B88A` (crema foam layer on coffee surface)
- `--caramel`: `#A06E3F` (primary buttons, links, active nav; darkened from `#B9824F` for WCAG AA contrast with `--cream` text)
- `--mocha`: `#7B5239` (headings, icons)
- `--coffee`: `#5A3A29` (main coffee body)
- `--espresso`: `#3B2418` & `--espresso-deep`: `#2B1608` (body text, deep coffee pour gradient, footer)
- `--sage-accent`: `#8A9A7B` (online presence dots, earned milestone badges)

---

## 2. 100vh Hero & Scroll Reveal (`DashboardPage.tsx`)

- Full-viewport hero (`min-h-[calc(100vh-5rem)]`) centering `"Lamplit"` (`clamp(64px, 11vw, 140px)` serif) and `"Read. Connect. Grow."` over a breathing warm lamp radial glow (`.lamplit-lamp-glow`), with an animated `"Scroll down"` cue at the bottom.
- Dashboard overview cards appear below the hero using `framer-motion` `whileInView` (`viewport={{ once: true }}`).

---

## 3. Book Covers (`BookCover.tsx`)

- Seeded with real Project Gutenberg public-domain cover URLs (`pg1342`, `pg84`, `pg11`, `pg132`, `pg2680`) and Open Library ISBN lookup (`https://covers.openlibrary.org/b/isbn/{ISBN}-L.jpg?default=false`), with automatic `onError` fallback to the styled Lamplit placeholder.
- Uses `2:3` aspect ratio (`aspect-[2/3]`), `6px` rounded corners, left book-spine shadow, soft espresso drop shadow, `loading="lazy"`, and subtle 3D tilt + lift on hover.

---

## 4. `<CoffeePour />` & `<LiquidLayer />` (`apps/web/src/components/effects/`)

- `<CoffeePour />` (`position: fixed; inset: 0; pointer-events: none; z-[5]`) uses `framer-motion` `useScroll` + `useTransform` and a single capped-DPR (`<= 2`) `<canvas>` plus an SVG `#lamplit-gooey` (`feGaussianBlur` + `feColorMatrix`) stream merge layer:
  - Wobbling curved coffee stream from top (`#2b1608` → `#a8703a`) scaling in thickness with scroll progress.
  - 2-wave rising coffee pool with `#d9b88a` crema foam crest & glossy specular highlight.
  - Gravity splash droplets (20–40) + expanding surface ripples at the stream impact point, rising bubbles, and drifting steam wisps.
  - Pauses when `document.hidden` is true, renders a static frame under `prefers-reduced-motion: reduce`, switches to darker tones in `.dark` mode, and simplifies to a flat tint inside the Reader and Live Rooms.
- `<LiquidLayer />` (`level`, `waveAmplitude`, `colors`, `bubbleCount`, `simplified`, `disabled`) remains available alongside `updateSubmergedElements` for `--fg-current` color flipping and `--split-y` waterline split headings.

---

## 5. Soothing Background Audio (`BackgroundAudioPlayer.tsx`)

- Floating bottom-left button with hover/focus mini volume slider (`default 0.25`) and optional Cafe/Rain ambience toggle (`/audio/rain.mp3` at `0.1`).
- Auto-starts `/audio/lamplit-ambient.mp3` (CC0 synthesized ambient loop; replaceable with any Pixabay/FMA CC0 track) on the user's first `click`, `scroll`, or `keydown` with a `3s` fade-in, persisting preferences in `localStorage`.
- Automatically pauses when entering a Silent Reading Room (`lamplit:room-mode`) and resumes when leaving.
