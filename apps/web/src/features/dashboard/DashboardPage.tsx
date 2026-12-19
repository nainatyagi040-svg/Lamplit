import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronDown, Clock, Library, Users } from 'lucide-react';
import {
  DASHBOARD_OVERVIEW_DESTINATION,
  DASHBOARD_OVERVIEW_ID,
  LIBRARY_DESTINATION,
  workspaceDestination,
} from '@/components/layout/ScrollSectionContext';
import { saveWorkspaceScrollPosition } from '@/components/layout/ScrollWorkspacePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { getBookAccess } from '@/lib/bookAccess';
import { getDataClient } from '@/lib/data';
import { ROOM_THEME_LABELS } from '@/types/domain';

export function DashboardPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const reduceMotion = useReducedMotion();

  const { data: userBooks = [] } = useQuery({
    queryKey: ['userBooks', profile?.id],
    queryFn: () => dataClient.getUserBooks(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: books = [] } = useQuery({
    queryKey: ['books'],
    queryFn: () => dataClient.listBooks(),
  });

  const { data: rooms = [] } = useQuery({
    queryKey: ['rooms', profile?.id],
    queryFn: () => dataClient.listRooms(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions', profile?.id],
    queryFn: () => dataClient.listSessions(profile!.id),
    enabled: Boolean(profile),
  });

  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const availableBooks = new Map(books.flatMap((book) => {
    const access = getBookAccess(book);
    return access ? [[book.id, { book, access }] as const] : [];
  }));
  const shelf = userBooks.filter((entry) => availableBooks.has(entry.bookId));
  const currentlyReading = shelf.filter((entry) => entry.status === 'currently_reading');

  return (
    <div className="space-y-12">
      <div className="relative flex min-h-[max(21rem,calc(100svh-7rem))] flex-col items-center justify-center px-3 pb-14 text-center md:min-h-[max(21rem,calc(100svh-8rem))]">
        <div
          aria-hidden="true"
          className="lamplit-lamp-glow pointer-events-none absolute left-1/2 top-1/2 aspect-square w-full max-w-[460px] rounded-full"
        />

        <div className="relative z-10 flex flex-col items-center text-center">
          <h1 className="font-serif text-[clamp(3.25rem,7vw,5rem)] font-bold leading-none tracking-tighter">
            Lamplit
          </h1>
          <div className="relative inline-block mt-[6px]">
            <p className="hero-tagline lamplit-handwrite max-w-[17ch] text-balance text-[clamp(2rem,5vw,3.75rem)] text-mocha dark:text-foreground sm:max-w-none">
              A cup of coffee, a page at a time.
            </p>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-caramel dark:bg-[#f3e9dc] shadow-[0_0_10px_rgba(160,110,63,0.85)] lamplit-pen-nib"
            />
          </div>
        </div>

        <Link
          to={DASHBOARD_OVERVIEW_DESTINATION}
          className="absolute bottom-5 left-1/2 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-[color:var(--surface-border)] bg-[var(--surface-glass)] px-4 text-sm font-semibold text-foreground shadow-espresso transition-colors hover:bg-accent"
        >
          <span>Scroll down</span>
          <ChevronDown className="h-4 w-4 lamplit-scroll-cue" aria-hidden="true" />
        </Link>
      </div>

      {/* Dashboard Content Revealed on Scroll */}
      <motion.div
        id={DASHBOARD_OVERVIEW_ID}
        initial={reduceMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: reduceMotion ? 0 : 0.35, ease: 'easeOut' }}
        className="space-y-6 scroll-mt-24 focus-within:!translate-y-0 focus-within:!opacity-100"
      >
        <div className="lamplit-section-heading flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Welcome back, {profile?.displayName}
            </h2>
            {profile?.institution && <p className="text-sm text-muted-foreground">{profile.institution}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to={LIBRARY_DESTINATION}>Explore Library</Link>
            </Button>
            <Button asChild>
              <Link to={workspaceDestination('rooms')}>Join a Reading Room</Link>
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 [&_svg]:h-8 [&_svg]:w-8 [&_svg]:shrink-0 [&_svg]:rounded-md [&_svg]:bg-primary/10 [&_svg]:p-2 [&_svg]:text-primary">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Books on Shelf</span>
                <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{shelf.length}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                {currentlyReading.length} currently reading
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Library Catalogue</span>
                <Library className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{availableBooks.size}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Available editions</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Active Reading Rooms</span>
                <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{rooms.length}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Silent Together & discussion rooms</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Minutes Logged</span>
                <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{totalMinutes}m</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{sessions.length} completed sessions</p>
            </CardContent>
          </Card>
        </div>

        {/* Currently Reading & Active Rooms */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Currently Reading</CardTitle>
              <CardDescription>Pick up right where you left off.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {currentlyReading.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No books marked as Currently Reading yet. Visit{' '}
                  <Link to={LIBRARY_DESTINATION} className="text-primary underline-offset-4 hover:underline">
                    Explore Library
                  </Link>{' '}
                  to start one.
                </p>
              ) : (
                currentlyReading.map((ub) => {
                  const edition = availableBooks.get(ub.bookId);
                  if (!edition) return null;
                  const { book, access } = edition;
                  return (
                    <div
                      key={ub.id}
                      className="flex items-center justify-between rounded-md border border-[color:var(--border-current)] p-3 gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{book.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {book.author} · {ub.progressPercent}% complete
                        </p>
                      </div>
                      <Button asChild size="sm" variant="outline">
                        {access.kind === 'reader' ? (
                          <Link to={`/library/${book.id}/read`} onClick={saveWorkspaceScrollPosition}>Continue</Link>
                        ) : (
                          <a href={access.url} target="_blank" rel="noreferrer">{access.label}</a>
                        )}
                      </Button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active Reading Rooms</CardTitle>
              <CardDescription>Join peers to read silently together.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {rooms.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active rooms right now.</p>
              ) : (
                rooms.slice(0, 4).map((room) => (
                  <div
                    key={room.id}
                    className="flex items-center justify-between rounded-md border border-[color:var(--border-current)] p-3 gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="font-medium truncate">{room.name}</p>
                        <Badge variant="secondary" className="text-xs">
                          {room.mode === 'silent' ? 'Silent' : 'Discussion'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {ROOM_THEME_LABELS[room.theme]} · {room.activeMemberCount ?? 0}/
                        {room.maxCapacity} readers
                      </p>
                    </div>
                    <Button asChild size="sm" onClick={saveWorkspaceScrollPosition}>
                      <Link to={`/rooms/${room.id}`}>Open</Link>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </div>
  );
}
