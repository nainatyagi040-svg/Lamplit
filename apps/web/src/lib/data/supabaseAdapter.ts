import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Book,
  BookChapter,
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

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000';

function mapProfile(row: Record<string, unknown>): Profile {
  const prefs = (row.reader_prefs as ReaderPreferences | undefined) ?? {
    fontSize: 18,
    lineHeight: 1.7,
    theme: 'light',
  };
  return {
    id: String(row.id),
    email: String(row.email ?? ''),
    displayName: String(row.display_name ?? ''),
    bio: String(row.bio ?? ''),
    institution: String(row.institution ?? ''),
    role: row.role === 'admin' ? 'admin' : 'reader',
    presencePrivacy: (row.presence_privacy as PresencePrivacy) ?? 'show_name',
    readerPrefs: prefs,
    isSuspended: Boolean(row.is_suspended),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapBook(row: Record<string, unknown>, categoryName?: string): Book {
  return {
    id: String(row.id),
    title: String(row.title),
    author: String(row.author),
    description: String(row.description ?? ''),
    categoryId: row.category_id ? String(row.category_id) : null,
    categoryName,
    coverUrl: row.cover_url ? String(row.cover_url) : null,
    isbn: row.isbn ? String(row.isbn) : null,
    contentText: String(row.content_text ?? ''),
    chapters: Array.isArray(row.chapters) ? (row.chapters as BookChapter[]) : [],
    pageCount: Number(row.page_count ?? 1),
    keywords: Array.isArray(row.keywords) ? (row.keywords as string[]) : [],
    sourceUrl: row.source_url ? String(row.source_url) : null,
    license: String(row.license ?? 'Public Domain'),
    isStudentResource: Boolean(row.is_student_resource),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapRoom(row: Record<string, unknown>): ReadingRoom {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    hostId: String(row.host_id),
    bookId: row.book_id ? String(row.book_id) : null,
    visibility: (row.visibility as RoomVisibility) ?? 'public',
    roomCode: String(row.room_code),
    theme: (row.theme as RoomTheme) ?? 'cozy_library',
    mode: (row.mode as RoomMode) ?? 'silent',
    maxCapacity: Number(row.max_capacity ?? 20),
    isLocked: Boolean(row.is_locked),
    isArchived: Boolean(row.is_archived),
    timerStatus: (row.timer_status as ReadingRoom['timerStatus']) ?? 'idle',
    timerDurationSec: Number(row.timer_duration_sec ?? 1500),
    timerRemainingSec: Number(row.timer_remaining_sec ?? 1500),
    timerStartedAt: row.timer_started_at ? String(row.timer_started_at) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export class SupabaseDataAdapter implements IDataClient {
  readonly mode = 'supabase' as const;
  private readonly supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  private async getAccessToken(): Promise<string> {
    const { data } = await this.supabase.auth.getSession();
    if (!data.session?.access_token) {
      throw new Error('Authentication required.');
    }
    return data.session.access_token;
  }

  async getSession(): Promise<AuthSession | null> {
    const { data } = await this.supabase.auth.getSession();
    if (!data.session) return null;
    return {
      userId: data.session.user.id,
      email: data.session.user.email ?? '',
      accessToken: data.session.access_token,
    };
  }

  async signIn(
    email: string,
    password: string
  ): Promise<{ session: AuthSession; profile: Profile }> {
    const { data, error } = await this.supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session || !data.user) {
      throw new Error(error?.message ?? 'Sign in failed.');
    }
    const profile = await this.getProfile(data.user.id);
    if (!profile) throw new Error('Profile not found.');
    if (profile.isSuspended) {
      await this.supabase.auth.signOut();
      throw new Error('This account has been suspended.');
    }
    return {
      session: {
        userId: data.user.id,
        email: data.user.email ?? email,
        accessToken: data.session.access_token,
      },
      profile,
    };
  }

  async signUp(input: {
    email: string;
    password: string;
    displayName: string;
    institution?: string;
  }): Promise<{ session: AuthSession; profile: Profile }> {
    const { data, error } = await this.supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { display_name: input.displayName } },
    });
    if (error || !data.user) {
      throw new Error(error?.message ?? 'Registration failed.');
    }
    if (input.institution) {
      await this.supabase
        .from('profiles')
        .update({ institution: input.institution })
        .eq('id', data.user.id);
    }
    const profile = await this.getProfile(data.user.id);
    return {
      session: {
        userId: data.user.id,
        email: data.user.email ?? input.email,
        accessToken: data.session?.access_token ?? '',
      },
      profile: profile ?? {
        id: data.user.id,
        email: input.email,
        displayName: input.displayName,
        bio: '',
        institution: input.institution ?? '',
        role: 'reader',
        presencePrivacy: 'show_name',
        readerPrefs: { fontSize: 18, lineHeight: 1.7, theme: 'light' },
        isSuspended: false,
        createdAt: new Date().toISOString(),
      },
    };
  }

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
  }

  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapProfile(data) : null;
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
    const updatePayload: Record<string, unknown> = {};
    if (patch.displayName !== undefined) updatePayload.display_name = patch.displayName;
    if (patch.bio !== undefined) updatePayload.bio = patch.bio;
    if (patch.institution !== undefined) updatePayload.institution = patch.institution;
    if (patch.presencePrivacy !== undefined) updatePayload.presence_privacy = patch.presencePrivacy;
    if (patch.readerPrefs !== undefined) updatePayload.reader_prefs = patch.readerPrefs;

    const { data, error } = await this.supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', userId)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to update profile.');
    return mapProfile(data);
  }

  async listCategories(): Promise<Category[]> {
    const { data, error } = await this.supabase.from('categories').select('*').order('name');
    if (error) throw new Error(error.message);
    return (data ?? []).map((c) => ({
      id: String(c.id),
      slug: String(c.slug),
      name: String(c.name),
      description: String(c.description ?? ''),
    }));
  }

  async listBooks(params?: {
    search?: string;
    categorySlug?: string;
    onlyStudentResources?: boolean;
  }): Promise<Book[]> {
    const categories = await this.listCategories();
    const catById = new Map(categories.map((c) => [c.id, c]));
    let query = this.supabase.from('books').select('*').order('created_at', { ascending: false });

    if (params?.onlyStudentResources) {
      query = query.eq('is_student_resource', true);
    }
    if (params?.categorySlug && params.categorySlug !== 'all') {
      const cat = categories.find((c) => c.slug === params.categorySlug);
      if (!cat) return [];
      query = query.eq('category_id', cat.id);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    let mapped = (data ?? []).map((row) =>
      mapBook(row, row.category_id ? catById.get(String(row.category_id))?.name : undefined)
    );

    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      mapped = mapped.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q) ||
          b.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }

    return mapped;
  }

  async getBook(bookId: string): Promise<Book | null> {
    const { data, error } = await this.supabase
      .from('books')
      .select('*, categories(name)')
      .eq('id', bookId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const cat = data.categories as { name?: string } | null;
    return mapBook(data, cat?.name);
  }

  async getUserBooks(userId: string): Promise<UserBook[]> {
    const { data, error } = await this.supabase
      .from('user_books')
      .select('*')
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      bookId: String(row.book_id),
      status: row.status as BookshelfStatus,
      currentChapter: Number(row.current_chapter ?? 0),
      progressPercent: Number(row.progress_percent ?? 0),
      lastReadAt: row.last_read_at ? String(row.last_read_at) : null,
      updatedAt: String(row.updated_at),
    }));
  }

  async upsertUserBook(
    userId: string,
    bookId: string,
    patch: { status?: BookshelfStatus; currentChapter?: number; progressPercent?: number }
  ): Promise<UserBook> {
    const { data, error } = await this.supabase
      .from('user_books')
      .upsert(
        {
          user_id: userId,
          book_id: bookId,
          ...(patch.status ? { status: patch.status } : {}),
          ...(patch.currentChapter !== undefined ? { current_chapter: patch.currentChapter } : {}),
          ...(patch.progressPercent !== undefined ? { progress_percent: patch.progressPercent } : {}),
          last_read_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,book_id' }
      )
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to save bookshelf.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      bookId: String(data.book_id),
      status: data.status as BookshelfStatus,
      currentChapter: Number(data.current_chapter ?? 0),
      progressPercent: Number(data.progress_percent ?? 0),
      lastReadAt: data.last_read_at ? String(data.last_read_at) : null,
      updatedAt: String(data.updated_at),
    };
  }

  async saveExternalBookToShelf(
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
  ): Promise<{ book: Book; userBook: UserBook }> {
    const { data: existing } = await this.supabase
      .from('books')
      .select('*')
      .eq('external_id', input.externalId)
      .maybeSingle();

    let bookRow = existing;
    if (!bookRow) {
      const { data: inserted, error } = await this.supabase
        .from('books')
        .insert({
          external_id: input.externalId,
          title: input.title,
          author: input.authors.join(', ') || 'Unknown Author',
          authors: input.authors,
          description: input.description,
          cover_url: input.coverUrl,
          isbn: input.isbn,
          source_url: input.sourceUrl,
          read_link: input.readLink ?? null,
          preview_link: input.previewLink ?? null,
          buy_link: input.buyLink ?? null,
          price_amount: input.priceAmount ?? null,
          price_currency: input.priceCurrency ?? null,
          availability: input.availability ?? null,
          content_text: input.description || 'External edition',
          chapters: [{ index: 0, title: 'Summary', content: input.description || '' }],
          page_count: 1,
          license: 'External Source',
          created_by: userId,
        })
        .select('*')
        .single();
      if (error || !inserted) throw new Error(error?.message ?? 'Failed to save book.');
      bookRow = inserted;
    }

    const book = mapBook(bookRow);
    const userBook = await this.upsertUserBook(userId, book.id, { status: 'want_to_read' });
    return { book, userBook };
  }

  async listBookmarks(userId: string, bookId: string): Promise<Bookmark[]> {
    const { data, error } = await this.supabase
      .from('bookmarks')
      .select('*')
      .eq('user_id', userId)
      .eq('book_id', bookId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((b) => ({
      id: String(b.id),
      userId: String(b.user_id),
      bookId: String(b.book_id),
      chapterIndex: Number(b.chapter_index),
      positionPercent: Number(b.position_percent),
      label: String(b.label ?? ''),
      createdAt: String(b.created_at),
    }));
  }

  async addBookmark(
    userId: string,
    input: { bookId: string; chapterIndex: number; positionPercent: number; label: string }
  ): Promise<Bookmark> {
    const { data, error } = await this.supabase
      .from('bookmarks')
      .insert({
        user_id: userId,
        book_id: input.bookId,
        chapter_index: input.chapterIndex,
        position_percent: input.positionPercent,
        label: input.label,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to add bookmark.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      bookId: String(data.book_id),
      chapterIndex: Number(data.chapter_index),
      positionPercent: Number(data.position_percent),
      label: String(data.label ?? ''),
      createdAt: String(data.created_at),
    };
  }

  async deleteBookmark(userId: string, bookmarkId: string): Promise<void> {
    const { error } = await this.supabase
      .from('bookmarks')
      .delete()
      .eq('id', bookmarkId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async listNotes(userId: string, bookId: string): Promise<ReadingNote[]> {
    const { data, error } = await this.supabase
      .from('reading_notes')
      .select('*')
      .eq('book_id', bookId)
      .or(`user_id.eq.${userId},is_private.eq.false`)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((n) => ({
      id: String(n.id),
      userId: String(n.user_id),
      bookId: String(n.book_id),
      chapterIndex: Number(n.chapter_index),
      highlightText: String(n.highlight_text ?? ''),
      noteText: String(n.note_text),
      isPrivate: Boolean(n.is_private),
      createdAt: String(n.created_at),
      updatedAt: String(n.updated_at),
    }));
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
    const payload = {
      ...(input.id ? { id: input.id } : {}),
      user_id: userId,
      book_id: input.bookId,
      chapter_index: input.chapterIndex,
      highlight_text: input.highlightText,
      note_text: input.noteText,
      is_private: input.isPrivate ?? true,
    };
    const { data, error } = await this.supabase
      .from('reading_notes')
      .upsert(payload)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to save note.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      bookId: String(data.book_id),
      chapterIndex: Number(data.chapter_index),
      highlightText: String(data.highlight_text ?? ''),
      noteText: String(data.note_text),
      isPrivate: Boolean(data.is_private),
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    };
  }

  async deleteNote(userId: string, noteId: string): Promise<void> {
    const { error } = await this.supabase
      .from('reading_notes')
      .delete()
      .eq('id', noteId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async listReviews(bookId: string): Promise<Review[]> {
    const { data, error } = await this.supabase
      .from('reviews')
      .select('*, profiles(display_name)')
      .eq('book_id', bookId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      authorName: (r.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      bookId: String(r.book_id),
      rating: Number(r.rating),
      comment: String(r.comment ?? ''),
      createdAt: String(r.created_at),
    }));
  }

  async upsertReview(
    userId: string,
    input: { bookId: string; rating: number; comment: string }
  ): Promise<Review> {
    const { data, error } = await this.supabase
      .from('reviews')
      .upsert(
        {
          user_id: userId,
          book_id: input.bookId,
          rating: input.rating,
          comment: input.comment,
        },
        { onConflict: 'user_id,book_id' }
      )
      .select('*, profiles(display_name)')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to save review.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      authorName: (data.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      bookId: String(data.book_id),
      rating: Number(data.rating),
      comment: String(data.comment ?? ''),
      createdAt: String(data.created_at),
    };
  }

  async listRooms(_userId: string): Promise<ReadingRoom[]> {
    const { data, error } = await this.supabase
      .from('reading_rooms')
      .select('*')
      .eq('is_archived', false)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapRoom);
  }

  async getRoom(roomId: string): Promise<ReadingRoom | null> {
    const { data, error } = await this.supabase
      .from('reading_rooms')
      .select('*')
      .eq('id', roomId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapRoom(data) : null;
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
    const { data, error } = await this.supabase
      .from('reading_rooms')
      .insert({
        name: input.name,
        description: input.description,
        host_id: hostId,
        visibility: input.visibility,
        room_code: generateRoomCode(),
        theme: input.theme,
        mode: input.mode,
        max_capacity: input.maxCapacity,
        book_id: input.bookId,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to create reading room.');
    await this.joinRoom(hostId, { roomId: String(data.id), privacyMode: 'show_name' });
    return mapRoom(data);
  }

  async joinRoom(
    _userId: string,
    input: { roomId?: string; roomCode?: string; privacyMode: PresencePrivacy }
  ): Promise<{ room: ReadingRoom; member: RoomMember }> {
    const { data, error } = await this.supabase.rpc('join_reading_room', {
      p_room_id: input.roomId ?? null,
      p_room_code: input.roomCode ?? null,
      p_privacy_mode: input.privacyMode,
    });
    if (error || !data) throw new Error(error?.message ?? 'Unable to join room.');
    const payload = data as { room: Record<string, unknown>; member: Record<string, unknown> };
    return {
      room: mapRoom(payload.room),
      member: {
        id: String(payload.member.id),
        roomId: String(payload.member.room_id),
        userId: String(payload.member.user_id),
        displayName: 'Reader',
        privacyMode: payload.member.privacy_mode as PresencePrivacy,
        status: payload.member.status as 'active' | 'removed',
        joinedAt: String(payload.member.joined_at),
      },
    };
  }

  async leaveRoom(userId: string, roomId: string): Promise<void> {
    const { error } = await this.supabase
      .from('room_members')
      .delete()
      .eq('room_id', roomId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async listRoomMembers(roomId: string): Promise<RoomMember[]> {
    const { data, error } = await this.supabase
      .from('room_members')
      .select('*, profiles(display_name)')
      .eq('room_id', roomId)
      .eq('status', 'active');
    if (error) throw new Error(error.message);
    return (data ?? []).map((m) => {
      const privacyMode = m.privacy_mode as PresencePrivacy;
      const rawName = (m.profiles as { display_name?: string } | null)?.display_name ?? 'Reader';
      return {
        id: String(m.id),
        roomId: String(m.room_id),
        userId: String(m.user_id),
        displayName:
          privacyMode === 'anonymous'
            ? 'Anonymous Reader'
            : privacyMode === 'hidden'
              ? 'Hidden Reader'
              : rawName,
        privacyMode,
        status: m.status as 'active' | 'removed',
        joinedAt: String(m.joined_at),
      };
    });
  }

  async updateMemberPrivacy(
    userId: string,
    roomId: string,
    privacyMode: PresencePrivacy
  ): Promise<RoomMember> {
    const { data, error } = await this.supabase
      .from('room_members')
      .update({ privacy_mode: privacyMode })
      .eq('room_id', roomId)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to update privacy.');
    return {
      id: String(data.id),
      roomId: String(data.room_id),
      userId: String(data.user_id),
      displayName: 'Reader',
      privacyMode: data.privacy_mode as PresencePrivacy,
      status: data.status as 'active' | 'removed',
      joinedAt: String(data.joined_at),
    };
  }

  async updateRoomSettings(
    hostId: string,
    roomId: string,
    patch: { theme?: RoomTheme; mode?: RoomMode; isLocked?: boolean; bookId?: string | null }
  ): Promise<ReadingRoom> {
    const updatePayload: Record<string, unknown> = {};
    if (patch.theme !== undefined) updatePayload.theme = patch.theme;
    if (patch.mode !== undefined) updatePayload.mode = patch.mode;
    if (patch.isLocked !== undefined) updatePayload.is_locked = patch.isLocked;
    if (patch.bookId !== undefined) updatePayload.book_id = patch.bookId;

    const { data, error } = await this.supabase
      .from('reading_rooms')
      .update(updatePayload)
      .eq('id', roomId)
      .eq('host_id', hostId)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to update room.');
    return mapRoom(data);
  }

  async kickMember(_hostId: string, roomId: string, targetUserId: string): Promise<void> {
    const { error } = await this.supabase
      .from('room_members')
      .update({ status: 'removed' })
      .eq('room_id', roomId)
      .eq('user_id', targetUserId);
    if (error) throw new Error(error.message);
  }

  async transferHost(hostId: string, roomId: string, targetUserId: string): Promise<ReadingRoom> {
    const { data, error } = await this.supabase
      .from('reading_rooms')
      .update({ host_id: targetUserId })
      .eq('id', roomId)
      .eq('host_id', hostId)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to transfer host.');
    return mapRoom(data);
  }

  async controlTimer(
    hostId: string,
    roomId: string,
    action: 'start' | 'pause' | 'reset' | 'set_duration',
    durationSec?: number
  ): Promise<ReadingRoom> {
    const current = await this.getRoom(roomId);
    if (!current) throw new Error('Room not found.');

    const patch: Record<string, unknown> = {};
    const nowMs = Date.now();

    if (action === 'set_duration' && durationSec) {
      const clamped = Math.min(14400, Math.max(60, Math.floor(durationSec)));
      patch.timer_duration_sec = clamped;
      patch.timer_remaining_sec = clamped;
      patch.timer_status = 'idle';
      patch.timer_started_at = null;
    } else if (action === 'start') {
      patch.timer_remaining_sec =
        current.timerRemainingSec <= 0 ? current.timerDurationSec : current.timerRemainingSec;
      patch.timer_status = 'running';
      patch.timer_started_at = new Date(nowMs).toISOString();
    } else if (action === 'pause') {
      let remaining = current.timerRemainingSec;
      if (current.timerStatus === 'running' && current.timerStartedAt) {
        const elapsed = Math.floor(
          (nowMs - new Date(current.timerStartedAt).getTime()) / 1000
        );
        remaining = Math.max(0, remaining - elapsed);
      }
      patch.timer_remaining_sec = remaining;
      patch.timer_status = 'paused';
      patch.timer_started_at = null;
    } else if (action === 'reset') {
      patch.timer_remaining_sec = current.timerDurationSec;
      patch.timer_status = 'idle';
      patch.timer_started_at = null;
    }

    const { data, error } = await this.supabase
      .from('reading_rooms')
      .update(patch)
      .eq('id', roomId)
      .eq('host_id', hostId)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to update timer.');
    return mapRoom(data);
  }

  async listRoomMessages(roomId: string): Promise<DiscussionMessage[]> {
    const { data, error } = await this.supabase
      .from('discussions')
      .select('*, profiles(display_name)')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((m) => ({
      id: String(m.id),
      roomId: m.room_id ? String(m.room_id) : null,
      clubId: m.club_id ? String(m.club_id) : null,
      bookId: m.book_id ? String(m.book_id) : null,
      chapterIndex: m.chapter_index !== null ? Number(m.chapter_index) : null,
      userId: String(m.user_id),
      authorName: (m.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      content: String(m.content),
      createdAt: String(m.created_at),
    }));
  }

  async sendRoomMessage(
    userId: string,
    roomId: string,
    content: string
  ): Promise<DiscussionMessage> {
    const { data, error } = await this.supabase
      .from('discussions')
      .insert({ room_id: roomId, user_id: userId, content: content.trim() })
      .select('*, profiles(display_name)')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to send message.');
    return {
      id: String(data.id),
      roomId: String(data.room_id),
      clubId: null,
      bookId: null,
      chapterIndex: null,
      userId: String(data.user_id),
      authorName: (data.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      content: String(data.content),
      createdAt: String(data.created_at),
    };
  }

  subscribeRoom(
    roomId: string,
    user: { userId: string; displayName: string; privacyMode: PresencePrivacy; isHost: boolean },
    callbacks: RoomRealtimeCallbacks
  ): () => void {
    const channel = this.supabase.channel(`room:${roomId}`, {
      config: { presence: { key: user.userId } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<RoomPresencePeer>();
        const peers: RoomPresencePeer[] = [];
        for (const entries of Object.values(state)) {
          for (const p of entries) {
            peers.push({
              ...p,
              displayName:
                p.privacyMode === 'anonymous'
                  ? 'Anonymous Reader'
                  : p.privacyMode === 'hidden'
                    ? 'Hidden Reader'
                    : p.displayName,
            });
          }
        }
        callbacks.onPresenceChange(peers);
      })
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'reading_rooms', filter: `id=eq.${roomId}` },
        (payload) => {
          callbacks.onRoomChange(mapRoom(payload.new as Record<string, unknown>));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_members', filter: `room_id=eq.${roomId}` },
        () => {
          void this.listRoomMembers(roomId).then(callbacks.onMembersChange);
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'discussions', filter: `room_id=eq.${roomId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          callbacks.onMessageReceived({
            id: String(row.id),
            roomId: String(row.room_id),
            clubId: null,
            bookId: null,
            chapterIndex: null,
            userId: String(row.user_id),
            authorName: 'Reader',
            content: String(row.content),
            createdAt: String(row.created_at),
          });
        }
      )
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            userId: user.userId,
            displayName: user.displayName,
            privacyMode: user.privacyMode,
            isHost: user.isHost,
            joinedAt: new Date().toISOString(),
            lastSeenAt: Date.now(),
          });
        }
      });

    return () => {
      void this.supabase.removeChannel(channel);
    };
  }

  async logSession(
    userId: string,
    input: {
      roomId: string | null;
      bookId: string | null;
      durationMinutes: number;
      mode: 'solo' | 'silent_room' | 'discussion_room';
    }
  ): Promise<ReadingSession> {
    const { data, error } = await this.supabase
      .from('reading_sessions')
      .insert({
        user_id: userId,
        room_id: input.roomId,
        book_id: input.bookId,
        duration_minutes: Math.max(1, Math.round(input.durationMinutes)),
        mode: input.mode,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to log reading session.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      roomId: data.room_id ? String(data.room_id) : null,
      bookId: data.book_id ? String(data.book_id) : null,
      durationMinutes: Number(data.duration_minutes),
      mode: data.mode as ReadingSession['mode'],
      completedAt: String(data.completed_at),
    };
  }

  async listSessions(userId: string): Promise<ReadingSession[]> {
    const { data, error } = await this.supabase
      .from('reading_sessions')
      .select('*, reading_rooms(name), books(title)')
      .eq('user_id', userId)
      .order('completed_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((s) => ({
      id: String(s.id),
      userId: String(s.user_id),
      roomId: s.room_id ? String(s.room_id) : null,
      roomName: (s.reading_rooms as { name?: string } | null)?.name ?? null,
      bookId: s.book_id ? String(s.book_id) : null,
      bookTitle: (s.books as { title?: string } | null)?.title ?? null,
      durationMinutes: Number(s.duration_minutes),
      mode: s.mode as ReadingSession['mode'],
      completedAt: String(s.completed_at),
    }));
  }

  async getGoal(userId: string): Promise<ReadingGoal> {
    const { data, error } = await this.supabase
      .from('reading_goals')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) {
      return {
        id: 'default',
        userId,
        dailyMinutesTarget: 30,
        weeklyBooksTarget: 1,
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      id: String(data.id),
      userId: String(data.user_id),
      dailyMinutesTarget: Number(data.daily_minutes_target),
      weeklyBooksTarget: Number(data.weekly_books_target),
      updatedAt: String(data.updated_at),
    };
  }

  async upsertGoal(
    userId: string,
    input: { dailyMinutesTarget: number; weeklyBooksTarget: number }
  ): Promise<ReadingGoal> {
    const { data, error } = await this.supabase
      .from('reading_goals')
      .upsert(
        {
          user_id: userId,
          daily_minutes_target: input.dailyMinutesTarget,
          weekly_books_target: input.weeklyBooksTarget,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to save reading goal.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      dailyMinutesTarget: Number(data.daily_minutes_target),
      weeklyBooksTarget: Number(data.weekly_books_target),
      updatedAt: String(data.updated_at),
    };
  }

  async createReport(
    reporterId: string,
    input: { targetType: ReportTargetType; targetId: string; reason: string }
  ): Promise<Report> {
    const { data, error } = await this.supabase
      .from('reports')
      .insert({
        reporter_id: reporterId,
        target_type: input.targetType,
        target_id: input.targetId,
        reason: input.reason,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to submit report.');
    return {
      id: String(data.id),
      reporterId: String(data.reporter_id),
      targetType: data.target_type as ReportTargetType,
      targetId: String(data.target_id),
      reason: String(data.reason),
      status: data.status as ReportStatus,
      reviewedBy: null,
      resolutionNote: String(data.resolution_note ?? ''),
      createdAt: String(data.created_at),
    };
  }

  async listReports(_adminId: string): Promise<Report[]> {
    const token = await this.getAccessToken();
    const res = await fetch(`${API_URL}/api/v1/admin/reports`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = (await res.json()) as { reports?: Array<Record<string, unknown>>; error?: { message: string } };
    if (!res.ok) throw new Error(body.error?.message ?? 'Failed to load reports.');
    return (body.reports ?? []).map((r) => ({
      id: String(r.id),
      reporterId: String(r.reporter_id),
      targetType: r.target_type as ReportTargetType,
      targetId: String(r.target_id),
      reason: String(r.reason),
      status: r.status as ReportStatus,
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
      resolutionNote: String(r.resolution_note ?? ''),
      createdAt: String(r.created_at),
    }));
  }

  async resolveReport(
    _adminId: string,
    reportId: string,
    input: {
      status: Exclude<ReportStatus, 'open'>;
      resolutionNote: string;
      action?: 'none' | 'archive_room' | 'suspend_user' | 'delete_message';
    }
  ): Promise<Report> {
    const token = await this.getAccessToken();
    const res = await fetch(`${API_URL}/api/v1/admin/reports/${reportId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const body = (await res.json()) as { report?: Record<string, unknown>; error?: { message: string } };
    if (!res.ok || !body.report) throw new Error(body.error?.message ?? 'Failed to resolve report.');
    const r = body.report;
    return {
      id: String(r.id),
      reporterId: String(r.reporter_id),
      targetType: r.target_type as ReportTargetType,
      targetId: String(r.target_id),
      reason: String(r.reason),
      status: r.status as ReportStatus,
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
      resolutionNote: String(r.resolution_note ?? ''),
      createdAt: String(r.created_at),
    };
  }

  async importBook(
    _adminId: string,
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
    const token = await this.getAccessToken();
    const res = await fetch(`${API_URL}/api/v1/admin/books/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const body = (await res.json()) as { book?: Record<string, unknown>; error?: { message: string } };
    if (!res.ok || !body.book) throw new Error(body.error?.message ?? 'Failed to import book.');
    return mapBook(body.book);
  }

  async listBookClubs(): Promise<BookClub[]> {
    const { data, error } = await this.supabase
      .from('book_clubs')
      .select('*, books(title), profiles(display_name)')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      description: String(c.description ?? ''),
      bookId: c.book_id ? String(c.book_id) : null,
      bookTitle: (c.books as { title?: string } | null)?.title ?? null,
      ownerId: String(c.owner_id),
      ownerName: (c.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      createdAt: String(c.created_at),
    }));
  }

  async createBookClub(
    ownerId: string,
    input: { name: string; description: string; bookId: string | null }
  ): Promise<BookClub> {
    const { data, error } = await this.supabase
      .from('book_clubs')
      .insert({
        name: input.name,
        description: input.description,
        book_id: input.bookId,
        owner_id: ownerId,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to create book club.');
    return {
      id: String(data.id),
      name: String(data.name),
      description: String(data.description ?? ''),
      bookId: data.book_id ? String(data.book_id) : null,
      ownerId: String(data.owner_id),
      createdAt: String(data.created_at),
    };
  }

  async listClubDiscussions(clubId: string): Promise<DiscussionMessage[]> {
    const { data, error } = await this.supabase
      .from('discussions')
      .select('*, profiles(display_name)')
      .eq('club_id', clubId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((m) => ({
      id: String(m.id),
      roomId: null,
      clubId: String(m.club_id),
      bookId: m.book_id ? String(m.book_id) : null,
      chapterIndex: m.chapter_index !== null ? Number(m.chapter_index) : null,
      userId: String(m.user_id),
      authorName: (m.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      content: String(m.content),
      createdAt: String(m.created_at),
    }));
  }

  async postClubDiscussion(
    userId: string,
    input: { clubId: string; chapterIndex: number | null; content: string }
  ): Promise<DiscussionMessage> {
    const { data, error } = await this.supabase
      .from('discussions')
      .insert({
        club_id: input.clubId,
        chapter_index: input.chapterIndex,
        user_id: userId,
        content: input.content,
      })
      .select('*, profiles(display_name)')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to post discussion.');
    return {
      id: String(data.id),
      roomId: null,
      clubId: String(data.club_id),
      bookId: null,
      chapterIndex: data.chapter_index !== null ? Number(data.chapter_index) : null,
      userId: String(data.user_id),
      authorName: (data.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      content: String(data.content),
      createdAt: String(data.created_at),
    };
  }

  async listCommunityUpdates(): Promise<CommunityUpdate[]> {
    const { data, error } = await this.supabase
      .from('community_updates')
      .select('*, profiles(display_name), books(title)')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((u) => ({
      id: String(u.id),
      userId: String(u.user_id),
      authorName: (u.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      bookId: u.book_id ? String(u.book_id) : null,
      bookTitle: (u.books as { title?: string } | null)?.title ?? null,
      kind: u.kind === 'quote' ? 'quote' : 'update',
      content: String(u.content),
      reactionCount: Number(u.reaction_count ?? 0),
      createdAt: String(u.created_at),
    }));
  }

  async createCommunityUpdate(
    userId: string,
    input: { bookId: string | null; kind: 'update' | 'quote'; content: string }
  ): Promise<CommunityUpdate> {
    const { data, error } = await this.supabase
      .from('community_updates')
      .insert({
        user_id: userId,
        book_id: input.bookId,
        kind: input.kind,
        content: input.content,
      })
      .select('*, profiles(display_name), books(title)')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to publish update.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      authorName: (data.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      bookId: data.book_id ? String(data.book_id) : null,
      bookTitle: (data.books as { title?: string } | null)?.title ?? null,
      kind: data.kind === 'quote' ? 'quote' : 'update',
      content: String(data.content),
      reactionCount: Number(data.reaction_count ?? 0),
      createdAt: String(data.created_at),
    };
  }

  async reactToUpdate(updateId: string): Promise<CommunityUpdate> {
    const { data: current } = await this.supabase
      .from('community_updates')
      .select('reaction_count')
      .eq('id', updateId)
      .single();
    const { data, error } = await this.supabase
      .from('community_updates')
      .update({ reaction_count: Number(current?.reaction_count ?? 0) + 1 })
      .eq('id', updateId)
      .select('*, profiles(display_name), books(title)')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to react.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      authorName: (data.profiles as { display_name?: string } | null)?.display_name ?? 'Reader',
      bookId: data.book_id ? String(data.book_id) : null,
      bookTitle: (data.books as { title?: string } | null)?.title ?? null,
      kind: data.kind === 'quote' ? 'quote' : 'update',
      content: String(data.content),
      reactionCount: Number(data.reaction_count ?? 0),
      createdAt: String(data.created_at),
    };
  }

  async listFollowingIds(userId: string): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', userId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((f) => String(f.following_id));
  }

  async toggleFollow(userId: string, targetUserId: string): Promise<boolean> {
    const { data: existing } = await this.supabase
      .from('follows')
      .select('id')
      .eq('follower_id', userId)
      .eq('following_id', targetUserId)
      .maybeSingle();
    if (existing) {
      await this.supabase.from('follows').delete().eq('id', existing.id);
      return false;
    }
    await this.supabase
      .from('follows')
      .insert({ follower_id: userId, following_id: targetUserId });
    return true;
  }

  async listSemesterLists(userId: string): Promise<SemesterList[]> {
    const { data, error } = await this.supabase
      .from('semester_lists')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((l) => ({
      id: String(l.id),
      userId: String(l.user_id),
      title: String(l.title),
      term: String(l.term ?? ''),
      bookIds: Array.isArray(l.book_ids) ? (l.book_ids as string[]) : [],
      createdAt: String(l.created_at),
    }));
  }

  async createSemesterList(
    userId: string,
    input: { title: string; term: string; bookIds: string[] }
  ): Promise<SemesterList> {
    const { data, error } = await this.supabase
      .from('semester_lists')
      .insert({
        user_id: userId,
        title: input.title,
        term: input.term,
        book_ids: input.bookIds,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to create list.');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      title: String(data.title),
      term: String(data.term ?? ''),
      bookIds: Array.isArray(data.book_ids) ? (data.book_ids as string[]) : [],
      createdAt: String(data.created_at),
    };
  }
}
