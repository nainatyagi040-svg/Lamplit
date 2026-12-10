import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';

export function MyProgressPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();

  const [soloMinutes, setSoloMinutes] = useState(25);
  const [selectedBookId, setSelectedBookId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions', profile?.id],
    queryFn: () => dataClient.listSessions(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: goal } = useQuery({
    queryKey: ['goal', profile?.id],
    queryFn: () => dataClient.getGoal(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: books = [] } = useQuery({
    queryKey: ['books'],
    queryFn: () => dataClient.listBooks(),
  });

  const [dailyTarget, setDailyTarget] = useState<number | null>(null);
  const [weeklyBooks, setWeeklyBooks] = useState<number | null>(null);

  const goalMutation = useMutation({
    mutationFn: () =>
      dataClient.upsertGoal(profile!.id, {
        dailyMinutesTarget: dailyTarget ?? goal?.dailyMinutesTarget ?? 30,
        weeklyBooksTarget: weeklyBooks ?? goal?.weeklyBooksTarget ?? 1,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['goal', profile?.id] });
      setNotice('Reading goals updated.');
    },
  });

  const logSoloMutation = useMutation({
    mutationFn: () =>
      dataClient.logSession(profile!.id, {
        roomId: null,
        bookId: selectedBookId || null,
        durationMinutes: soloMinutes,
        mode: 'solo',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sessions', profile?.id] });
      setNotice('Solo reading session logged.');
    },
  });

  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayMinutes = sessions
    .filter((s) => s.completedAt.slice(0, 10) === todayStr)
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Progress</h1>
        <p className="text-sm text-muted-foreground">
          Track completed reading sessions and daily habit goals.
        </p>
      </div>

      {notice && (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Today</CardDescription>
            <CardTitle className="text-2xl">
              {todayMinutes} / {goal?.dailyMinutesTarget ?? 30} min
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Daily reading target</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Reading Time</CardDescription>
            <CardTitle className="text-2xl">{totalMinutes} min</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Across all solo & room sessions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sessions Completed</CardDescription>
            <CardTitle className="text-2xl">{sessions.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Consistent reading blocks</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Reading Goals</CardTitle>
            <CardDescription>Set realistic daily and weekly targets.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="daily-target">Daily Minutes Target</Label>
                <Input
                  id="daily-target"
                  type="number"
                  min={5}
                  max={600}
                  value={dailyTarget ?? goal?.dailyMinutesTarget ?? 30}
                  onChange={(e) => setDailyTarget(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="weekly-books">Weekly Books Target</Label>
                <Input
                  id="weekly-books"
                  type="number"
                  min={1}
                  max={50}
                  value={weeklyBooks ?? goal?.weeklyBooksTarget ?? 1}
                  onChange={(e) => setWeeklyBooks(Number(e.target.value))}
                />
              </div>
            </div>
            <Button type="button" onClick={() => goalMutation.mutate()}>
              Save Goals
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Log Solo Reading Session</CardTitle>
            <CardDescription>Record offline or solo digital reader blocks.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="solo-minutes">Minutes</Label>
                <Input
                  id="solo-minutes"
                  type="number"
                  min={1}
                  max={360}
                  value={soloMinutes}
                  onChange={(e) => setSoloMinutes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="solo-book">Book (optional)</Label>
                <select
                  id="solo-book"
                  value={selectedBookId}
                  onChange={(e) => setSelectedBookId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="">General reading</option>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Button type="button" variant="outline" onClick={() => logSoloMutation.mutate()}>
              Log Session
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Session History Table */}
      <Card>
        <CardHeader>
          <CardTitle>Session History</CardTitle>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No completed sessions logged yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Room / Context</TableHead>
                  <TableHead>Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{new Date(s.completedAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {s.mode === 'silent_room'
                          ? 'Silent Room'
                          : s.mode === 'discussion_room'
                            ? 'Discussion Room'
                            : 'Solo'}
                      </Badge>
                    </TableCell>
                    <TableCell>{s.roomName || s.bookTitle || 'Independent Reading'}</TableCell>
                    <TableCell>{s.durationMinutes} min</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
