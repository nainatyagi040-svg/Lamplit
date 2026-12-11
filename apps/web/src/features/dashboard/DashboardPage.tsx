import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronDown, Clock, Library, Users } from 'lucide-react';
import { saveWorkspaceScrollPosition } from '@/components/layout/ScrollWorkspacePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';
import { ROOM_THEME_LABELS } from '@/types/domain';

export function DashboardPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();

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
  const currentlyReading = userBooks.filter((ub) => ub.status === 'currently_reading');
  const bookMap = new Map(books.map((b) => [b.id, b]));

  return (
    <div className="space-y-12">
      {/* 100vh Full-Viewport Hero */}
      <div className="relative min-h-[calc(100vh-5rem)] flex flex-col items-center justify-center text-center px-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] sm:h-[460px] sm:w-[460px] rounded-full lamplit-lamp-glow"
        />

        <div className="relative z-10 space-y-4">
          <h1 className="font-serif font-bold tracking-tight leading-none text-[clamp(64px,11vw,140px)]">
            Lamplit
          </h1>
          <div className="relative inline-block">
            <p className="font-cursive font-normal text-[clamp(34px,4.5vw,60px)] tracking-[0.5px] leading-[1.2] text-mocha dark:text-[#f3e9dc] lamplit-handwrite">
              A cup of coffee, a page at a time.
            </p>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-caramel dark:bg-[#f3e9dc] shadow-[0_0_10px_rgba(160,110,63,0.85)] lamplit-pen-nib"
            />
          </div>
        </div>

        <a
          href="#dashboard-overview"
          className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
        >
          <span>Scroll down</span>
          <ChevronDown className="h-4 w-4 lamplit-scroll-cue" aria-hidden="true" />
        </a>
      </div>

      {/* Dashboard Content Revealed on Scroll */}
      <motion.div
        id="dashboard-overview"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="space-y-6 scroll-mt-24"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-5 py-4 shadow-espresso">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Welcome back, {profile?.displayName}
            </h2>
            <p className="text-sm text-muted-foreground">
              {profile?.institution ? `${profile.institution} · ` : ''}
              Read. Connect. Grow.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <a href="#library">Explore Library</a>
            </Button>
            <Button asChild>
              <a href="#rooms">Join a Reading Room</a>
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Books on Shelf</span>
                <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </CardDescription>
              <CardTitle className="text-2xl">{userBooks.length}</CardTitle>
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
              <CardTitle className="text-2xl">{books.length}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Public-domain & student guides</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">
                <span>Active Reading Rooms</span>
                <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </CardDescription>
              <CardTitle className="text-2xl">{rooms.length}</CardTitle>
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
              <CardTitle className="text-2xl">{totalMinutes}m</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{sessions.length} completed sessions</p>
            </CardContent>
          </Card>
        </div>

        {/* Currently Reading & Active Rooms */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Currently Reading</CardTitle>
              <CardDescription>Pick up right where you left off.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {currentlyReading.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No books marked as Currently Reading yet. Visit{' '}
                  <a href="#library" className="text-primary underline-offset-4 hover:underline">
                    Explore Library
                  </a>{' '}
                  to start one.
                </p>
              ) : (
                currentlyReading.map((ub) => {
                  const book = bookMap.get(ub.bookId);
                  if (!book) return null;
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
                      <Button asChild size="sm" variant="outline" onClick={saveWorkspaceScrollPosition}>
                        <Link to={`/library/${book.id}/read`}>Continue</Link>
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
                      <div className="flex items-center gap-2">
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
