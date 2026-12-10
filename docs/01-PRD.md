# Lamplit — Product Requirements Document (PRD)

**Tagline:** Read. Connect. Grow.  
**Product Type:** Student-focused Digital Library, Virtual Reading Rooms & Social Reading Community  

---

## 1. Problem & Vision

Students—whether preparing for competitive exams, studying academic texts, or reading for personal growth—often struggle with reading consistency and isolation. Solo reading lacks accountability, while traditional study groups often turn into distracting chats.

**Lamplit** solves this by combining:
1. **A Digital Library** curated with public-domain classics and legally shared student resources, paired with a distraction-free digital reader, bookmarks, notes, and progress tracking.
2. **Virtual Reading Rooms ("Silent Together")**, where students join themed reading spaces, see live participant presence without pressure to chat, and read in sync using a shared reading timer.
3. **Social Reading & Accountability**, enabling discussion modes, book clubs, reviews, and personal reading goals.

---

## 2. Target Audience

- **Academic Readers:** University and college students reading textbooks, papers, and reference material.
- **Competitive Exam Aspirants:** Students maintaining long, disciplined daily reading blocks.
- **Casual & Literary Readers:** Students building a consistent leisure reading habit.
- **Group Readers:** Friends, study circles, and campus book clubs reading together.

---

## 3. User Roles & Permissions

| Role | Description | Key Capabilities |
| :--- | :--- | :--- |
| **Reader** (`reader`) | Default authenticated student role | Browse library, read books, manage personal bookshelf/bookmarks/notes, join public/private rooms, update presence privacy, write reviews, report abuse |
| **Room Host** (`host` / room creator) | Contextual role on rooms they create or are transferred | Create/edit/lock rooms, generate invite links/codes, control shared timer, toggle Silent/Discussion mode, remove participants, transfer host role |
| **Administrator** (`admin`) | Platform moderator & operator | Manage catalogue books & categories, import public-domain books, review moderation reports, suspend/warn users, close/archive violating rooms |

---

## 4. Core Product Areas

### A. Digital Library (MVP)
- Browse catalogue by genre/category and search by title, author, or keywords.
- Book details page with synopsis, metadata, category, rating summary, reviews, and bookshelf actions.
- Integrated digital reader with chapter/page navigation and reader customization (font size, line spacing, light/sepia/night theme).
- Personal bookshelf with reading statuses: **Want to Read**, **Currently Reading**, **Completed**.
- Bookmarks, reading progress tracking (percentage & position), personal notes, and highlights (private by default).
- Ratings and reviews per book.
- Student Resources section for legally shared public-domain/open-license study material.

### B. Virtual Reading Rooms — Main USP (MVP)
- Public rooms (discoverable in directory) and Private rooms (join via 6-character room code or invite link).
- Five swappable room themes (CSS token presets): **Cozy Library**, **Rainy Day Reading**, **Midnight Library**, **Vintage Library**, **Modern Study Room**.
- **Real-time Participant Presence ("Silent Together"):** Live list of active readers with privacy options (`show name`, `anonymous`, `hidden`).
- **Shared Reading Timer:** Server/host-controlled synchronized countdown timer (start, pause, reset, set duration) visible in real time to all room participants.
- **Silent Mode vs. Discussion Mode:** In Silent Mode, chat input is disabled so readers focus together without interruption; in Discussion Mode, participants can exchange room messages.
- **Capacity Management:** Configurable max participants enforced server-side / data-layer-side.
- **Host Controls:** Lock/unlock room, remove participant, transfer host ownership.
- **Session History:** Log completed reading sessions (room, book, duration, timestamp) to user progress.

### C. Moderation & Safety (MVP)
- Users can report rooms, users, or messages/reviews with a reason.
- Room hosts can remove disruptive participants or lock rooms.
- Administrators have a Moderation Queue to inspect reports and resolve/dismiss them or deactivate offending content/users.

### D. Community (Phase 4 — Optional)
- Book clubs, chapter-wise discussions, shared quotes, reading updates feed, follow users, comments/reactions, reading partners, and group challenges.

### E. Productivity & Gamification (Phase 5 — Optional)
- Daily reading goals, Pomodoro timer integration, streak calendar, weekly/monthly statistics, reading planner, semester reading lists, exam prep rooms, badges, and milestone achievements.

### F. Out of Scope
- AI summaries/assistants/recommendations (explicitly out of scope for now).
- Audiobooks.
- Competitive global leaderboards.

---

## 5. Navigation Structure

Primary navigation (left sidebar on desktop, top bar / drawer on mobile):
1. **Dashboard** (`/dashboard`)
2. **Explore Library** (`/library`)
3. **Reading Rooms** (`/rooms`)
4. **Community** (`/community` — Phase 4 placeholder or active in Phase 4)
5. **My Books** (`/my-books`)
6. **My Progress** (`/progress`)
7. **Profile & Settings** (`/settings`)
8. *(Admin only)* **Moderation & Admin** (`/admin`)

---

## 6. Success Criteria (MVP)

1. Users can register, log in, edit their profile, and view their dashboard.
2. Users can search/filter public-domain books, open the reader, customize typography, save bookmarks/notes/highlights, and track progress.
3. Two simultaneous user sessions can join the same reading room, see each other in real time (respecting privacy settings), and share one synchronized timer.
4. Host controls (lock, kick, transfer), room capacity limits, reporting, and admin moderation queue function end-to-end with enforced authorization.
5. Zero external setup required to run locally via the mock adapter, and one `.env` configuration to switch to live Supabase.
