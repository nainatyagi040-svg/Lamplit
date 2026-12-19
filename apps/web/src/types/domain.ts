import { z } from 'zod';

export type UserRole = 'reader' | 'admin';
export type PresencePrivacy = 'show_name' | 'anonymous' | 'hidden';
export type ReaderTheme = 'light' | 'sepia' | 'night';
export type BookshelfStatus = 'want_to_read' | 'currently_reading' | 'completed';
export type RoomVisibility = 'public' | 'private';
export type RoomMode = 'silent' | 'discussion';
export type RoomTheme =
  | 'cozy_library'
  | 'rainy_day'
  | 'midnight_library'
  | 'vintage_library'
  | 'modern_study';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';
export type ReportTargetType = 'user' | 'room' | 'discussion' | 'review';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export const ROOM_THEME_LABELS: Record<RoomTheme, string> = {
  cozy_library: 'Cozy Library',
  rainy_day: 'Rainy Day Reading',
  midnight_library: 'Midnight Library',
  vintage_library: 'Vintage Library',
  modern_study: 'Modern Study Room',
};

export interface ReaderPreferences {
  fontSize: number;
  lineHeight: number;
  theme: ReaderTheme;
}

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  bio: string;
  institution: string;
  role: UserRole;
  presencePrivacy: PresencePrivacy;
  readerPrefs: ReaderPreferences;
  isSuspended: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export interface BookChapter {
  index: number;
  title: string;
  content: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  categoryId: string | null;
  categoryName?: string;
  coverUrl: string | null;
  isbn?: string | null;
  contentText: string;
  chapters: BookChapter[];
  publicationYear?: number | null;
  genre?: string;
  keywords: string[];
  sourceUrl: string | null;
  externalId?: string | null;
  availability?: string | null;
  readLink?: string | null;
  buyLink?: string | null;
  license: string;
  isStudentResource: boolean;
  createdAt: string;
}

export interface UserBook {
  id: string;
  userId: string;
  bookId: string;
  status: BookshelfStatus;
  currentChapter: number;
  progressPercent: number;
  lastReadAt: string | null;
  updatedAt: string;
}

export interface Bookmark {
  id: string;
  userId: string;
  bookId: string;
  chapterIndex: number;
  positionPercent: number;
  label: string;
  createdAt: string;
}

export interface ReadingNote {
  id: string;
  userId: string;
  bookId: string;
  chapterIndex: number;
  highlightText: string;
  noteText: string;
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  userId: string;
  authorName: string;
  bookId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ReadingRoom {
  id: string;
  name: string;
  description: string;
  hostId: string;
  hostName?: string;
  bookId: string | null;
  bookTitle?: string | null;
  visibility: RoomVisibility;
  roomCode: string;
  theme: RoomTheme;
  mode: RoomMode;
  maxCapacity: number;
  isLocked: boolean;
  isArchived: boolean;
  timerStatus: TimerStatus;
  timerDurationSec: number;
  timerRemainingSec: number;
  timerStartedAt: string | null;
  activeMemberCount?: number;
  createdAt: string;
}

export interface RoomMember {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  privacyMode: PresencePrivacy;
  status: 'active' | 'removed';
  joinedAt: string;
}

export interface RoomPresencePeer {
  userId: string;
  displayName: string;
  privacyMode: PresencePrivacy;
  isHost: boolean;
  joinedAt: string;
  lastSeenAt: number;
}

export interface DiscussionMessage {
  id: string;
  roomId: string | null;
  clubId: string | null;
  bookId: string | null;
  chapterIndex: number | null;
  userId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface ReadingSession {
  id: string;
  userId: string;
  roomId: string | null;
  roomName?: string | null;
  bookId: string | null;
  bookTitle?: string | null;
  durationMinutes: number;
  mode: 'solo' | 'silent_room' | 'discussion_room';
  completedAt: string;
}

export interface ReadingGoal {
  id: string;
  userId: string;
  dailyMinutesTarget: number;
  weeklyBooksTarget: number;
  updatedAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: ReportStatus;
  reviewedBy: string | null;
  resolutionNote: string;
  createdAt: string;
}

export interface BookClub {
  id: string;
  name: string;
  description: string;
  bookId: string | null;
  bookTitle?: string | null;
  ownerId: string;
  ownerName?: string;
  createdAt: string;
}

export interface CommunityUpdate {
  id: string;
  userId: string;
  authorName: string;
  bookId: string | null;
  bookTitle?: string | null;
  kind: 'update' | 'quote';
  content: string;
  reactionCount: number;
  createdAt: string;
}

export interface SemesterList {
  id: string;
  userId: string;
  title: string;
  term: string;
  bookIds: string[];
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Zod Validation Schemas (shared across forms & tests)
// ---------------------------------------------------------------------------

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const registerSchema = z.object({
  displayName: z.string().min(2, 'Display name must be at least 2 characters.').max(60),
  email: z.string().email('Please enter a valid email address.'),
  institution: z.string().max(120).optional().default(''),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().min(2, 'Display name must be at least 2 characters.').max(60),
  bio: z.string().max(400).default(''),
  institution: z.string().max(120).default(''),
  presencePrivacy: z.enum(['show_name', 'anonymous', 'hidden']),
  readerPrefs: z.object({
    fontSize: z.number().min(14).max(28),
    lineHeight: z.number().min(1.3).max(2.2),
    theme: z.enum(['light', 'sepia', 'night']),
  }),
});

export const createRoomSchema = z.object({
  name: z.string().min(3, 'Room name must be at least 3 characters.').max(80),
  description: z.string().max(300).default(''),
  visibility: z.enum(['public', 'private']),
  theme: z.enum([
    'cozy_library',
    'rainy_day',
    'midnight_library',
    'vintage_library',
    'modern_study',
  ]),
  mode: z.enum(['silent', 'discussion']),
  maxCapacity: z.coerce.number().int().min(2, 'Minimum 2 readers.').max(100, 'Maximum 100 readers.'),
  bookId: z.string().nullable().default(null),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().min(3, 'Please write a short review.').max(1000),
});

export const noteSchema = z.object({
  highlightText: z.string().max(500).default(''),
  noteText: z.string().min(1, 'Note cannot be empty.').max(2000),
});

export const reportSchema = z.object({
  targetType: z.enum(['user', 'room', 'discussion', 'review']),
  targetId: z.string().min(1),
  reason: z.string().min(5, 'Please describe the reason (min 5 characters).').max(500),
});
