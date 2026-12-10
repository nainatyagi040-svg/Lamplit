# Lamplit — MVP Plan

## 1. MVP Scope (Must Be Fully Working)
1. **Registration & Login:** Email/password signup and login with role initialization (`reader`) and seeded demo accounts (`reader`, `admin`) for instant testing.
2. **Profile & Dashboard:** Editable student profile, privacy defaults, reading summary cards, active bookshelf shortcut, recent rooms.
3. **Catalogue with Search & Categories:** Browse public-domain classics + student resources by category or keyword search.
4. **Book Details & Digital Reader:** Book metadata, cover or clean title placeholder, chapter reader with font size, line spacing, and light/sepia/night themes.
5. **Personal Bookshelf & Bookmarks:** Shelf states (`Want to Read`, `Currently Reading`, `Completed`), bookmarks, private notes & highlights, ratings & reviews.
6. **Create & Join Reading Rooms:** Public & private rooms, 6-char room code, copyable invite link, 5 swappable theme presets.
7. **Real-Time Participant Presence:** "Silent Together" live presence list honoring `show_name`, `anonymous`, and `hidden` privacy settings.
8. **Shared Reading Timer & Silent/Discussion Modes:** Host-controlled synchronized countdown timer; Silent Mode disables chat, Discussion Mode enables real-time chat.
9. **Reading Progress Tracker:** Automatic & manual reading session logging, progress percentage per book, `My Progress` view.
10. **Basic Room & User Moderation:** Host controls (lock room, kick participant, transfer host), user report flow, Admin Moderation Queue backed by Express admin routes.

## 2. Explicit Non-MVP Deferrals
- Book clubs, followers, quotes feed (Phase 4)
- Streak calendar, badges, semester lists, exam prep presets (Phase 5)
- AI features, audiobooks, leaderboards (Out of scope)
