import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Lock, Plus, Users } from 'lucide-react';
import { z } from 'zod';
import { ProgressiveSectionList } from '@/components/effects/ProgressiveSectionList';
import { saveWorkspaceScrollPosition } from '@/components/layout/ScrollWorkspacePage';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';
import {
  ROOM_THEME_LABELS,
  createRoomSchema,
  type RoomTheme,
} from '@/types/domain';

type CreateRoomFormValues = z.infer<typeof createRoomSchema>;

export function ReadingRoomsPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [createOpen, setCreateOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  const { data: rooms = [], isLoading } = useQuery({
    queryKey: ['rooms', profile?.id],
    queryFn: () => dataClient.listRooms(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: books = [] } = useQuery({
    queryKey: ['books'],
    queryFn: () => dataClient.listBooks(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateRoomFormValues>({
    resolver: zodResolver(createRoomSchema),
    defaultValues: {
      name: '',
      description: '',
      visibility: 'public',
      theme: 'cozy_library',
      mode: 'silent',
      maxCapacity: 20,
      bookId: null,
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateRoomFormValues) =>
      dataClient.createRoom(profile!.id, {
        ...values,
        bookId: values.bookId || null,
      }),
    onSuccess: (room) => {
      void queryClient.invalidateQueries({ queryKey: ['rooms', profile?.id] });
      setCreateOpen(false);
      reset();
      navigate(`/rooms/${room.id}`);
    },
  });

  const joinByCodeMutation = useMutation({
    mutationFn: (code: string) =>
      dataClient.joinRoom(profile!.id, {
        roomCode: code,
        privacyMode: profile!.presencePrivacy,
      }),
    onSuccess: ({ room }) => {
      setJoinError(null);
      navigate(`/rooms/${room.id}`);
    },
    onError: (err) => {
      setJoinError(err instanceof Error ? err.message : 'Unable to join room.');
    },
  });

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    joinByCodeMutation.mutate(joinCode.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-5 py-4 shadow-espresso">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Virtual Reading Rooms</h2>
          <p className="text-sm text-muted-foreground">
            Read Silent Together with peers or join a focused discussion room.
          </p>
          <p className="font-cursive font-medium text-lg text-mocha dark:text-[#f3e9dc] mt-0.5">
            Grab your coffee, find your quiet corner.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Room</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a Reading Room</DialogTitle>
              <DialogDescription>
                Configure visibility, theme, capacity, and Silent or Discussion mode.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="room-name">Room Name</Label>
                <Input id="room-name" placeholder="Evening Stoic Reading" {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="room-desc">Description</Label>
                <Textarea
                  id="room-desc"
                  rows={2}
                  placeholder="25-minute silent sprints..."
                  {...register('description')}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="room-visibility">Visibility</Label>
                  <select
                    id="room-visibility"
                    {...register('visibility')}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  >
                    <option value="public">Public (listed)</option>
                    <option value="private">Private (code/invite only)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="room-mode">Mode</Label>
                  <select
                    id="room-mode"
                    {...register('mode')}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  >
                    <option value="silent">Silent Together</option>
                    <option value="discussion">Discussion Mode</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="room-theme">Room Theme</Label>
                  <select
                    id="room-theme"
                    {...register('theme')}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  >
                    {(Object.entries(ROOM_THEME_LABELS) as Array<[RoomTheme, string]>).map(
                      ([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="room-capacity">Max Capacity</Label>
                  <Input
                    id="room-capacity"
                    type="number"
                    min={2}
                    max={100}
                    {...register('maxCapacity', { valueAsNumber: true })}
                  />
                  {errors.maxCapacity && (
                    <p className="text-xs text-destructive">{errors.maxCapacity.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="room-book">Featured Book (optional)</Label>
                <select
                  id="room-book"
                  {...register('bookId')}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="">Any book (readers choose freely)</option>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting || createMutation.isPending}>
                Create & Enter Room
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Join by Code */}
      <Card>
        <CardContent className="pt-5">
          <form onSubmit={handleJoinByCode} className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full space-y-1.5">
              <Label htmlFor="join-code">Join a Private or Public Room by Code</Label>
              <div className="relative">
                <KeyRound
                  className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id="join-code"
                  placeholder="Enter 6-character code (e.g. COZY25)"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="pl-9 uppercase"
                />
              </div>
            </div>
            <Button type="submit" disabled={joinByCodeMutation.isPending}>
              Join by Code
            </Button>
          </form>
          {joinError && (
            <Alert variant="destructive" className="mt-3">
              <AlertDescription>{joinError}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Rooms Directory */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading rooms...</p>
      ) : rooms.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No reading rooms available yet. Create one to start reading together.
          </CardContent>
        </Card>
      ) : (
        <ProgressiveSectionList
          items={rooms}
          initialCount={6}
          stepCount={6}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          renderItem={(room) => (
            <Card key={room.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base leading-snug">{room.name}</CardTitle>
                  {room.isLocked && (
                    <Lock className="h-4 w-4 text-muted-foreground shrink-0" aria-label="Locked room" />
                  )}
                </div>
                <CardDescription>Hosted by {room.hostName ?? 'Host'}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {room.description || 'Focused student reading session.'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="secondary">
                    {room.mode === 'silent' ? 'Silent Mode' : 'Discussion Mode'}
                  </Badge>
                  <Badge variant="outline">{ROOM_THEME_LABELS[room.theme]}</Badge>
                  {room.visibility === 'private' && <Badge variant="outline">Private</Badge>}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {room.activeMemberCount ?? 0}/{room.maxCapacity} readers
                  </span>
                  <span>Code: {room.roomCode}</span>
                </div>
              </CardContent>
              <CardFooter>
                <Button asChild className="w-full" size="sm" onClick={saveWorkspaceScrollPosition}>
                  <Link to={`/rooms/${room.id}`}>Enter Room</Link>
                </Button>
              </CardFooter>
            </Card>
          )}
        />
      )}
    </div>
  );
}
