import { lazy, Suspense, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LIBRARY_DESTINATION } from '@/components/layout/ScrollSectionContext';
import {
  ArrowLeft,
  BookOpen,
  Bookmark as BookmarkIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ScrollText,
  Trash2,
} from 'lucide-react';
import { z } from 'zod';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { getBookAccess } from '@/lib/bookAccess';
import { getDataClient } from '@/lib/data';
import {
  noteSchema,
  type ReaderPreferences,
  type ReaderTheme,
} from '@/types/domain';

const LazyBookFlipReader = lazy(() =>
  import('./BookFlipReader').then((m) => ({ default: m.BookFlipReader }))
);

type NoteFormValues = z.infer<typeof noteSchema>;

export function ReaderPage() {
  const { bookId = '' } = useParams();
  const { profile, refreshProfile } = useAuth();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [chapterIndex, setChapterIndex] = useState(0);
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [viewMode, setViewMode] = useState<'flip' | 'scroll'>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'scroll';
    }
    return 'flip';
  });
  const [prefs, setPrefs] = useState<ReaderPreferences>(
    profile?.readerPrefs ?? { fontSize: 18, lineHeight: 1.7, theme: 'light' }
  );

  const { data: book, isLoading } = useQuery({
    queryKey: ['book', bookId],
    queryFn: () => dataClient.getBook(bookId),
    enabled: Boolean(bookId),
  });

  const { data: userBooks = [] } = useQuery({
    queryKey: ['userBooks', profile?.id],
    queryFn: () => dataClient.getUserBooks(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: bookmarks = [] } = useQuery({
    queryKey: ['bookmarks', profile?.id, bookId],
    queryFn: () => dataClient.listBookmarks(profile!.id, bookId),
    enabled: Boolean(profile && bookId),
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['notes', profile?.id, bookId],
    queryFn: () => dataClient.listNotes(profile!.id, bookId),
    enabled: Boolean(profile && bookId),
  });

  const currentShelf = userBooks.find((ub) => ub.bookId === bookId);

  useEffect(() => {
    setChapterIndex(currentShelf?.currentChapter ?? 0);
  }, [bookId, currentShelf?.bookId]); // eslint-disable-line react-hooks/exhaustive-deps

  const progressMutation = useMutation({
    scope: { id: `reading-progress:${profile?.id}:${bookId}` },
    mutationFn: (input: {
      chapter: number;
      totalChapters: number;
      progressOverride?: number;
      completed?: boolean;
    }) => {
      const percent = input.completed
        ? 100
        : input.progressOverride ??
          Math.round(((input.chapter + 1) / Math.max(1, input.totalChapters)) * 100);
      return dataClient.upsertUserBook(profile!.id, bookId, {
        status: input.completed || percent === 100 ? 'completed' : 'currently_reading',
        currentChapter: input.chapter,
        progressPercent: percent,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['userBooks', profile?.id] });
    },
  });

  const savePrefs = async (nextPrefs: ReaderPreferences) => {
    setPrefs(nextPrefs);
    if (profile) {
      await dataClient.updateProfile(profile.id, { readerPrefs: nextPrefs });
      await refreshProfile();
    }
  };

  const addBookmarkMutation = useMutation({
    mutationFn: () => {
      const total = Math.max(1, book?.chapters.length ?? 1);
      const pos = Math.round(((chapterIndex + 1) / total) * 100);
      return dataClient.addBookmark(profile!.id, {
        bookId,
        chapterIndex,
        positionPercent: pos,
        label:
          bookmarkLabel || (book?.chapters[chapterIndex]?.title ?? `Chapter ${chapterIndex + 1}`),
      });
    },
    onSuccess: () => {
      setBookmarkLabel('');
      void queryClient.invalidateQueries({ queryKey: ['bookmarks', profile?.id, bookId] });
    },
  });

  const deleteBookmarkMutation = useMutation({
    mutationFn: (id: string) => dataClient.deleteBookmark(profile!.id, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookmarks', profile?.id, bookId] });
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NoteFormValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: { highlightText: '', noteText: '' },
  });

  const saveNoteMutation = useMutation({
    mutationFn: (vals: NoteFormValues) =>
      dataClient.saveNote(profile!.id, {
        bookId,
        chapterIndex,
        highlightText: vals.highlightText,
        noteText: vals.noteText,
        isPrivate: true,
      }),
    onSuccess: () => {
      reset({ highlightText: '', noteText: '' });
      void queryClient.invalidateQueries({ queryKey: ['notes', profile?.id, bookId] });
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (id: string) => dataClient.deleteNote(profile!.id, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notes', profile?.id, bookId] });
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading reader...</p>;
  if (!book) return <p className="text-sm text-muted-foreground">Book not found.</p>;

  const access = getBookAccess(book);
  if (access?.kind !== 'reader') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{book.title}</CardTitle>
          <CardDescription>{book.author}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to={`/library/${book.id}`}>Book Details</Link>
          </Button>
          {access ? (
            <Button asChild>
              <a href={access.url} target="_blank" rel="noreferrer">{access.label}</a>
            </Button>
          ) : (
            <p className="self-center text-sm text-muted-foreground">No verified reading source is available.</p>
          )}
        </CardContent>
      </Card>
    );
  }

  const chapters = book.chapters.length
    ? book.chapters
    : [{ index: 0, title: 'Full Text', content: book.contentText }];
  const safeIndex = Math.min(Math.max(0, chapterIndex), chapters.length - 1);
  const currentChapter = chapters[safeIndex];

  const handleSelectChapter = (nextIdx: number) => {
    setChapterIndex(nextIdx);
    progressMutation.mutate({ chapter: nextIdx, totalChapters: chapters.length });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate(LIBRARY_DESTINATION)}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Library</span>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={`/library/${book.id}`}>Book Details</Link>
          </Button>
          {access.fullEditionUrl && (
            <Button asChild variant="outline" size="sm">
              <a href={access.fullEditionUrl} target="_blank" rel="noreferrer">Read full edition</a>
            </Button>
          )}
          <div>
            <h1 className="text-lg font-semibold leading-tight">{book.title}</h1>
            <p className="text-xs text-muted-foreground">{book.author}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setViewMode((m) => (m === 'flip' ? 'scroll' : 'flip'))}
          >
            {viewMode === 'flip' ? (
              <>
                <ScrollText className="h-4 w-4" aria-hidden="true" />
                <span>Scroll Mode</span>
              </>
            ) : (
              <>
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Flip Book Mode</span>
              </>
            )}
          </Button>
          <Badge variant="outline">
            Progress:{' '}
            {currentShelf?.progressPercent ??
              Math.round(((safeIndex + 1) / chapters.length) * 100)}
            %
          </Badge>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              progressMutation.mutate({
                chapter: chapters.length - 1,
                totalChapters: chapters.length,
                completed: true,
              })
            }
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Mark Completed</span>
          </Button>
        </div>
      </div>

      {/* Reader Customization Toolbar */}
      <Card>
        <CardContent className="pt-4 flex flex-wrap items-end gap-4">
          <div className="space-y-1 flex-1 min-w-[180px]">
            <Label htmlFor="chapter-select">Chapter</Label>
            <select
              id="chapter-select"
              value={safeIndex}
              onChange={(e) => handleSelectChapter(Number(e.target.value))}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
            >
              {chapters.map((ch, idx) => (
                <option key={ch.index} value={idx}>
                  {ch.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="reader-font-size">Font Size ({prefs.fontSize}px)</Label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  void savePrefs({ ...prefs, fontSize: Math.max(14, prefs.fontSize - 2) })
                }
              >
                A-
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  void savePrefs({ ...prefs, fontSize: Math.min(28, prefs.fontSize + 2) })
                }
              >
                A+
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="reader-line-height">Line Spacing</Label>
            <select
              id="reader-line-height"
              value={prefs.lineHeight}
              onChange={(e) => void savePrefs({ ...prefs, lineHeight: Number(e.target.value) })}
              className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
            >
              <option value={1.5}>Compact (1.5)</option>
              <option value={1.7}>Comfortable (1.7)</option>
              <option value={2.0}>Relaxed (2.0)</option>
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="reader-theme-select">Reader Theme</Label>
            <select
              id="reader-theme-select"
              value={prefs.theme}
              onChange={(e) => void savePrefs({ ...prefs, theme: e.target.value as ReaderTheme })}
              className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
            >
              <option value="light">Ivory Light</option>
              <option value="sepia">Warm Sepia</option>
              <option value="night">Soft Forest Night</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Reading Surface: Flip Spread OR Plain Scroll Fallback */}
        <div className="lg:col-span-2">
          {viewMode === 'flip' ? (
            <Suspense
              fallback={
                <div className="rounded-xl border bg-card p-8 text-sm text-muted-foreground">
                  Preparing book spread...
                </div>
              }
            >
              <LazyBookFlipReader
                chapters={chapters}
                prefs={prefs}
                currentChapterIndex={safeIndex}
                onPageChange={(nextChapIdx, pct) => {
                  setChapterIndex(nextChapIdx);
                  progressMutation.mutate({
                    chapter: nextChapIdx,
                    totalChapters: chapters.length,
                    progressOverride: pct,
                  });
                }}
              />
            </Suspense>
          ) : (
            <div
              data-reader-theme={prefs.theme}
              className="rounded-xl border bg-reader-bg text-reader-fg p-6 md:p-10 space-y-6"
            >
              <h2 className="font-serif text-xl font-semibold">{currentChapter.title}</h2>

              <div
                className="font-serif whitespace-pre-line"
                style={{ fontSize: `${prefs.fontSize}px`, lineHeight: prefs.lineHeight }}
              >
                {currentChapter.content}
              </div>

              <div className="flex items-center justify-between border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={safeIndex === 0}
                  onClick={() => handleSelectChapter(safeIndex - 1)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <span className="text-xs text-reader-muted">
                  Chapter {safeIndex + 1} of {chapters.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={safeIndex >= chapters.length - 1}
                  onClick={() => handleSelectChapter(safeIndex + 1)}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Bookmarks & Notes Sidebar */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Study Tools</CardTitle>
            <CardDescription>Private bookmarks, highlights, and notes.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="notes">
              <TabsList className="w-full grid grid-cols-2">
                <TabsTrigger value="notes">Notes ({notes.length})</TabsTrigger>
                <TabsTrigger value="bookmarks">Bookmarks ({bookmarks.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="notes" className="space-y-4">
                <form
                  onSubmit={handleSubmit((vals) => saveNoteMutation.mutate(vals))}
                  className="space-y-3"
                >
                  <div className="space-y-1">
                    <Label htmlFor="highlightText">Highlight Quote (optional)</Label>
                    <Input
                      id="highlightText"
                      placeholder="Paste a passage..."
                      {...register('highlightText')}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="noteText">Private Note</Label>
                    <Textarea
                      id="noteText"
                      rows={3}
                      placeholder="Write your takeaway..."
                      {...register('noteText')}
                    />
                    {errors.noteText && (
                      <p className="text-xs text-destructive">{errors.noteText.message}</p>
                    )}
                  </div>
                  <Button type="submit" size="sm" className="w-full">
                    Save Private Note
                  </Button>
                </form>

                <div className="space-y-2 pt-2 border-t">
                  {notes.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No notes for this book yet.</p>
                  ) : (
                    notes.map((n) => (
                      <div key={n.id} className="rounded-md border p-2.5 text-sm space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            Chapter {n.chapterIndex + 1} · Private
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            aria-label="Delete note"
                            onClick={() => deleteNoteMutation.mutate(n.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        {n.highlightText && (
                          <blockquote className="border-l-2 pl-2 text-xs italic text-muted-foreground">
                            "{n.highlightText}"
                          </blockquote>
                        )}
                        <p>{n.noteText}</p>
                      </div>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="bookmarks" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="bookmarkLabel">Bookmark Label</Label>
                  <div className="flex gap-2">
                    <Input
                      id="bookmarkLabel"
                      placeholder={`Chapter ${safeIndex + 1} spot`}
                      value={bookmarkLabel}
                      onChange={(e) => setBookmarkLabel(e.target.value)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => addBookmarkMutation.mutate()}
                    >
                      <BookmarkIcon className="h-4 w-4" aria-hidden="true" />
                      <span>Add</span>
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t">
                  {bookmarks.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No bookmarks saved yet.</p>
                  ) : (
                    bookmarks.map((bm) => (
                      <div
                        key={bm.id}
                        className="flex items-center justify-between rounded-md border p-2 text-sm"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectChapter(bm.chapterIndex)}
                          className="text-left hover:underline"
                        >
                          <p className="font-medium">{bm.label}</p>
                          <p className="text-xs text-muted-foreground">
                            Chapter {bm.chapterIndex + 1} · {bm.positionPercent}%
                          </p>
                        </button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label="Delete bookmark"
                          onClick={() => deleteBookmarkMutation.mutate(bm.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
