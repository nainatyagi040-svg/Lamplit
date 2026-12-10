# Lamplit — UI & Design Token Notes

Lamplit's UI is intentionally minimal and stock shadcn/ui so it can be globally restyled later from a single location.

## 1. Where Tokens Live

1. **`apps/web/src/index.css`**
   - `:root` defines all base palette colors (`--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`), `--radius`, and typography variables (`--font-sans`, `--font-serif`, `--font-mono`).
   - `.dark` provides optional dark mode token overrides.
   - `[data-room-theme="..."]` defines the 5 swappable **Virtual Reading Room** themes:
     - `cozy_library` ("Cozy Library")
     - `rainy_day` ("Rainy Day Reading")
     - `midnight_library` ("Midnight Library")
     - `vintage_library` ("Vintage Library")
     - `modern_study` ("Modern Study Room")
   - `[data-reader-theme="..."]` defines the 3 **Digital Reader** presets: `light`, `sepia`, `night`.
   - `@media (prefers-reduced-motion: reduce)` disables transitions/animations globally.

2. **`apps/web/tailwind.config.ts`**
   - Maps Tailwind utility classes (`bg-background`, `text-foreground`, `bg-primary`, `rounded-lg`, `font-sans`, `font-serif`, etc.) directly to the CSS variables in `index.css`.

## 2. How to Restyle Globally

- **Change colors, borders, or radius:** Edit the HSL/CSS variables in `apps/web/src/index.css` under `:root` (or `[data-room-theme="..."]` for room themes).
- **Change fonts:** Update `--font-sans` and `--font-serif` in `apps/web/src/index.css` and load your font in `apps/web/index.html`.
- **Component styling:** All primitives in `apps/web/src/components/ui/` use semantic Tailwind token classes (`bg-card`, `text-muted-foreground`, `border-border`) with zero hardcoded hex colors or inline font families.

## 3. Accessibility & Layout Conventions

- Left sidebar on desktop (`md:flex`), collapsing to a top header + slide-over navigation drawer on mobile.
- Semantic landmarks (`<header>`, `<nav>`, `<main>`), explicit `<label htmlFor="...">` associations, keyboard-accessible buttons/dialogs, and visible `:focus-visible` outlines.
- Book covers render `<img src={coverUrl} ... />` when available, or a clean token-styled placeholder block displaying the book title and author.
