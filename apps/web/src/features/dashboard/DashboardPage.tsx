import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { BookOpen, Clock, Library, Users } from 'lucide-react';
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 data-submerge-split="" className="text-2xl font-semibold tracking-tight">
            Welcome back, {profile?.displayName}
          </h1>
          <p data-submerge="" className="text-sm text-muted-foreground">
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
                No books marked as Currently Reading yet. Visit the{' '}
                <Link to="/library" className="text-primary underline-offset-4 hover:underline">
                  Explore Library
                </Link>{' '}
                to start one.
              </p>
            ) : (
              currentlyReading.map((ub) => {
                const book = bookMap.get(ub.bookId);
                if (!book) return null;
                return (
                  <div
                    key={ub.id}
                    className="flex items-center justify-between rounded-md border p-3 gap-3"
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
                  className="flex items-center justify-between rounded-md border p-3 gap-3"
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
    </div>
  );
}
