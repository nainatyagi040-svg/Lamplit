# Lamplit — Monorepo Folder Structure

```text
lamplit/
├── .env.example
├── .gitignore
├── package.json                  # Root workspace scripts (dev, build, lint, test, typecheck)
├── vercel.json                   # Vercel deployment config for apps/web
├── render.yaml                   # Render deployment config for apps/api
├── README.md
│
├── docs/
│   ├── 01-PRD.md
│   ├── 02-ARCHITECTURE.md
│   ├── 03-DATABASE.md
│   ├── 04-API.md
│   ├── 05-FOLDER-STRUCTURE.md
│   ├── 06-DEPENDENCIES.md
│   ├── 07-IMPLEMENTATION-CHECKLIST.md
│   ├── 08-MVP-PLAN.md
│   ├── UI-NOTES.md
│   ├── DECISIONS.md
│   └── FINAL-REPORT.md
│
├── supabase/
│   ├── migrations/
│   │   └── 0001_initial_schema.sql
│   └── seed.sql
│
├── apps/
│   ├── api/                      # Node.js + Express + TypeScript (lamplit-api)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vitest.config.ts
│   │   └── src/
│   │       ├── index.ts
│   │       ├── app.ts
│   │       ├── config/env.ts
│   │       ├── lib/supabaseAdmin.ts
│   │       ├── middleware/auth.ts
│   │       ├── middleware/rateLimit.ts
│   │       ├── middleware/errorHandler.ts
│   │       ├── routes/health.ts
│   │       ├── routes/admin.ts
│   │       ├── routes/uploads.ts
│   │       ├── scripts/importPublicDomain.ts
│   │       └── __tests__/
│   │
│   └── web/                      # React + Vite + TypeScript (lamplit-web)
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts
│       ├── tailwind.config.ts
│       ├── postcss.config.js
│       ├── index.html
│       └── src/
│           ├── main.tsx
│           ├── App.tsx
│           ├── index.css         # Single source of truth for design & room theme tokens
│           ├── types/domain.ts   # Shared TypeScript interfaces & Zod schemas
│           ├── lib/
│           │   ├── utils.ts
│           │   ├── supabase.ts
│           │   └── data/
│           │       ├── client.ts         # IDataClient interface + factory
│           │       ├── supabaseAdapter.ts
│           │       ├── mockAdapter.ts
│           │       └── seedData.ts       # Public-domain books & demo accounts
│           ├── components/
│           │   ├── ui/                   # Stock shadcn/ui primitives
│           │   └── layout/               # AppShell, Sidebar, MobileNav, ProtectedRoute
│           ├── features/
│           │   ├── auth/                 # Login, Register, AuthContext
│           │   ├── dashboard/            # Dashboard page & summary cards
│           │   ├── library/              # Catalogue, BookDetails, Reader, Bookshelf, Resources
│           │   ├── rooms/                # RoomList, CreateRoom, JoinByCode, RoomView, Timer, Presence
│           │   ├── progress/             # ReadingSessions, Goals, Progress page
│           │   ├── profile/              # Profile & Settings page
│           │   ├── admin/                # Moderation Queue & Admin Book Import
│           │   └── community/            # Phase 4 (optional)
│           └── __tests__/
```
