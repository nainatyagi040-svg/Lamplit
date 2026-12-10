# Lamplit — UI & Design Token Notes

Lamplit uses a warm coffee-house aesthetic (`--cream`, `--latte`, `--oat`, `--caramel`, `--mocha`, `--coffee`, `--espresso`, `--sage-accent`) with a scroll-first workspace, a three-wave Pour-Coffee scroll backdrop, and a two-page Book Flip Reader.

---

## 1. Design Tokens & Typography (`apps/web/src/index.css` & `tailwind.config.ts`)

All colors, fonts, shadows, and theme presets live in **`apps/web/src/index.css`** and are exposed to Tailwind utilities in **`apps/web/tailwind.config.ts`**. Never hardcode colors or fonts in components.

### Coffee-House Palette & WCAG AA Contrast
- `--cream`: `#FBF5EC` (page background, steamed-milk surface; `--background`)
- `--latte`: `#EADBC8` (sections, cards, surfaces; `--secondary`, `--accent`)
- `--oat`: `#D9C3A5` (borders, dividers, subtle fills; `--border`, `--muted`)
- `--caramel`: `#A06E3F` (primary buttons, links, active nav; darkened from `#B9824F` after WCAG AA contrast check with `--cream` text: `#B9824F` was `3.04:1`, `#A06E3F` reaches `4.04:1`)
- `--mocha`: `#7B5239` (headings, secondary accents, icons; `6.23:1` on `--cream`, `4.98:1` on `--latte`)
- `--coffee`: `#5A3A29` (Pour-Coffee main body & back wave; `9.35:1` with `--cream`)
- `--espresso`: `#3B2418` (body text on light, Pour-Coffee front wave, footer; `13.35:1` on `--cream`, `10.65:1` on `--latte`)
- `--sage-accent`: `#8A9A7B` (small accents only: online presence dots, success badges; `4.81:1` with `--espresso` text)
- `--shadow-soft`: `0 6px 20px -6px rgb(59 36 24 / 0.14)` (low-opacity espresso-tinted soft shadow)

### Typography
- Headings (`h1`, `h2`, `h3`, `.font-heading`): **`--font-serif`** (`Lora`, Georgia, serif) colored with `--mocha` on light backgrounds
- Body & UI controls: **`--font-sans`** (`Inter`, system-ui, sans-serif) colored with `--espresso`

### Reading Room & Reader Themes
- `[data-room-theme="..."]` in `index.css` provides the 5 swappable Reading Room themes within this palette family:
  - `cozy_library`: warm `--latte` and `--caramel`
  - `rainy_day`: muted grey-brown with `--sage-accent`
  - `midnight_library`: soft deep `--espresso` with `--cream` text (never pure black)
  - `vintage_library`: aged `--oat` and `--mocha` slightly yellowed paper tone
  - `modern_study`: `--cream` and light `--mocha` minimal-contrast study surface
- `[data-reader-theme="..."]` provides `light` (Cream), `sepia` (Warm Latte), and `night` (Soft Espresso).

---

## 2. Scroll-First Architecture (`ScrollWorkspacePage` & `AppShell`)

- `ScrollWorkspacePage.tsx` renders Dashboard, Explore Library, Reading Rooms, Community, My Books, and My Progress as opaque `--cream` / `--latte` section cards on one continuous vertical scroll, keeping every word at full WCAG AA contrast above the rising coffee background.
- `AppShell.tsx` provides a sticky top navigation bar (`IntersectionObserver` active state + `#hash` sync) and an `--espresso` footer with `--cream` text.
- `ProgressiveSectionList.tsx` loads items progressively on scroll via `IntersectionObserver`.

---

## 3. Pour-Coffee Scroll Effect (`PourCoffeeBackground.tsx`)

- Fixed full-viewport backdrop (`pointer-events: none; z-0`) over the `--cream` background so the page reads like coffee poured into a steamed-milk cup.
- Three layered SVG sine-wave paths:
  - Back wave: `--coffee` at `35%` opacity (`.lamplit-wave-slow`)
  - Middle wave: `--mocha` at `50%` opacity (`.lamplit-wave-mid`)
  - Front wave: `--espresso` at `70%` opacity (`.lamplit-wave-fast`) with a `4px` `--cream` **"crema" foam line** along the top crest
- Vertical rise (`8%` to `88%`) uses `requestAnimationFrame` + passive `scroll` listener with GPU `transform: translate3d(...)`.
- Disabled inside the Digital Reader (`/read`) and Live Reading Rooms (`/rooms/:roomId`). Under `prefers-reduced-motion: reduce`, displays a static `26%` partial fill with no wave motion.

---

## 4. Book Flip Reader (`BookFlipReader.tsx` & `pagination.ts`)

- Code-split via `React.lazy` in `ReaderPage.tsx`.
- `pagination.ts` recomputes page breaks on container resize (`ResizeObserver`) and `fontSize` / `lineHeight` changes.
- Two-page spread on desktop (`>= 768px`), single page on mobile, with click/drag/swipe/arrow-key navigation and a plain **Scroll Mode** fallback toggle.
