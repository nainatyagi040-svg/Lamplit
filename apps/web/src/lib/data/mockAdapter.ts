import { isReadable } from '@/lib/bookText';
import type {
  Book,
  BookClub,
  Bookmark,
  BookshelfStatus,
  Category,
  CommunityUpdate,
  DiscussionMessage,
  PresencePrivacy,
  Profile,
  ReaderPreferences,
  ReadingGoal,
  ReadingNote,
  ReadingRoom,
  ReadingSession,
  Report,
  ReportStatus,
  ReportTargetType,
  Review,
  RoomMember,
  RoomMode,
  RoomPresencePeer,
  RoomTheme,
  RoomVisibility,
  SemesterList,
  UserBook,
} from '@/types/domain';
import type { AuthSession, IDataClient, RoomRealtimeCallbacks } from './client';
import { createInitialSeedState, type MockDbState } from './seedData';

const DB_STORAGE_KEY = 'lamplit_mock_db_v1';
const RETIRED_BOOK_IDS = new Set([
  '22222222-2222-2222-2222-222222222201',
  '22222222-2222-2222-2222-222222222202',
]);
const SESSION_STORAGE_KEY = 'lamplit_mock_session_v1';
const PRESENCE_PREFIX = 'lamplit_mock_presence_v1_';
const CHANNEL_NAME = 'lamplit-realtime-v1';

// Shared in-process bus for Vitest multi-client testing & single-tab events
const localBus = new EventTarget();
const memoryPresenceStore = new Map<string, Record<string, RoomPresencePeer>>();
let memoryDbFallback: MockDbState | null = null;

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function removeRetiredBooks(db: MockDbState): MockDbState {
  if (!db.books.some((book) => RETIRED_BOOK_IDS.has(book.id))) return db;

  const retain = ({ bookId }: { bookId: string }) => !RETIRED_BOOK_IDS.has(bookId);
  const unlink = <T extends { bookId: string | null; bookTitle?: string | null }>(item: T): T =>
    item.bookId && RETIRED_BOOK_IDS.has(item.bookId)
      ? { ...item, bookId: null, bookTitle: null }
      : item;
  const retiredReviews = new Set(db.reviews.filter((review) => !retain(review)).map(({ id }) => id));

  db.books = db.books.filter(({ id }) => !RETIRED_BOOK_IDS.has(id));
  db.userBooks = db.userBooks.filter(retain);
  db.bookmarks = db.bookmarks.filter(retain);
  db.readingNotes = db.readingNotes.filter(retain);
  db.reviews = db.reviews.filter(retain);
  db.reports = db.reports.filter((report) => report.targetType !== 'review' || !retiredReviews.has(report.targetId));
  db.rooms = db.rooms.map(unlink);
  db.discussions = db.discussions.map(unlink);
  db.sessions = db.sessions.map(unlink);
  db.bookClubs = db.bookClubs.map(unlink);
  db.communityUpdates = db.communityUpdates.map(unlink);
  db.semesterLists = db.semesterLists.map((list) => ({
    ...list,
    bookIds: list.bookIds.filter((id) => !RETIRED_BOOK_IDS.has(id)),
  }));
  writeDb(db);
  return db;
}

function readDb(): MockDbState {
  if (!import.meta.env.PROD && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        return removeRetiredBooks(JSON.parse(raw) as MockDbState);
      }
      const seeded = createInitialSeedState();
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    } catch {
      // Fallback to memory if storage is blocked
    }
  }
  if (!memoryDbFallback) {
    memoryDbFallback = createInitialSeedState();
  }
  return memoryDbFallback;
}

function writeDb(state: MockDbState): void {
  if (!import.meta.env.PROD && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(state));
    } catch {
      memoryDbFallback = state;
    }
  } else {
    memoryDbFallback = state;
  }
}

