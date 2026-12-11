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

export interface AuthSession {
  userId: string;
  email: string;
  accessToken: string;
}

export interface RoomRealtimeCallbacks {
  onRoomChange: (room: ReadingRoom) => void;
  onPresenceChange: (peers: RoomPresencePeer[]) => void;
  onMembersChange: (members: RoomMember[]) => void;
  onMessageReceived: (message: DiscussionMessage) => void;
}

export interface IDataClient {
  readonly mode: 'mock' | 'supabase';

  // Auth & Profile
  getSession(): Promise<AuthSession | null>;
  signIn(email: string, password: string): Promise<{ session: AuthSession; profile: Profile }>;
  signUp(input: {
    email: string;
    password: string;
    displayName: string;
    institution?: string;
  }): Promise<{ session: AuthSession; profile: Profile }>;
  signOut(): Promise<void>;
  getProfile(userId: string): Promise<Profile | null>;
  updateProfile(
    userId: string,
    patch: {
      displayName?: string;
      bio?: string;
      institution?: string;
      presencePrivacy?: PresencePrivacy;
      readerPrefs?: ReaderPreferences;
    }
  ): Promise<Profile>;

  // Digital Library
  listCategories(): Promise<Category[]>;
  listBooks(params?: {
    search?: string;
    categorySlug?: string;
    onlyStudentResources?: boolean;
  }): Promise<Book[]>;
  getBook(bookId: string): Promise<Book | null>;
  getUserBooks(userId: string): Promise<UserBook[]>;
  upsertUserBook(
    userId: string,
    bookId: string,
    patch: {
      status?: BookshelfStatus;
      currentChapter?: number;
      progressPercent?: number;
    }
  ): Promise<UserBook>;
  saveExternalBookToShelf(
    userId: string,
    input: {
      externalId: string;
      title: string;
      authors: string[];
      description: string;
      coverUrl: string | null;
      isbn: string | null;
      sourceUrl: string | null;
      readLink?: string;
      previewLink?: string;
      buyLink?: string;
      priceAmount?: number;
      priceCurrency?: string;
      availability?: string;
    }
  ): Promise<{ book: Book; userBook: UserBook }>;

  // Bookmarks, Notes & Reviews
  listBookmarks(userId: string, bookId: string): Promise<Bookmark[]>;
  addBookmark(
    userId: string,
    input: { bookId: string; chapterIndex: number; positionPercent: number; label: string }
  ): Promise<Bookmark>;
  deleteBookmark(userId: string, bookmarkId: string): Promise<void>;

  listNotes(userId: string, bookId: string): Promise<ReadingNote[]>;
  saveNote(
    userId: string,
    input: {
      id?: string;
      bookId: string;
      chapterIndex: number;
      highlightText: string;
      noteText: string;
      isPrivate?: boolean;
    }
  ): Promise<ReadingNote>;
  deleteNote(userId: string, noteId: string): Promise<void>;

  listReviews(bookId: string): Promise<Review[]>;
  upsertReview(
    userId: string,
    input: { bookId: string; rating: number; comment: string }
  ): Promise<Review>;

  // Virtual Reading Rooms
  listRooms(userId: string): Promise<ReadingRoom[]>;
  getRoom(roomId: string): Promise<ReadingRoom | null>;
  createRoom(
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
  ): Promise<ReadingRoom>;
  joinRoom(
    userId: string,
    input: { roomId?: string; roomCode?: string; privacyMode: PresencePrivacy }
  ): Promise<{ room: ReadingRoom; member: RoomMember }>;
  leaveRoom(userId: string, roomId: string): Promise<void>;
  listRoomMembers(roomId: string): Promise<RoomMember[]>;
  updateMemberPrivacy(
    userId: string,
    roomId: string,
    privacyMode: PresencePrivacy
  ): Promise<RoomMember>;
  updateRoomSettings(
    hostId: string,
    roomId: string,
    patch: {
      theme?: RoomTheme;
      mode?: RoomMode;
      isLocked?: boolean;
      bookId?: string | null;
    }
  ): Promise<ReadingRoom>;
  kickMember(hostId: string, roomId: string, targetUserId: string): Promise<void>;
  transferHost(hostId: string, roomId: string, targetUserId: string): Promise<ReadingRoom>;

