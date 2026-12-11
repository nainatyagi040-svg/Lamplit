import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Calendar, Play, Pause, RotateCcw } from 'lucide-react';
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
import { formatDuration } from '@/lib/utils';

export function MyProgressPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();

  const [soloMinutes, setSoloMinutes] = useState(25);
  const [selectedBookId, setSelectedBookId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // Phase 5 Pomodoro Solo Timer
  const [pomodoroSec, setPomodoroSec] = useState(1500);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);

  // Phase 5 Semester List form
  const [listTitle, setListTitle] = useState('');
  const [listTerm, setListTerm] = useState('Spring 2027');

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

  const { data: userBooks = [] } = useQuery({
    queryKey: ['userBooks', profile?.id],
    queryFn: () => dataClient.getUserBooks(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: books = [] } = useQuery({
    queryKey: ['books'],
    queryFn: () => dataClient.listBooks(),
  });

  const { data: semesterLists = [] } = useQuery({
    queryKey: ['semester-lists', profile?.id],
    queryFn: () => dataClient.listSemesterLists(profile!.id),
    enabled: Boolean(profile),
  });

  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = setInterval(() => {
      setPomodoroSec((prev) => {
        if (prev <= 1) {
          setPomodoroRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [pomodoroRunning]);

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
    mutationFn: (minutesOverride?: number) =>
      dataClient.logSession(profile!.id, {
        roomId: null,
        bookId: selectedBookId || null,
        durationMinutes: minutesOverride ?? soloMinutes,
        mode: 'solo',
      }),
    onSuccess: (s) => {
      void queryClient.invalidateQueries({ queryKey: ['sessions', profile?.id] });
      setNotice(`Logged ${s.durationMinutes} minutes of solo reading.`);
    },
  });

  const createListMutation = useMutation({
    mutationFn: () =>
      dataClient.createSemesterList(profile!.id, {
        title: listTitle,
        term: listTerm,
        bookIds: selectedBookId ? [selectedBookId] : [],
      }),
    onSuccess: () => {
      setListTitle('');
      void queryClient.invalidateQueries({ queryKey: ['semester-lists', profile?.id] });
      setNotice('Semester reading list created.');
    },
  });

  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const todayMinutes = sessions
    .filter((s) => s.completedAt.slice(0, 10) === todayStr)
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  const weekAgoMs = now.getTime() - 7 * 86400_000;
  const weeklyMinutes = sessions
    .filter((s) => new Date(s.completedAt).getTime() >= weekAgoMs)
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  // 14-day streak calendar data
  const activeDates = new Set(sessions.map((s) => s.completedAt.slice(0, 10)));
  const last14Days = Array.from({ length: 14 }, (_, idx) => {
    const d = new Date(now.getTime() - (13 - idx) * 86400_000);
    const iso = d.toISOString().slice(0, 10);
    return { iso, label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), active: activeDates.has(iso) };
  });

  const completedBooksCount = userBooks.filter((ub) => ub.status === 'completed').length;
  const milestones = [
    { name: 'First Session', earned: sessions.length >= 1, detail: 'Complete 1 reading session' },
    { name: 'Focused Hour', earned: totalMinutes >= 60, detail: 'Log 60 total minutes' },
    { name: 'Page Finisher', earned: completedBooksCount >= 1, detail: 'Complete 1 book' },
    { name: 'Habit Builder', earned: sessions.length >= 5, detail: 'Complete 5 sessions' },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-5 py-4 shadow-espresso">
        <h2 className="text-2xl font-semibold tracking-tight">My Progress</h2>
        <p className="text-sm text-muted-foreground">
          Track reading sessions, daily habit streaks, Pomodoro focus blocks, and semester lists.
        </p>
      </div>

      {notice && (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
            <CardDescription>Last 7 Days</CardDescription>
            <CardTitle className="text-2xl">{weeklyMinutes} min</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Weekly consistency</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Reading Time</CardDescription>
            <CardTitle className="text-2xl">{totalMinutes} min</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">{sessions.length} sessions completed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed Books</CardDescription>
            <CardTitle className="text-2xl">{completedBooksCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Books finished</p>
          </CardContent>
        </Card>
      </div>

      {/* 14-Day Streak Calendar & Milestone Badges */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>14-Day Reading Activity</span>
            </CardTitle>
            <CardDescription>Days with at least one completed reading session.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2">
              {last14Days.map((day) => (
                <div
                  key={day.iso}
                  title={day.iso}
                  className={`rounded-md border p-2 text-center text-xs ${
                    day.active
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  <div>{day.label}</div>
                  <div className="font-mono text-[10px]">{day.iso.slice(8)}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>Personal Milestones</span>
            </CardTitle>
            <CardDescription>Private habit achievements (no competitive leaderboards).</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {milestones.map((m) => (
              <div key={m.name} className="rounded-md border p-3 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-sm font-medium">{m.name}</p>
                  <Badge variant={m.earned ? 'success' : 'outline'}>
                    {m.earned ? 'Earned' : 'Locked'}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{m.detail}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Goals, Pomodoro Timer & Semester Lists */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Solo Pomodoro Timer</CardTitle>
            <CardDescription>Run a 25-minute focus sprint or 5-minute break.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-3xl font-semibold">{formatDuration(pomodoroSec)}</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setPomodoroRunning((r) => !r)}
                >
                  {pomodoroRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{pomodoroRunning ? 'Pause' : 'Start'}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setPomodoroRunning(false);
                    setPomodoroSec(1500);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>25m</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setPomodoroRunning(false);
                    setPomodoroSec(300);
                  }}
                >
                  5m Break
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t">
              <div className="space-y-1.5">
                <Label htmlFor="solo-minutes">Log Minutes</Label>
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
            <Button type="button" variant="outline" onClick={() => logSoloMutation.mutate(undefined)}>
              Log Solo Session
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Goals & Semester Reading Lists</CardTitle>
            <CardDescription>Organize daily targets and course syllabi.</CardDescription>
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
            <Button type="button" size="sm" onClick={() => goalMutation.mutate()}>
              Save Goals
            </Button>

            <div className="border-t pt-4 space-y-3">
              <p className="text-sm font-medium">Semester Reading Lists ({semesterLists.length})</p>
              {semesterLists.map((list) => (
                <div key={list.id} className="rounded-md border p-2.5 text-sm flex justify-between">
                  <span className="font-medium">{list.title}</span>
                  <span className="text-xs text-muted-foreground">{list.term}</span>
                </div>
              ))}
              <div className="flex gap-2">
                <Input
                  aria-label="Semester list title"
                  placeholder="New list title..."
                  value={listTitle}
                  onChange={(e) => setListTitle(e.target.value)}
                />
                <Input
                  aria-label="Semester term"
                  className="w-32"
                  value={listTerm}
                  onChange={(e) => setListTerm(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!listTitle.trim()}
                  onClick={() => createListMutation.mutate()}
                >
                  Add
                </Button>
              </div>
            </div>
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