export function resetMockDatabase(): void {
  const seeded = createInitialSeedState();
  memoryDbFallback = seeded;
  memoryPresenceStore.clear();
  if (!import.meta.env.PROD && typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seeded));
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(PRESENCE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

type RealtimeEventPayload =
  | { type: 'room_updated'; roomId: string; room: ReadingRoom }
  | { type: 'members_updated'; roomId: string }
  | { type: 'presence_updated'; roomId: string }
  | { type: 'message_added'; roomId: string; message: DiscussionMessage };

export class MockDataAdapter implements IDataClient {
  readonly mode = 'mock' as const;
  private instanceSession: AuthSession | null = null;
  private readonly useSessionStorage: boolean;
  private channel: BroadcastChannel | null = null;

  constructor(options?: { isolatedSession?: boolean }) {
    this.useSessionStorage = !options?.isolatedSession;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
      } catch {
        this.channel = null;
      }
    }
  }

  private emitRealtime(payload: RealtimeEventPayload): void {
    localBus.dispatchEvent(new CustomEvent('realtime', { detail: payload }));
    this.channel?.postMessage(payload);
  }

  private readPresenceMap(roomId: string): Record<string, RoomPresencePeer> {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(`${PRESENCE_PREFIX}${roomId}`);
        const parsed = raw ? (JSON.parse(raw) as Record<string, RoomPresencePeer>) : {};
        const now = Date.now();
        const fresh: Record<string, RoomPresencePeer> = {};
        for (const [uid, peer] of Object.entries(parsed)) {
          if (now - peer.lastSeenAt < 30000) {
            fresh[uid] = peer;
          }
        }
        return fresh;
      } catch {
        // fallback below
      }
    }
    return { ...(memoryPresenceStore.get(roomId) ?? {}) };
  }

  private writePresenceMap(roomId: string, map: Record<string, RoomPresencePeer>): void {
    memoryPresenceStore.set(roomId, map);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(`${PRESENCE_PREFIX}${roomId}`, JSON.stringify(map));
      } catch {
        // ignore storage quota errors
      }
    }
  }

  private formatPresenceList(roomId: string): RoomPresencePeer[] {
    const map = this.readPresenceMap(roomId);
    return Object.values(map).map((peer) => {
      if (peer.privacyMode === 'anonymous') {
        return { ...peer, displayName: 'Anonymous Reader' };
      }
      if (peer.privacyMode === 'hidden') {
        return { ...peer, displayName: 'Hidden Reader' };
      }
      return peer;
    });
  }

  // -------------------------------------------------------------------------
  // Auth & Profiles
  // -------------------------------------------------------------------------

  async getSession(): Promise<AuthSession | null> {
    if (this.instanceSession) return this.instanceSession;
    if (this.useSessionStorage && typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        this.instanceSession = JSON.parse(raw) as AuthSession;
        return this.instanceSession;
      }
    }
    return null;
  }

  private saveSession(session: AuthSession | null): void {
    this.instanceSession = session;
    if (this.useSessionStorage && typeof window !== 'undefined' && window.sessionStorage) {
      if (session) {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }
  }

  async signIn(
    email: string,
    password: string
  ): Promise<{ session: AuthSession; profile: Profile }> {
    const db = readDb();
    const normalizedEmail = email.trim().toLowerCase();
    const record = db.users.find((u) => u.profile.email.toLowerCase() === normalizedEmail);
    if (!record || record.password !== password) {
      throw new Error('Invalid email or password.');
    }
    if (record.profile.isSuspended) {
      throw new Error('This account has been suspended by an administrator.');
    }

    const token =
      record.profile.role === 'admin'
        ? 'mock-token-admin'
        : record.profile.email === 'alice@lamplit.edu'
          ? 'mock-token-alice'
          : record.profile.email === 'bob@lamplit.edu'
            ? 'mock-token-bob'
            : `mock-user:${record.profile.id}:${record.profile.email}`;

    const session: AuthSession = {
      userId: record.profile.id,
      email: record.profile.email,
      accessToken: token,
    };
    this.saveSession(session);
    return { session, profile: record.profile };
  }

  async signUp(input: {
    email: string;
    password: string;
    displayName: string;
    institution?: string;
  }): Promise<{ session: AuthSession; profile: Profile; needsEmailConfirmation: false }> {
    const db = readDb();
    const normalizedEmail = input.email.trim().toLowerCase();
    if (db.users.some((u) => u.profile.email.toLowerCase() === normalizedEmail)) {
      throw new Error('An account with this email already exists.');
    }

    const profile: Profile = {
      id: generateId(),
      email: normalizedEmail,
      displayName: input.displayName.trim(),
      bio: '',
      institution: (input.institution ?? '').trim(),
      role: 'reader',
      presencePrivacy: 'show_name',
      readerPrefs: { fontSize: 18, lineHeight: 1.7, theme: 'light' },
      isSuspended: false,
      createdAt: new Date().toISOString(),
    };

    db.users.push({ profile, password: input.password });
    writeDb(db);

    const session: AuthSession = {
      userId: profile.id,
      email: profile.email,
      accessToken: `mock-user:${profile.id}:${profile.email}`,
    };
    this.saveSession(session);
    return { session, profile, needsEmailConfirmation: false };
  }

  async signOut(): Promise<void> {
    this.saveSession(null);
  }

  async getProfile(userId: string): Promise<Profile | null> {
    const db = readDb();
    return db.users.find((u) => u.profile.id === userId)?.profile ?? null;
  }

  async updateProfile(
    userId: string,
    patch: {
      displayName?: string;
      bio?: string;
      institution?: string;
      presencePrivacy?: PresencePrivacy;
      readerPrefs?: ReaderPreferences;
    }
  ): Promise<Profile> {
    const db = readDb();
    const user = db.users.find((u) => u.profile.id === userId);
    if (!user) throw new Error('Profile not found.');

    user.profile = {
      ...user.profile,
      displayName: patch.displayName ?? user.profile.displayName,
      bio: patch.bio ?? user.profile.bio,
      institution: patch.institution ?? user.profile.institution,
      presencePrivacy: patch.presencePrivacy ?? user.profile.presencePrivacy,
      readerPrefs: patch.readerPrefs ?? user.profile.readerPrefs,
    };
    writeDb(db);
    return user.profile;
  }

  // -------------------------------------------------------------------------
  // Digital Library
  // -------------------------------------------------------------------------

  async listCategories(): Promise<Category[]> {
    return readDb().categories;
  }

  async listBooks(params?: {
    search?: string;
    categorySlug?: string;
    onlyStudentResources?: boolean;
  }): Promise<Book[]> {
    const db = readDb();
    const catMap = new Map(db.categories.map((c) => [c.id, c]));
    let books = db.books.filter(isReadable).map((b) => ({
      ...b,
      categoryName: b.categoryId ? catMap.get(b.categoryId)?.name : undefined,
    }));

    if (params?.onlyStudentResources) {
      books = books.filter((b) => b.isStudentResource);
    }

    if (params?.categorySlug && params.categorySlug !== 'all') {
      const cat = db.categories.find((c) => c.slug === params.categorySlug);
      books = cat ? books.filter((b) => b.categoryId === cat.id) : [];
    }

    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      books = books.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q) ||
          b.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }

    return books;
  }

  async getBook(bookId: string): Promise<Book | null> {
    const db = readDb();
    const book = db.books.find((b) => b.id === bookId);
    if (!book || !isReadable(book)) return null;
    const category = db.categories.find((c) => c.id === book.categoryId);
    return { ...book, categoryName: category?.name };
  }

  async getUserBooks(userId: string): Promise<UserBook[]> {
    const db = readDb();
    return db.userBooks.filter((ub) => ub.userId === userId);
  }

  async upsertUserBook(
    userId: string,
    bookId: string,
    patch: {
      status?: BookshelfStatus;
      currentChapter?: number;
      progressPercent?: number;
    }
  ): Promise<UserBook> {
    const db = readDb();
    const now = new Date().toISOString();
    if (!db.books.some((book) => book.id === bookId && isReadable(book))) {
      throw new Error('This book does not meet the catalogue reading requirements.');
    }
    const existing = db.userBooks.find((ub) => ub.userId === userId && ub.bookId === bookId);

    if (existing) {
      existing.status = patch.status ?? existing.status;
      existing.currentChapter = patch.currentChapter ?? existing.currentChapter;
      existing.progressPercent = patch.progressPercent ?? existing.progressPercent;
      existing.lastReadAt = now;
      existing.updatedAt = now;
      writeDb(db);
      return existing;
    }

    const created: UserBook = {
      id: generateId(),
      userId,
      bookId,
      status: patch.status ?? 'currently_reading',
      currentChapter: patch.currentChapter ?? 0,
      progressPercent: patch.progressPercent ?? 0,
      lastReadAt: now,
      updatedAt: now,
    };
    db.userBooks.push(created);
    writeDb(db);
    return created;
  }

  async listBookmarks(userId: string, bookId: string): Promise<Bookmark[]> {
    return readDb().bookmarks.filter((bm) => bm.userId === userId && bm.bookId === bookId);
  }

  async addBookmark(
    userId: string,
    input: { bookId: string; chapterIndex: number; positionPercent: number; label: string }
  ): Promise<Bookmark> {
    const db = readDb();
    const bookmark: Bookmark = {
      id: generateId(),
      userId,
      bookId: input.bookId,
      chapterIndex: input.chapterIndex,
      positionPercent: input.positionPercent,
      label: input.label.trim() || `Chapter ${input.chapterIndex + 1}`,
      createdAt: new Date().toISOString(),
    };
    db.bookmarks.push(bookmark);
    writeDb(db);
    return bookmark;
  }

  async deleteBookmark(userId: string, bookmarkId: string): Promise<void> {
    const db = readDb();
    db.bookmarks = db.bookmarks.filter(
      (bm) => !(bm.id === bookmarkId && bm.userId === userId)
    );
    writeDb(db);
  }

  async listNotes(userId: string, bookId: string): Promise<ReadingNote[]> {
    return readDb().readingNotes.filter(
      (n) => n.bookId === bookId && (n.userId === userId || !n.isPrivate)
    );
  }

  async saveNote(
    userId: string,
    input: {
      id?: string;
      bookId: string;
      chapterIndex: number;
      highlightText: string;
      noteText: string;
      isPrivate?: boolean;
    }
  ): Promise<ReadingNote> {
    const db = readDb();
    const now = new Date().toISOString();

    if (input.id) {
      const existing = db.readingNotes.find(
        (n) => n.id === input.id && n.userId === userId
      );
      if (!existing) throw new Error('Note not found.');
      existing.highlightText = input.highlightText;
      existing.noteText = input.noteText;
      existing.chapterIndex = input.chapterIndex;
      existing.isPrivate = input.isPrivate ?? existing.isPrivate;
      existing.updatedAt = now;
      writeDb(db);
      return existing;
    }

    const created: ReadingNote = {
      id: generateId(),
      userId,
      bookId: input.bookId,
      chapterIndex: input.chapterIndex,
      highlightText: input.highlightText,
      noteText: input.noteText,
      isPrivate: input.isPrivate ?? true,
      createdAt: now,
      updatedAt: now,
    };
    db.readingNotes.push(created);
    writeDb(db);
    return created;
  }

  async deleteNote(userId: string, noteId: string): Promise<void> {
    const db = readDb();
    db.readingNotes = db.readingNotes.filter(
      (n) => !(n.id === noteId && n.userId === userId)
    );
    writeDb(db);
  }

  async listReviews(bookId: string): Promise<Review[]> {
    return readDb().reviews.filter((r) => r.bookId === bookId);
  }

  async upsertReview(
    userId: string,
    input: { bookId: string; rating: number; comment: string }
  ): Promise<Review> {
    const db = readDb();
    const user = db.users.find((u) => u.profile.id === userId);
    const authorName = user?.profile.displayName ?? 'Reader';
    const existing = db.reviews.find((r) => r.userId === userId && r.bookId === input.bookId);

    if (existing) {
      existing.rating = input.rating;
      existing.comment = input.comment.trim();
      writeDb(db);
      return existing;
    }

    const created: Review = {
      id: generateId(),
      userId,
      authorName,
      bookId: input.bookId,
      rating: input.rating,
      comment: input.comment.trim(),
      createdAt: new Date().toISOString(),
    };
    db.reviews.push(created);
    writeDb(db);
    return created;
  }

  // -------------------------------------------------------------------------
  // Virtual Reading Rooms
  // -------------------------------------------------------------------------

  private enrichRoom(db: MockDbState, room: ReadingRoom): ReadingRoom {
    const host = db.users.find((u) => u.profile.id === room.hostId);
    const book = room.bookId ? db.books.find((b) => b.id === room.bookId) : null;
    const activeMemberCount = db.roomMembers.filter(
      (m) => m.roomId === room.id && m.status === 'active'
    ).length;

    return {
      ...room,
      hostName: host?.profile.displayName ?? 'Host',
      bookTitle: book?.title ?? null,
      activeMemberCount,
    };
  }

  async listRooms(userId: string): Promise<ReadingRoom[]> {
    const db = readDb();
    const joinedRoomIds = new Set(
      db.roomMembers
        .filter((m) => m.userId === userId && m.status === 'active')
        .map((m) => m.roomId)
    );

    return db.rooms
      .filter(
        (r) =>
          !r.isArchived &&
          (r.visibility === 'public' || r.hostId === userId || joinedRoomIds.has(r.id))
      )
      .map((r) => this.enrichRoom(db, r));
  }

  async getRoom(roomId: string): Promise<ReadingRoom | null> {
    const db = readDb();
    const room = db.rooms.find((r) => r.id === roomId && !r.isArchived);
    return room ? this.enrichRoom(db, room) : null;
  }

  async createRoom(
    hostId: string,
    input: {
      name: string;
      description: string;
      visibility: RoomVisibility;
      theme: RoomTheme;
      mode: RoomMode;
      maxCapacity: number;
      bookId: string | null;
    }
  ): Promise<ReadingRoom> {
    const db = readDb();
    const host = db.users.find((u) => u.profile.id === hostId);
    if (!host) throw new Error('Host user not found.');
    if (host.profile.isSuspended) throw new Error('Suspended users cannot create rooms.');

    const now = new Date().toISOString();
    const room: ReadingRoom = {
      id: generateId(),
      name: input.name.trim(),
      description: input.description.trim(),
      hostId,
      bookId: input.bookId,
      visibility: input.visibility,
      roomCode: generateRoomCode(),
      theme: input.theme,
      mode: input.mode,
      maxCapacity: input.maxCapacity,
      isLocked: false,
      isArchived: false,
      timerStatus: 'idle',
      timerDurationSec: 1500,
      timerRemainingSec: 1500,
      timerStartedAt: null,
      createdAt: now,
    };
    db.rooms.push(room);

    db.roomMembers.push({
      id: generateId(),
      roomId: room.id,
      userId: hostId,
      displayName: host.profile.displayName,
      privacyMode: host.profile.presencePrivacy,
      status: 'active',
      joinedAt: now,
    });

    writeDb(db);
    return this.enrichRoom(db, room);
  }

  async joinRoom(
    userId: string,
    input: { roomId?: string; roomCode?: string; privacyMode: PresencePrivacy }
  ): Promise<{ room: ReadingRoom; member: RoomMember }> {
    const db = readDb();
    const user = db.users.find((u) => u.profile.id === userId);
    if (!user || user.profile.isSuspended) {
      throw new Error('Active authenticated account required.');
    }

    const room = input.roomId
      ? db.rooms.find((r) => r.id === input.roomId)
      : db.rooms.find(
          (r) => r.roomCode.toUpperCase() === (input.roomCode ?? '').trim().toUpperCase()
        );

    if (!room || room.isArchived) {
      throw new Error('Reading room not found or archived.');
    }

    const existing = db.roomMembers.find(
      (m) => m.roomId === room.id && m.userId === userId
    );

    if (existing?.status === 'removed' && room.hostId !== userId) {
      throw new Error('You were removed from this reading room by the host.');
    }

    if (room.isLocked && room.hostId !== userId && existing?.status !== 'active') {
      throw new Error('This reading room is currently locked by the host.');
    }

    const activeCount = db.roomMembers.filter(
      (m) => m.roomId === room.id && m.status === 'active'
    ).length;

    if (existing?.status !== 'active' && activeCount >= room.maxCapacity) {
      throw new Error('This reading room has reached its maximum capacity.');
    }

    let member: RoomMember;
    if (existing) {
      existing.status = 'active';
      existing.privacyMode = input.privacyMode;
      existing.displayName = user.profile.displayName;
      member = existing;
    } else {
      member = {
        id: generateId(),
        roomId: room.id,
        userId,
        displayName: user.profile.displayName,
        privacyMode: input.privacyMode,
        status: 'active',
        joinedAt: new Date().toISOString(),
      };
      db.roomMembers.push(member);
    }

    writeDb(db);
    this.emitRealtime({ type: 'members_updated', roomId: room.id });
    return { room: this.enrichRoom(db, room), member };
  }

  async leaveRoom(userId: string, roomId: string): Promise<void> {
    const db = readDb();
    db.roomMembers = db.roomMembers.filter(
      (m) => !(m.roomId === roomId && m.userId === userId)
    );
    writeDb(db);

    const map = this.readPresenceMap(roomId);
    delete map[userId];
    this.writePresenceMap(roomId, map);

    this.emitRealtime({ type: 'members_updated', roomId });
    this.emitRealtime({ type: 'presence_updated', roomId });
  }

  async listRoomMembers(roomId: string): Promise<RoomMember[]> {
    const db = readDb();
    return db.roomMembers
      .filter((m) => m.roomId === roomId && m.status === 'active')
      .map((m) => {
        if (m.privacyMode === 'anonymous') {
          return { ...m, displayName: 'Anonymous Reader' };
        }
        if (m.privacyMode === 'hidden') {
          return { ...m, displayName: 'Hidden Reader' };
        }
        return m;
      });
  }

  async updateMemberPrivacy(
    userId: string,
    roomId: string,
    privacyMode: PresencePrivacy
  ): Promise<RoomMember> {
    const db = readDb();
    const member = db.roomMembers.find(
      (m) => m.roomId === roomId && m.userId === userId && m.status === 'active'
    );
    if (!member) throw new Error('Room membership not found.');
    member.privacyMode = privacyMode;
    writeDb(db);

    const map = this.readPresenceMap(roomId);
    if (map[userId]) {
      map[userId].privacyMode = privacyMode;
      map[userId].lastSeenAt = Date.now();
      this.writePresenceMap(roomId, map);
    }

    this.emitRealtime({ type: 'members_updated', roomId });
    this.emitRealtime({ type: 'presence_updated', roomId });
    return member;
  }

  async updateRoomSettings(
    hostId: string,
    roomId: string,
    patch: {
      theme?: RoomTheme;
      mode?: RoomMode;
      isLocked?: boolean;
      bookId?: string | null;
    }
  ): Promise<ReadingRoom> {
    const db = readDb();
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Reading room not found.');
    if (room.hostId !== hostId) throw new Error('Only the room host can update room settings.');

    room.theme = patch.theme ?? room.theme;
    room.mode = patch.mode ?? room.mode;
    room.isLocked = patch.isLocked ?? room.isLocked;
    if (patch.bookId !== undefined) {
      room.bookId = patch.bookId;
    }
    writeDb(db);

    const enriched = this.enrichRoom(db, room);
    this.emitRealtime({ type: 'room_updated', roomId, room: enriched });
    return enriched;
  }

  async kickMember(hostId: string, roomId: string, targetUserId: string): Promise<void> {
    const db = readDb();
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Reading room not found.');
    if (room.hostId !== hostId) throw new Error('Only the room host can remove participants.');
    if (targetUserId === hostId) throw new Error('The host cannot remove themselves.');

    const member = db.roomMembers.find(
      (m) => m.roomId === roomId && m.userId === targetUserId
    );
    if (member) {
      member.status = 'removed';
      writeDb(db);
    }

    const map = this.readPresenceMap(roomId);
    delete map[targetUserId];
    this.writePresenceMap(roomId, map);

    this.emitRealtime({ type: 'members_updated', roomId });
    this.emitRealtime({ type: 'presence_updated', roomId });
  }

  async transferHost(hostId: string, roomId: string, targetUserId: string): Promise<ReadingRoom> {
    const db = readDb();
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Reading room not found.');
    if (room.hostId !== hostId) throw new Error('Only the current host can transfer ownership.');

    const targetMember = db.roomMembers.find(
      (m) => m.roomId === roomId && m.userId === targetUserId && m.status === 'active'
    );
    if (!targetMember) throw new Error('Target participant must be an active member of the room.');

    room.hostId = targetUserId;
    writeDb(db);

    const map = this.readPresenceMap(roomId);
    if (map[hostId]) map[hostId].isHost = false;
    if (map[targetUserId]) map[targetUserId].isHost = true;
    this.writePresenceMap(roomId, map);

    const enriched = this.enrichRoom(db, room);
    this.emitRealtime({ type: 'room_updated', roomId, room: enriched });
    this.emitRealtime({ type: 'presence_updated', roomId });
    return enriched;
  }

  async controlTimer(
    hostId: string,
    roomId: string,
    action: 'start' | 'pause' | 'reset' | 'set_duration',
    durationSec?: number
  ): Promise<ReadingRoom> {
    const db = readDb();
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Reading room not found.');
    if (room.hostId !== hostId) throw new Error('Only the room host can control the shared timer.');

    const nowMs = Date.now();
    if (action === 'set_duration' && durationSec) {
      const clamped = Math.min(14400, Math.max(60, Math.floor(durationSec)));
      room.timerDurationSec = clamped;
      room.timerRemainingSec = clamped;
      room.timerStatus = 'idle';
      room.timerStartedAt = null;
    } else if (action === 'start') {
      if (room.timerRemainingSec <= 0) {
        room.timerRemainingSec = room.timerDurationSec;
      }
      room.timerStatus = 'running';
      room.timerStartedAt = new Date(nowMs).toISOString();
    } else if (action === 'pause') {
      if (room.timerStatus === 'running' && room.timerStartedAt) {
        const elapsed = Math.floor((nowMs - new Date(room.timerStartedAt).getTime()) / 1000);
        room.timerRemainingSec = Math.max(0, room.timerRemainingSec - elapsed);
      }
      room.timerStatus = 'paused';
      room.timerStartedAt = null;
    } else if (action === 'reset') {
      room.timerRemainingSec = room.timerDurationSec;
      room.timerStatus = 'idle';
      room.timerStartedAt = null;
    }

    writeDb(db);
    const enriched = this.enrichRoom(db, room);
    this.emitRealtime({ type: 'room_updated', roomId, room: enriched });
    return enriched;
  }

  async listRoomMessages(roomId: string): Promise<DiscussionMessage[]> {
    return readDb().discussions.filter((d) => d.roomId === roomId);
  }

  async sendRoomMessage(
    userId: string,
    roomId: string,
    content: string
  ): Promise<DiscussionMessage> {
    const db = readDb();
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room || room.isArchived) throw new Error('Reading room not found.');
    if (room.mode === 'silent') {
      throw new Error('Room is in Silent Mode. Discussion messages are disabled.');
    }

    const isMember =
      room.hostId === userId ||
      db.roomMembers.some(
        (m) => m.roomId === roomId && m.userId === userId && m.status === 'active'
      );
    if (!isMember) {
      throw new Error('You must join the room before sending messages.');
    }

    const user = db.users.find((u) => u.profile.id === userId);
    const message: DiscussionMessage = {
      id: generateId(),
      roomId,
      clubId: null,
      bookId: room.bookId,
      chapterIndex: null,
      userId,
      authorName: user?.profile.displayName ?? 'Reader',
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };
    db.discussions.push(message);
    writeDb(db);

    this.emitRealtime({ type: 'message_added', roomId, message });
    return message;
  }

  subscribeRoom(
    roomId: string,
    user: { userId: string; displayName: string; privacyMode: PresencePrivacy; isHost: boolean },
    callbacks: RoomRealtimeCallbacks
  ): () => void {
    const trackPresence = () => {
      const map = this.readPresenceMap(roomId);
      map[user.userId] = {
        userId: user.userId,
        displayName: user.displayName,
        privacyMode: user.privacyMode,
        isHost: user.isHost,
        joinedAt: map[user.userId]?.joinedAt ?? new Date().toISOString(),
        lastSeenAt: Date.now(),
      };
      this.writePresenceMap(roomId, map);
      this.emitRealtime({ type: 'presence_updated', roomId });
    };

    trackPresence();
    callbacks.onPresenceChange(this.formatPresenceList(roomId));

    const heartbeat = setInterval(trackPresence, 8000);

    const handleEvent = (payload: RealtimeEventPayload) => {
      if (payload.roomId !== roomId) return;
      if (payload.type === 'room_updated') {
        callbacks.onRoomChange(payload.room);
      } else if (payload.type === 'presence_updated') {
        callbacks.onPresenceChange(this.formatPresenceList(roomId));
      } else if (payload.type === 'members_updated') {
        void this.listRoomMembers(roomId).then(callbacks.onMembersChange);
      } else if (payload.type === 'message_added') {
        callbacks.onMessageReceived(payload.message);
      }
    };

    const onLocalEvent = (evt: Event) => {
      const custom = evt as CustomEvent<RealtimeEventPayload>;
      handleEvent(custom.detail);
    };

    const onBroadcast = (evt: MessageEvent<RealtimeEventPayload>) => {
      handleEvent(evt.data);
    };

    const onStorage = (evt: StorageEvent) => {
      if (evt.key === `${PRESENCE_PREFIX}${roomId}`) {
        callbacks.onPresenceChange(this.formatPresenceList(roomId));
      } else if (evt.key === DB_STORAGE_KEY) {
        void this.getRoom(roomId).then((r) => {
          if (r) callbacks.onRoomChange(r);
        });
        void this.listRoomMembers(roomId).then(callbacks.onMembersChange);
      }
    };

    localBus.addEventListener('realtime', onLocalEvent);
    this.channel?.addEventListener('message', onBroadcast);
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorage);
    }

    return () => {
      clearInterval(heartbeat);
      localBus.removeEventListener('realtime', onLocalEvent);
      this.channel?.removeEventListener('message', onBroadcast);
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', onStorage);
      }
      const map = this.readPresenceMap(roomId);
      delete map[user.userId];
      this.writePresenceMap(roomId, map);
      this.emitRealtime({ type: 'presence_updated', roomId });
    };
  }

  // -------------------------------------------------------------------------
  // Sessions & Goals
  // -------------------------------------------------------------------------

  async logSession(
    userId: string,
    input: {
      roomId: string | null;
      bookId: string | null;
      durationMinutes: number;
      mode: 'solo' | 'silent_room' | 'discussion_room';
    }
  ): Promise<ReadingSession> {
    const db = readDb();
    const room = input.roomId ? db.rooms.find((r) => r.id === input.roomId) : null;
    const book = input.bookId ? db.books.find((b) => b.id === input.bookId) : null;
    const session: ReadingSession = {
      id: generateId(),
      userId,
      roomId: input.roomId,
      roomName: room?.name ?? null,
      bookId: input.bookId,
      bookTitle: book?.title ?? null,
      durationMinutes: Math.max(1, Math.round(input.durationMinutes)),
      mode: input.mode,
      completedAt: new Date().toISOString(),
    };
    db.sessions.unshift(session);
    writeDb(db);
    return session;
  }

  async listSessions(userId: string): Promise<ReadingSession[]> {
    return readDb().sessions.filter((s) => s.userId === userId);
  }

  async getGoal(userId: string): Promise<ReadingGoal> {
    const db = readDb();
    const existing = db.goals.find((g) => g.userId === userId);
    if (existing) return existing;
    return {
      id: generateId(),
      userId,
      dailyMinutesTarget: 30,
      weeklyBooksTarget: 1,
      updatedAt: new Date().toISOString(),
    };
  }

  async upsertGoal(
    userId: string,
    input: { dailyMinutesTarget: number; weeklyBooksTarget: number }
  ): Promise<ReadingGoal> {
    const db = readDb();
    const now = new Date().toISOString();
    const existing = db.goals.find((g) => g.userId === userId);
    if (existing) {
      existing.dailyMinutesTarget = input.dailyMinutesTarget;
      existing.weeklyBooksTarget = input.weeklyBooksTarget;
      existing.updatedAt = now;
      writeDb(db);
      return existing;
    }
    const created: ReadingGoal = {
      id: generateId(),
      userId,
      dailyMinutesTarget: input.dailyMinutesTarget,
      weeklyBooksTarget: input.weeklyBooksTarget,
      updatedAt: now,
    };
    db.goals.push(created);
    writeDb(db);
    return created;
  }

  // -------------------------------------------------------------------------
  // Moderation & Admin
  // -------------------------------------------------------------------------

  async createReport(
    reporterId: string,
    input: { targetType: ReportTargetType; targetId: string; reason: string }
  ): Promise<Report> {
    const db = readDb();
    const report: Report = {
      id: generateId(),
      reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason.trim(),
      status: 'open',
      reviewedBy: null,
      resolutionNote: '',
      createdAt: new Date().toISOString(),
    };
    db.reports.unshift(report);
    writeDb(db);
    return report;
  }

  async listReports(adminId: string): Promise<Report[]> {
    const db = readDb();
    const admin = db.users.find((u) => u.profile.id === adminId);
    if (!admin || admin.profile.role !== 'admin') {
      throw new Error('Administrator privileges required.');
    }
    return db.reports;
  }

  async resolveReport(
    adminId: string,
    reportId: string,
    input: {
      status: Exclude<ReportStatus, 'open'>;
      resolutionNote: string;
      action?: 'none' | 'archive_room' | 'suspend_user' | 'delete_message';
    }
  ): Promise<Report> {
    const db = readDb();
    const admin = db.users.find((u) => u.profile.id === adminId);
    if (!admin || admin.profile.role !== 'admin') {
      throw new Error('Administrator privileges required.');
    }

    const report = db.reports.find((r) => r.id === reportId);
    if (!report) throw new Error('Report not found.');

    report.status = input.status;
    report.resolutionNote = input.resolutionNote.trim();
    report.reviewedBy = adminId;

    if (input.action === 'archive_room' && report.targetType === 'room') {
      const room = db.rooms.find((r) => r.id === report.targetId);
      if (room) room.isArchived = true;
    } else if (input.action === 'suspend_user' && report.targetType === 'user') {
      const targetUser = db.users.find((u) => u.profile.id === report.targetId);
      if (targetUser) targetUser.profile.isSuspended = true;
    } else if (input.action === 'delete_message' && report.targetType === 'discussion') {
      db.discussions = db.discussions.filter((d) => d.id !== report.targetId);
    }

    writeDb(db);
    return report;
  }

  async importBook(
    adminId: string,
    input: {
      title: string;
      author: string;
      description: string;
      categorySlug: string;
      sourceUrl: string | null;
      license: string;
      isStudentResource: boolean;
      contentText: string;
    }
  ): Promise<Book> {
    const db = readDb();
    const admin = db.users.find((u) => u.profile.id === adminId);
    if (!admin || admin.profile.role !== 'admin') {
      throw new Error('Administrator privileges required.');
    }
    const category = db.categories.find((c) => c.slug === input.categorySlug);
    const contentText = input.contentText.replace(/\r\n?/g, '\n').trim();
    const chapters = contentText
      .split(/\n(?=Chapter\s+\w+|Book\s+\w+|Letter\s+\d+|Section\s+\d+)/i)
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((section, index) => {
        const [firstLine, ...body] = section.split('\n');
        const hasHeading = /^(Chapter|Book|Letter|Section)\s+/i.test(firstLine);
        return {
          index,
          title: hasHeading ? firstLine : `Chapter ${index + 1}`,
          content: hasHeading ? body.join('\n').trim() || firstLine : section,
        };
      });

    const book: Book = {
      id: generateId(),
      title: input.title.trim(),
      author: input.author.trim(),
      description: input.description.trim(),
      categoryId: category?.id ?? null,
      categoryName: category?.name,
      coverUrl: null,
      contentText,
      chapters,
      keywords: [],
      sourceUrl: input.sourceUrl,
      license: input.license,
      isStudentResource: input.isStudentResource,
      createdAt: new Date().toISOString(),
    };
    db.books.unshift(book);
    writeDb(db);
    return book;
  }

  // -------------------------------------------------------------------------
  // Phase 4 & 5: Community & Semester Lists
  // -------------------------------------------------------------------------

  async listBookClubs(): Promise<BookClub[]> {
    const db = readDb();
    return db.bookClubs ?? [];
  }

  async createBookClub(
    ownerId: string,
    input: { name: string; description: string; bookId: string | null }
  ): Promise<BookClub> {
    const db = readDb();
    const owner = db.users.find((u) => u.profile.id === ownerId);
    const book = input.bookId ? db.books.find((b) => b.id === input.bookId) : null;
    const club: BookClub = {
      id: generateId(),
      name: input.name.trim(),
      description: input.description.trim(),
      bookId: input.bookId,
      bookTitle: book?.title ?? null,
      ownerId,
      ownerName: owner?.profile.displayName ?? 'Reader',
      createdAt: new Date().toISOString(),
    };
    db.bookClubs = [club, ...(db.bookClubs ?? [])];
    writeDb(db);
    return club;
  }

  async listClubDiscussions(clubId: string): Promise<DiscussionMessage[]> {
    return readDb().discussions.filter((d) => d.clubId === clubId);
  }

  async postClubDiscussion(
    userId: string,
    input: { clubId: string; chapterIndex: number | null; content: string }
  ): Promise<DiscussionMessage> {
    const db = readDb();
    const user = db.users.find((u) => u.profile.id === userId);
    const club = (db.bookClubs ?? []).find((c) => c.id === input.clubId);
    const msg: DiscussionMessage = {
      id: generateId(),
      roomId: null,
      clubId: input.clubId,
      bookId: club?.bookId ?? null,
      chapterIndex: input.chapterIndex,
      userId,
      authorName: user?.profile.displayName ?? 'Reader',
      content: input.content.trim(),
      createdAt: new Date().toISOString(),
    };
    db.discussions.push(msg);
    writeDb(db);
    return msg;
  }

  async listCommunityUpdates(): Promise<CommunityUpdate[]> {
    return readDb().communityUpdates ?? [];
  }

  async createCommunityUpdate(
    userId: string,
    input: { bookId: string | null; kind: 'update' | 'quote'; content: string }
  ): Promise<CommunityUpdate> {
    const db = readDb();
    const user = db.users.find((u) => u.profile.id === userId);
    const book = input.bookId ? db.books.find((b) => b.id === input.bookId) : null;
    const item: CommunityUpdate = {
      id: generateId(),
      userId,
      authorName: user?.profile.displayName ?? 'Reader',
      bookId: input.bookId,
      bookTitle: book?.title ?? null,
      kind: input.kind,
      content: input.content.trim(),
      reactionCount: 0,
      createdAt: new Date().toISOString(),
    };
    db.communityUpdates = [item, ...(db.communityUpdates ?? [])];
    writeDb(db);
    return item;
  }

  async reactToUpdate(updateId: string): Promise<CommunityUpdate> {
    const db = readDb();
    const item = (db.communityUpdates ?? []).find((u) => u.id === updateId);
    if (!item) throw new Error('Update not found.');
    item.reactionCount += 1;
    writeDb(db);
    return item;
  }

  async listFollowingIds(userId: string): Promise<string[]> {
    return (readDb().follows ?? [])
      .filter((f) => f.followerId === userId)
      .map((f) => f.followingId);
  }

  async toggleFollow(userId: string, targetUserId: string): Promise<boolean> {
    if (userId === targetUserId) return false;
    const db = readDb();
    const follows = db.follows ?? [];
    const idx = follows.findIndex(
      (f) => f.followerId === userId && f.followingId === targetUserId
    );
    let nowFollowing: boolean;
    if (idx >= 0) {
      follows.splice(idx, 1);
      nowFollowing = false;
    } else {
      follows.push({ followerId: userId, followingId: targetUserId });
      nowFollowing = true;
    }
    db.follows = follows;
    writeDb(db);
    return nowFollowing;
  }

  async listSemesterLists(userId: string): Promise<SemesterList[]> {
    return (readDb().semesterLists ?? []).filter((l) => l.userId === userId);
  }

  async createSemesterList(
    userId: string,
    input: { title: string; term: string; bookIds: string[] }
  ): Promise<SemesterList> {
    const db = readDb();
    const list: SemesterList = {
      id: generateId(),
      userId,
      title: input.title.trim(),
      term: input.term.trim(),
      bookIds: input.bookIds,
      createdAt: new Date().toISOString(),
    };
    db.semesterLists = [list, ...(db.semesterLists ?? [])];
    writeDb(db);
    return list;
  }
}
