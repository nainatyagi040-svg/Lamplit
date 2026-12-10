# Lamplit — UI & Design Token Notes

Lamplit uses a calm, minimalist ivory-and-sage aesthetic with a scroll-first workspace, a subtle scroll-driven coffee-fill backdrop, and a two-page Book Flip Reader.

---

## 1. Design Tokens & Typography (`apps/web/src/index.css` & `tailwind.config.ts`)

All colors, fonts, and theme presets live in **`apps/web/src/index.css`** (and are exposed to Tailwind utilities in **`apps/web/tailwind.config.ts`**). Never hardcode hex colors or font names in components.

### Core Palette
- `--ivory`: `#FAF7EE` (page background `--background`)
- `--pale-sage`: `#DCE5D2` (sections, cards, secondary surfaces `--secondary`, `--accent`)
- `--forest-sage`: `#5E7260` (primary buttons, links, active accents `--primary`)
- `--forest-deep`: `#3F4F41` (muted/secondary text on light `--muted-foreground`)
- `--coffee`: `#6B4A35` & `--coffee-dark`: `#4A3224` (**used exclusively** by the Pour-Coffee scroll layer)
- `--warm-ink`: `#2E2A25` (neutral warm body text `--foreground`)

### Typography
- Headings (`h1`, `h2`, `h3`, `.font-heading`): **`--font-serif`** (`Lora`, Georgia, serif)
- Body & UI controls: **`--font-sans`** (`Inter`, system-ui, sans-serif)
- Loaded via Google Fonts in `apps/web/index.html` with local system fallbacks.

### Reading Room & Reader Themes
- `[data-room-theme="..."]` in `index.css` provides the 5 swappable Reading Room presets within the ivory/sage/forest palette family (`cozy_library`, `rainy_day`, `midnight_library`, `vintage_library`, `modern_study`). `midnight_library` uses a soft forest-slate (`hsl(128 13% 20%)`), never pure black.
- `[data-reader-theme="..."]` provides `light` (Ivory Light), `sepia` (Warm Sepia), and `night` (Soft Forest Night).

---

## 2. Scroll-First Architecture (`ScrollWorkspacePage` & `AppShell`)

- `apps/web/src/components/layout/ScrollWorkspacePage.tsx` renders Dashboard, Explore Library, Reading Rooms, Community, My Books, and My Progress as full-width vertical sections (`#dashboard`, `#library`, `#rooms`, `#community`, `#my-books`, `#progress`).
- `AppShell.tsx` provides a sticky top navigation bar (`IntersectionObserver` highlights the active section and keeps `window.location.hash` in sync).
- `ProgressiveSectionList.tsx` loads cards progressively as the user scrolls using an `IntersectionObserver` sentinel (plus an accessible "Load more" button).
- Focus views (`/library/:bookId`, `/library/:bookId/read`, `/rooms/:roomId`, `/settings`, `/admin`) open as dedicated routes that restore the saved workspace scroll position (`sessionStorage`) on return.

---

## 3. Pour-Coffee Scroll Effect (`PourCoffeeBackground.tsx`)

- Located at `apps/web/src/components/effects/PourCoffeeBackground.tsx`.
- Fixed full-viewport backdrop (`pointer-events: none; z-0`) containing an inline SVG with two layered sine-wave paths (`--coffee` and `--coffee-dark`) animated horizontally via CSS keyframes (`.lamplit-wave-slow` / `.lamplit-wave-fast`).
- Vertical fill height (`8%` to `88%`) is updated via passive `scroll` + `requestAnimationFrame` using GPU `transform: translate3d(...)` and `will-change: transform`.
- Opacity is kept subtle (`8%–11%`) behind cards and text to preserve high contrast at every scroll level.
- Automatically disabled inside the Digital Reader (`/read`) and Live Reading Rooms (`/rooms/:roomId`).
- Under `prefers-reduced-motion: reduce`, renders a static `26%` partial fill with all wave and reveal animations disabled.

---

## 4. Book Flip Reader (`BookFlipReader.tsx` & `pagination.ts`)

- Located at `apps/web/src/features/library/BookFlipReader.tsx` and lazy-loaded inside `ReaderPage.tsx` via `React.lazy`.
- `pagination.ts` (`paginateChapters`) dynamically splits chapters into pages based on container width/height (`ResizeObserver`) and `fontSize` / `lineHeight` settings.
- Displays a **two-page spread** on desktop (`>= 768px`) and a **single page** on mobile, supporting click-to-flip, pointer drag/swipe, and Left/Right arrow keys.
- Includes a **Scroll Mode** toggle (`viewMode === 'scroll'`) for accessibility, automatically defaulting to Scroll Mode when `prefers-reduced-motion: reduce` is active.
