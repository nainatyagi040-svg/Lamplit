import type {
  Book,
  BookClub,
  Category,
  CommunityUpdate,
  DiscussionMessage,
  Profile,
  ReadingGoal,
  ReadingRoom,
  ReadingSession,
  Report,
  Review,
  RoomMember,
  SemesterList,
  UserBook,
} from '@/types/domain';

export interface MockUserRecord {
  profile: Profile;
  password: string;
}

export interface MockDbState {
  users: MockUserRecord[];
  categories: Category[];
  books: Book[];
  userBooks: UserBook[];
  bookmarks: Array<{
    id: string;
    userId: string;
    bookId: string;
    chapterIndex: number;
    positionPercent: number;
    label: string;
    createdAt: string;
  }>;
  readingNotes: Array<{
    id: string;
    userId: string;
    bookId: string;
    chapterIndex: number;
    highlightText: string;
    noteText: string;
    isPrivate: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
  reviews: Review[];
  rooms: ReadingRoom[];
  roomMembers: RoomMember[];
  discussions: DiscussionMessage[];
  sessions: ReadingSession[];
  goals: ReadingGoal[];
  reports: Report[];
  bookClubs: BookClub[];
  communityUpdates: CommunityUpdate[];
  follows: Array<{ followerId: string; followingId: string }>;
  semesterLists: SemesterList[];
}

export const DEMO_ADMIN_ID = '00000000-0000-0000-0000-000000000001';
export const DEMO_ALICE_ID = '00000000-0000-0000-0000-000000000002';
export const DEMO_BOB_ID = '00000000-0000-0000-0000-000000000003';

export function createInitialSeedState(): MockDbState {
  const now = new Date().toISOString();

  const users: MockUserRecord[] = [
    {
      password: 'Admin123!',
      profile: {
        id: DEMO_ADMIN_ID,
        email: 'admin@lamplit.edu',
        displayName: 'Lamplit Moderator',
        bio: 'Campus library coordinator and community moderator.',
        institution: 'Lamplit University',
        role: 'admin',
        presencePrivacy: 'show_name',
        readerPrefs: { fontSize: 18, lineHeight: 1.7, theme: 'light' },
        isSuspended: false,
        createdAt: now,
      },
    },
    {
      password: 'Password123!',
      profile: {
        id: DEMO_ALICE_ID,
        email: 'alice@lamplit.edu',
        displayName: 'Alice Chen',
        bio: 'Literature & Philosophy undergraduate building a daily reading habit.',
        institution: 'State University',
        role: 'reader',
        presencePrivacy: 'show_name',
        readerPrefs: { fontSize: 18, lineHeight: 1.7, theme: 'sepia' },
        isSuspended: false,
        createdAt: now,
      },
    },
    {
      password: 'Password123!',
      profile: {
        id: DEMO_BOB_ID,
        email: 'bob@lamplit.edu',
        displayName: 'Bob Patel',
        bio: 'Preparing for graduate entrance exams using Silent Together reading blocks.',
        institution: 'National Institute of Tech',
        role: 'reader',
        presencePrivacy: 'show_name',
        readerPrefs: { fontSize: 17, lineHeight: 1.65, theme: 'light' },
        isSuspended: false,
        createdAt: now,
      },
    },
  ];

  const categories: Category[] = [
    {
      id: '11111111-1111-1111-1111-111111111101',
      slug: 'classics',
      name: 'Classic Literature',
      description: 'Timeless public-domain fiction and literary works.',
    },
    {
      id: '11111111-1111-1111-1111-111111111102',
      slug: 'philosophy',
      name: 'Philosophy & Ethics',
      description: 'Foundational philosophical texts and reflective essays.',
    },
    {
      id: '11111111-1111-1111-1111-111111111103',
      slug: 'strategy',
      name: 'Strategy & History',
      description: 'Historical treatises on planning, leadership, and strategy.',
    },
    {
      id: '11111111-1111-1111-1111-111111111104',
      slug: 'science-fiction',
      name: 'Gothic & Speculative',
      description: 'Early speculative, gothic, and imaginative fiction.',
    },
    {
      id: '11111111-1111-1111-1111-111111111105',
      slug: 'study-resources',
      name: 'Student Resources',
      description: 'Open-license academic guides and study methodologies.',
    },
  ];

  const books: Book[] = [
    {
      id: '22222222-2222-2222-2222-222222222201',
      title: 'Pride and Prejudice',
      author: 'Jane Austen',
      description:
        'A Regency-era novel of manners exploring character judgment, family expectations, and social class.',
      categoryId: categories[0].id,
      categoryName: categories[0].name,
      coverUrl: 'https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg',
      contentText:
        'Public-domain edition prepared for focused student reading with chapter study notes.',
      chapters: [
        {
          index: 0,
          title: 'Chapter 1 — Opening Observations',
          content:
            'The novel opens in Longbourn as the Bennet family discusses the arrival of a wealthy newcomer at Netherfield Park.\n\nThrough brisk dialogue between Mr. and Mrs. Bennet, Austen establishes the household pressures surrounding marriage, inheritance, and reputation in early nineteenth-century rural England.\n\nStudy Focus: Notice how irony frames the very first conversation and contrasts pragmatic realism with social anxiety.',
        },
        {
          index: 1,
          title: 'Chapter 2 — The Expected Visit',
          content:
            'Mr. Bennet quietly pays a formal call on Mr. Bingley before revealing the news to his family.\n\nThis brief episode highlights the playful, detached humor that defines Mr. Bennet as well as the lively curiosity of Elizabeth and her sisters.\n\nStudy Focus: Track how limited third-person narration shapes the reader\'s first impression of each sister.',
        },
        {
          index: 2,
          title: 'Chapter 3 — The Meryton Assembly',
          content:
            'At the local assembly ball, Mr. Bingley makes an amiable impression while his companion Mr. Darcy appears aloof and critical.\n\nElizabeth overhears an unguarded remark from Darcy, sowing the early tension between pride and prejudice that drives the rest of the narrative.',
        },
      ],
      pageCount: 279,
      keywords: ['romance', 'regency', 'austen', 'classic', 'literature'],
      sourceUrl: 'https://www.gutenberg.org/ebooks/1342',
      license: 'Public Domain',
      isStudentResource: false,
      createdAt: now,
    },
    {
      id: '22222222-2222-2222-2222-222222222202',
      title: 'Frankenstein; Or, The Modern Prometheus',
      author: 'Mary Wollstonecraft Shelley',
      description:
        'A foundational gothic work examining scientific ambition, isolation, and moral responsibility.',
      categoryId: categories[3].id,
      categoryName: categories[3].name,
      coverUrl: 'https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg',
      contentText: 'Public-domain epistolary opening and early chapters for academic study.',
      chapters: [
        {
          index: 0,
          title: 'Letter 1 — Expedition North',
          content:
            'Explorer Robert Walton writes to his sister Margaret Saville from St. Petersburg as he prepares an expedition toward the Arctic.\n\nWalton\'s yearning for discovery and companionship foreshadows the tragic drive for knowledge at the center of Victor Frankenstein\'s story.',
        },
        {
          index: 1,
          title: 'Chapter 1 — Early Years in Geneva',
          content:
            'Rescued from the ice, Victor begins recounting his upbringing in Geneva, his parents\' devotion, and the sheltered childhood that nurtured his intense curiosity about natural philosophy.\n\nStudy Focus: Compare Walton\'s framing letters with Victor\'s retrospective narration.',
        },
      ],
      pageCount: 280,
      keywords: ['gothic', 'science', 'shelley', 'ethics', 'classic'],
      sourceUrl: 'https://www.gutenberg.org/ebooks/84',
      license: 'Public Domain',
      isStudentResource: false,
      createdAt: now,
    },
    {
      id: '22222222-2222-2222-2222-222222222203',
      title: 'Meditations',
      author: 'Marcus Aurelius',
      description:
        'Private Stoic reflections on self-discipline, focus, gratitude, and calm resilience under pressure.',
      categoryId: categories[1].id,
      categoryName: categories[1].name,
      coverUrl: 'https://www.gutenberg.org/cache/epub/2680/pg2680.cover.medium.jpg',
      contentText: 'Stoic study edition of Meditations for daily reflective reading.',
      chapters: [
        {
          index: 0,
          title: 'Book I — Debts of Gratitude',
          content:
            'Marcus begins not with abstract theory, but by listing the virtues he observed in family members, teachers, and mentors: patience, modesty, diligence, and steadiness of temper.\n\nReflection Prompt: Which habits of focus have you inherited or practiced from mentors in your own studies?',
        },
        {
          index: 1,
          title: 'Book II — Governing Attention',
          content:
            'Written while on campaign, Book II reminds the reader to distinguish between external events we cannot command and the deliberate clarity of our own judgment.\n\nConsistency grows when each morning begins with deliberate intention rather than reactive distraction.',
        },
      ],
      pageCount: 192,
      keywords: ['stoicism', 'philosophy', 'habits', 'focus', 'ethics'],
      sourceUrl: 'https://www.gutenberg.org/ebooks/2680',
      license: 'Public Domain',
      isStudentResource: false,
      createdAt: now,
    },
    {
      id: '22222222-2222-2222-2222-222222222204',
      title: 'The Art of War',
      author: 'Sun Tzu',
      description:
        'Classical Chinese treatise on strategic preparation, resource management, and situational awareness.',
      categoryId: categories[2].id,
      categoryName: categories[2].name,
      coverUrl: 'https://www.gutenberg.org/cache/epub/132/pg132.cover.medium.jpg',
      contentText: 'Public-domain translation digest organized for strategy & history seminars.',
      chapters: [
        {
          index: 0,
          title: 'Chapter I — Laying Plans',
          content:
            'Strategic success begins with careful assessment before action. Sun Tzu frames planning around five interrelated factors: moral alignment, timing, terrain, leadership, and discipline.\n\nStudy Application: Competitive exam candidates often map these factors onto long-horizon syllabus planning.',
        },
        {
          index: 1,
          title: 'Chapter II — Managing Resources',
          content:
            'Prolonged effort without clear logistics depletes morale and energy. Sustainable preparation favors steady, well-paced execution over frantic sprints.',
        },
      ],
      pageCount: 112,
      keywords: ['strategy', 'history', 'planning', 'classic'],
      sourceUrl: 'https://www.gutenberg.org/ebooks/132',
      license: 'Public Domain',
      isStudentResource: false,
      createdAt: now,
    },
    {
      id: '22222222-2222-2222-2222-222222222205',
      title: "Alice's Adventures in Wonderland",
      author: 'Lewis Carroll',
      description:
        'A playful literary journey into wordplay, logic puzzles, and Victorian imagination.',
      categoryId: categories[0].id,
      categoryName: categories[0].name,
      coverUrl: 'https://www.gutenberg.org/cache/epub/11/pg11.cover.medium.jpg',
      contentText: 'Public-domain reader edition of Alice in Wonderland.',
      chapters: [
        {
          index: 0,
          title: 'Chapter I — Down the Rabbit-Hole',
          content:
            'Sitting drowsily beside her sister on a warm afternoon, Alice spots a hurried White Rabbit checking a pocket watch and follows it down a mysterious rabbit-hole.\n\nFalling slowly past cupboards and maps, she enters a strange hall of locked doors and shifting proportions.',
        },
        {
          index: 1,
          title: 'Chapter II — The Pool of Tears',
          content:
            'Growing and shrinking in quick succession, Alice navigates the absurd logic of Wonderland creatures and learns to question rigid rules with curiosity.',
        },
      ],
      pageCount: 160,
      keywords: ['fantasy', 'carroll', 'classic', 'logic', 'imagination'],
      sourceUrl: 'https://www.gutenberg.org/ebooks/11',
      license: 'Public Domain',
      isStudentResource: false,
      createdAt: now,
    },
    {
      id: '22222222-2222-2222-2222-222222222206',
      title: 'Active Reading & Note-Taking Handbook for Students',
      author: 'Lamplit Open Education Collective',
      description:
        'An open-license student handbook covering SQ3R active reading, spaced recall, and focused silent reading blocks.',
      categoryId: categories[4].id,
      categoryName: categories[4].name,
      coverUrl: null,
      contentText: 'CC BY 4.0 open student resource guide.',
      chapters: [
        {
          index: 0,
          title: 'Section 1 — The SQ3R Framework',
          content:
            'Survey: Spend three minutes scanning headings, learning objectives, and chapter summaries before reading word-for-word.\n\nQuestion: Turn each major heading into a concrete question you expect the text to answer.\n\nRead: Work inside a focused 25-to-50-minute block with notifications off.\n\nRecite & Review: Summarize key concepts in your own words using Lamplit reading notes.',
        },
        {
          index: 1,
          title: 'Section 2 — Reading Silent Together',
          content:
            'Studying beside peers in a Silent Together room builds gentle accountability without chat distraction. Set a shared timer, choose your preferred presence privacy level, and log completed blocks toward your weekly reading goal.',
        },
      ],
      pageCount: 24,
      keywords: ['study', 'sq3r', 'exams', 'academic', 'notes', 'resources'],
      sourceUrl: 'https://creativecommons.org/licenses/by/4.0/',
      license: 'CC BY 4.0',
      isStudentResource: true,
      createdAt: now,
    },
  ];

  const userBooks: UserBook[] = [
    {
      id: '33333333-3333-3333-3333-333333333301',
      userId: DEMO_ALICE_ID,
      bookId: books[2].id,
      status: 'currently_reading',
      currentChapter: 1,
      progressPercent: 50,
      lastReadAt: now,
      updatedAt: now,
    },
    {
      id: '33333333-3333-3333-3333-333333333302',
      userId: DEMO_ALICE_ID,
      bookId: books[0].id,
      status: 'want_to_read',
      currentChapter: 0,
      progressPercent: 0,
      lastReadAt: null,
      updatedAt: now,
    },
  ];

  const reviews: Review[] = [
    {
      id: '44444444-4444-4444-4444-444444444401',
      userId: DEMO_ALICE_ID,
      authorName: 'Alice Chen',
      bookId: books[2].id,
      rating: 5,
      comment: 'Ideal for quiet morning reading blocks before classes.',
      createdAt: now,
    },
    {
      id: '44444444-4444-4444-4444-444444444402',
      userId: DEMO_BOB_ID,
      authorName: 'Bob Patel',
      bookId: books[5].id,
      rating: 5,
      comment: 'The SQ3R checklist helped me organize my exam prep chapters.',
      createdAt: now,
    },
  ];

  const rooms: ReadingRoom[] = [
    {
      id: '55555555-5555-5555-5555-555555555501',
      name: 'Quiet Morning Classics',
      description: '25-minute silent reading sprints for literature & philosophy students.',
      hostId: DEMO_ALICE_ID,
      hostName: 'Alice Chen',
      bookId: books[2].id,
      bookTitle: books[2].title,
      visibility: 'public',
      roomCode: 'COZY25',
      theme: 'cozy_library',
      mode: 'silent',
      maxCapacity: 20,
      isLocked: false,
      isArchived: false,
      timerStatus: 'idle',
      timerDurationSec: 1500,
      timerRemainingSec: 1500,
      timerStartedAt: null,
      activeMemberCount: 1,
      createdAt: now,
    },
    {
      id: '55555555-5555-5555-5555-555555555502',
      name: 'Exam Prep Study Hall',
      description: '50-minute deep work sessions with discussion breaks.',
      hostId: DEMO_BOB_ID,
      hostName: 'Bob Patel',
      bookId: books[5].id,
      bookTitle: books[5].title,
      visibility: 'public',
      roomCode: 'EXAM50',
      theme: 'modern_study',
      mode: 'discussion',
      maxCapacity: 30,
      isLocked: false,
      isArchived: false,
      timerStatus: 'idle',
      timerDurationSec: 3000,
      timerRemainingSec: 3000,
      timerStartedAt: null,
      activeMemberCount: 1,
      createdAt: now,
    },
  ];

  const roomMembers: RoomMember[] = [
    {
      id: '66666666-6666-6666-6666-666666666601',
      roomId: rooms[0].id,
      userId: DEMO_ALICE_ID,
      displayName: 'Alice Chen',
      privacyMode: 'show_name',
      status: 'active',
      joinedAt: now,
    },
    {
      id: '66666666-6666-6666-6666-666666666602',
      roomId: rooms[1].id,
      userId: DEMO_BOB_ID,
      displayName: 'Bob Patel',
      privacyMode: 'show_name',
      status: 'active',
      joinedAt: now,
    },
  ];

  const discussions: DiscussionMessage[] = [
    {
      id: '77777777-7777-7777-7777-777777777701',
      roomId: rooms[1].id,
      clubId: null,
      bookId: books[5].id,
      chapterIndex: 0,
      userId: DEMO_BOB_ID,
      authorName: 'Bob Patel',
      content: 'Welcome everyone! Let us know what chapter you are tackling in this 50-minute sprint.',
      createdAt: now,
    },
  ];

  const sessions: ReadingSession[] = [
    {
      id: '88888888-8888-8888-8888-888888888801',
      userId: DEMO_ALICE_ID,
      roomId: rooms[0].id,
      roomName: rooms[0].name,
      bookId: books[2].id,
      bookTitle: books[2].title,
      durationMinutes: 25,
      mode: 'silent_room',
      completedAt: now,
    },
  ];

  const goals: ReadingGoal[] = [
    {
      id: '99999999-9999-9999-9999-999999999901',
      userId: DEMO_ALICE_ID,
      dailyMinutesTarget: 30,
      weeklyBooksTarget: 1,
      updatedAt: now,
    },
  ];

  const reports: Report[] = [
    {
      id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      reporterId: DEMO_ALICE_ID,
      targetType: 'discussion',
      targetId: discussions[0].id,
      reason: 'Sample moderation item for admin queue verification.',
      status: 'open',
      reviewedBy: null,
      resolutionNote: '',
      createdAt: now,
    },
  ];

  const bookClubs: BookClub[] = [
    {
      id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
      name: 'Stoic Mornings Circle',
      description: 'Chapter-by-chapter discussion of Meditations before morning classes.',
      bookId: books[2].id,
      bookTitle: books[2].title,
      ownerId: DEMO_ALICE_ID,
      ownerName: 'Alice Chen',
      createdAt: now,
    },
  ];

  const communityUpdates: CommunityUpdate[] = [
    {
      id: 'cccccccc-cccc-cccc-cccc-ccccccccccc1',
      userId: DEMO_ALICE_ID,
      authorName: 'Alice Chen',
      bookId: books[2].id,
      bookTitle: books[2].title,
      kind: 'quote',
      content: 'Focus on what lies within your own intention rather than external noise.',
      reactionCount: 2,
      createdAt: now,
    },
    {
      id: 'cccccccc-cccc-cccc-cccc-ccccccccccc2',
      userId: DEMO_BOB_ID,
      authorName: 'Bob Patel',
      bookId: books[5].id,
      bookTitle: books[5].title,
      kind: 'update',
      content: 'Finished two 25-minute silent reading blocks using SQ3R notes today!',
      reactionCount: 1,
      createdAt: now,
    },
  ];

  const semesterLists: SemesterList[] = [
    {
      id: 'dddddddd-dddd-dddd-dddd-ddddddddddd1',
      userId: DEMO_ALICE_ID,
      title: 'Fall Humanities Seminar',
      term: 'Fall 2026',
      bookIds: [books[0].id, books[1].id, books[2].id],
      createdAt: now,
    },
  ];

  return {
    users,
    categories,
    books,
    userBooks,
    bookmarks: [],
    readingNotes: [],
    reviews,
    rooms,
    roomMembers,
    discussions,
    sessions,
    goals,
    reports,
    bookClubs,
    communityUpdates,
    follows: [{ followerId: DEMO_ALICE_ID, followingId: DEMO_BOB_ID }],
    semesterLists,
  };
}