  // Shared Timer
  controlTimer(
    hostId: string,
    roomId: string,
    action: 'start' | 'pause' | 'reset' | 'set_duration',
    durationSec?: number
  ): Promise<ReadingRoom>;

  // Room Discussions
  listRoomMessages(roomId: string): Promise<DiscussionMessage[]>;
  sendRoomMessage(userId: string, roomId: string, content: string): Promise<DiscussionMessage>;

  // Realtime Subscription
  subscribeRoom(
    roomId: string,
    user: { userId: string; displayName: string; privacyMode: PresencePrivacy; isHost: boolean },
    callbacks: RoomRealtimeCallbacks
  ): () => void;

  // Sessions & Goals
  logSession(
    userId: string,
    input: {
      roomId: string | null;
      bookId: string | null;
      durationMinutes: number;
      mode: 'solo' | 'silent_room' | 'discussion_room';
    }
  ): Promise<ReadingSession>;
  listSessions(userId: string): Promise<ReadingSession[]>;
  getGoal(userId: string): Promise<ReadingGoal>;
  upsertGoal(
    userId: string,
    input: { dailyMinutesTarget: number; weeklyBooksTarget: number }
  ): Promise<ReadingGoal>;

  // Moderation & Admin
  createReport(
    reporterId: string,
    input: { targetType: ReportTargetType; targetId: string; reason: string }
  ): Promise<Report>;
  listReports(adminId: string): Promise<Report[]>;
  resolveReport(
    adminId: string,
    reportId: string,
    input: {
      status: Exclude<ReportStatus, 'open'>;
      resolutionNote: string;
      action?: 'none' | 'archive_room' | 'suspend_user' | 'delete_message';
    }
  ): Promise<Report>;
  importBook(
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
  ): Promise<Book>;

  // Phase 4 & 5: Community & Semester Lists
  listBookClubs(): Promise<BookClub[]>;
  createBookClub(
    ownerId: string,
    input: { name: string; description: string; bookId: string | null }
  ): Promise<BookClub>;
  listClubDiscussions(clubId: string): Promise<DiscussionMessage[]>;
  postClubDiscussion(
    userId: string,
    input: { clubId: string; chapterIndex: number | null; content: string }
  ): Promise<DiscussionMessage>;
  listCommunityUpdates(): Promise<CommunityUpdate[]>;
  createCommunityUpdate(
    userId: string,
    input: { bookId: string | null; kind: 'update' | 'quote'; content: string }
  ): Promise<CommunityUpdate>;
  reactToUpdate(updateId: string): Promise<CommunityUpdate>;
  listFollowingIds(userId: string): Promise<string[]>;
  toggleFollow(userId: string, targetUserId: string): Promise<boolean>;
  listSemesterLists(userId: string): Promise<SemesterList[]>;
  createSemesterList(
    userId: string,
    input: { title: string; term: string; bookIds: string[] }
  ): Promise<SemesterList>;
}

/**
 * Pure helper to calculate exact shared countdown seconds from the authoritative timer state.
 */
export function computeRemainingTimerSeconds(
  room: Pick<ReadingRoom, 'timerStatus' | 'timerRemainingSec' | 'timerStartedAt'>,
  nowMs: number = Date.now()
): number {
  if (room.timerStatus !== 'running' || !room.timerStartedAt) {
    return Math.max(0, room.timerRemainingSec);
  }
  const startedMs = new Date(room.timerStartedAt).getTime();
  if (Number.isNaN(startedMs)) {
    return Math.max(0, room.timerRemainingSec);
  }
  const elapsedSec = Math.max(0, Math.floor((nowMs - startedMs) / 1000));
  return Math.max(0, room.timerRemainingSec - elapsedSec);
}
