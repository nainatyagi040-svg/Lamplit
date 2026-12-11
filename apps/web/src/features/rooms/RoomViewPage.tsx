import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Flag,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Send,
  Shield,
  Unlock,
  UserMinus,
  Users,
  VolumeX,
} from 'lucide-react';
import { dispatchRoomAudioMode } from '@/components/audio/BackgroundAudioPlayer';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { computeRemainingTimerSeconds } from '@/lib/data/client';
import { formatDuration } from '@/lib/utils';
import {
  ROOM_THEME_LABELS,
  type DiscussionMessage,
  type PresencePrivacy,
  type ReadingRoom,
  type ReportTargetType,
  type RoomMember,
  type RoomMode,
  type RoomPresencePeer,
  type RoomTheme,
} from '@/types/domain';

export function RoomViewPage() {
  const { roomId = '' } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();

  const [room, setRoom] = useState<ReadingRoom | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [peers, setPeers] = useState<RoomPresencePeer[]>([]);
  const [messages, setMessages] = useState<DiscussionMessage[]>([]);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [privacyMode, setPrivacyMode] = useState<PresencePrivacy>(
    profile?.presencePrivacy ?? 'show_name'
  );
  const [messageInput, setMessageInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(1500);

  // Report dialog state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    type: ReportTargetType;
    id: string;
    label: string;
  }>({ type: 'room', id: roomId, label: 'this reading room' });
  const [reportReason, setReportReason] = useState('');

  const { data: books = [] } = useQuery({
    queryKey: ['books'],
    queryFn: () => dataClient.listBooks(),
  });

  // Join room on mount & load initial room state
  useEffect(() => {
    if (!profile || !roomId) return;
    let active = true;

    const init = async () => {
      try {
        const joined = await dataClient.joinRoom(profile.id, {
          roomId,
          privacyMode: profile.presencePrivacy,
        });
        if (!active) return;
        setRoom(joined.room);
        setPrivacyMode(joined.member.privacyMode);
        setRemainingSec(computeRemainingTimerSeconds(joined.room));

        const [initialMembers, initialMessages] = await Promise.all([
          dataClient.listRoomMembers(roomId),
          dataClient.listRoomMessages(roomId),
        ]);
        if (!active) return;
        setMembers(initialMembers);
        setMessages(initialMessages);
      } catch (err) {
        if (active) {
          setJoinError(err instanceof Error ? err.message : 'Unable to enter room.');
        }
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, [dataClient, profile, roomId]);

  // Subscribe to realtime presence, room/timer updates, and discussion messages
  useEffect(() => {
    if (!profile || !room) return;
    const unsubscribe = dataClient.subscribeRoom(
      room.id,
      {
        userId: profile.id,
        displayName: profile.displayName,
        privacyMode,
        isHost: room.hostId === profile.id,
      },
      {
        onRoomChange: (updatedRoom) => {
          setRoom(updatedRoom);
          setRemainingSec(computeRemainingTimerSeconds(updatedRoom));
        },
        onPresenceChange: (nextPeers) => {
          setPeers(nextPeers);
        },
        onMembersChange: (nextMembers) => {
          setMembers(nextMembers);
        },
        onMessageReceived: (msg) => {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        },
      }
    );

    return () => {
      unsubscribe();
    };
  }, [dataClient, privacyMode, profile, room?.id, room?.hostId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pause background ambient music while inside a Silent Reading room, resume on leave/discussion
  useEffect(() => {
    if (!room) return;
    dispatchRoomAudioMode(room.mode);
    return () => {
      dispatchRoomAudioMode(null);
    };
  }, [room?.mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Shared timer 1-second local tick synchronized against timerStartedAt
  useEffect(() => {
    if (!room) return;
    setRemainingSec(computeRemainingTimerSeconds(room));
    if (room.timerStatus !== 'running') return;

    const interval = setInterval(() => {
      setRemainingSec(computeRemainingTimerSeconds(room));
    }, 1000);

    return () => clearInterval(interval);
  }, [room]);

  const isHost = Boolean(profile && room && room.hostId === profile.id);

  const visiblePeers = useMemo(
    () => peers.filter((p) => p.privacyMode !== 'hidden'),
    [peers]
  );
  const hiddenCount = useMemo(
    () => peers.filter((p) => p.privacyMode === 'hidden').length,
    [peers]
  );

  const handleCopyInvite = async () => {
    if (!room) return;
    const url = `${window.location.origin}/rooms/join/${room.roomCode}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleLeaveRoom = async () => {
    if (!profile || !room) return;
    await dataClient.leaveRoom(profile.id, room.id);
    void queryClient.invalidateQueries({ queryKey: ['rooms', profile.id] });
    navigate('/#rooms');
  };

  const handlePrivacyChange = async (nextPrivacy: PresencePrivacy) => {
    setPrivacyMode(nextPrivacy);
    if (profile && room) {
      await dataClient.updateMemberPrivacy(profile.id, room.id, nextPrivacy);
    }
  };

  const handleTimerAction = async (
    action: 'start' | 'pause' | 'reset' | 'set_duration',
    durationSec?: number
  ) => {
    if (!profile || !room) return;
    const updated = await dataClient.controlTimer(profile.id, room.id, action, durationSec);
    setRoom(updated);
    setRemainingSec(computeRemainingTimerSeconds(updated));
  };

  const handleRoomSetting = async (patch: {
    theme?: RoomTheme;
    mode?: RoomMode;
    isLocked?: boolean;
  }) => {
    if (!profile || !room) return;
    const updated = await dataClient.updateRoomSettings(profile.id, room.id, patch);
    setRoom(updated);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !room || !messageInput.trim()) return;
    const msg = await dataClient.sendRoomMessage(profile.id, room.id, messageInput);
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    setMessageInput('');
  };

  const logSessionMutation = useMutation({
    mutationFn: () => {
      const elapsedMinutes = Math.max(
        1,
        Math.round((room!.timerDurationSec - remainingSec) / 60) || Math.round(room!.timerDurationSec / 60)
      );
      return dataClient.logSession(profile!.id, {
        roomId: room!.id,
        bookId: room!.bookId,
        durationMinutes: elapsedMinutes,
        mode: room!.mode === 'silent' ? 'silent_room' : 'discussion_room',
      });
    },
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: ['sessions', profile?.id] });
      setSessionNotice(`Logged ${session.durationMinutes} minutes to My Progress.`);
    },
  });

  const submitReportMutation = useMutation({
    mutationFn: () =>
      dataClient.createReport(profile!.id, {
        targetType: reportTarget.type,
        targetId: reportTarget.id,
        reason: reportReason,
      }),
    onSuccess: () => {
      setReportOpen(false);
      setReportReason('');
      setSessionNotice('Report submitted for moderator review.');
    },
  });

  if (joinError) {
    return (
      <Card className="max-w-lg mx-auto mt-8">
        <CardHeader>
          <CardTitle>Cannot Enter Reading Room</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertDescription>{joinError}</AlertDescription>
          </Alert>
          <Button asChild variant="outline">
            <Link to="/rooms">Back to Reading Rooms</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!room) {
    return <p className="text-sm text-muted-foreground">Entering reading room...</p>;
  }

  const featuredBook = room.bookId ? books.find((b) => b.id === room.bookId) : null;

  return (
    <div
      data-room-theme={room.theme}
      className="rounded-lg border border-room-border bg-room-bg text-room-fg p-4 md:p-6 space-y-6"
    >
      {/* Top Room Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-room-border pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/#rooms">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>All Rooms</span>
              </Link>
            </Button>
            <Badge variant="secondary">{ROOM_THEME_LABELS[room.theme]}</Badge>
            <Badge variant="outline">
              {room.mode === 'silent' ? 'Silent Mode' : 'Discussion Mode'}
            </Badge>
            {room.isLocked && <Badge variant="destructive">Locked</Badge>}
          </div>
          <h1 className="text-2xl font-semibold">{room.name}</h1>
          <p className="text-sm text-room-muted">
            {room.description || 'Read independently together with calm accountability.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleCopyInvite}>
            {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copiedLink ? 'Invite Copied' : `Code: ${room.roomCode}`}</span>
          </Button>

          <Dialog open={reportOpen} onOpenChange={setReportOpen}>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setReportTarget({ type: 'room', id: room.id, label: room.name })
                }
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
                <span>Report</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Report {reportTarget.label}</DialogTitle>
                <DialogDescription>
                  Reports are reviewed by Lamplit moderators.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <Label htmlFor="report-reason">Reason</Label>
                <Textarea
                  id="report-reason"
                  rows={3}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Describe the issue (minimum 5 characters)..."
                />
                <Button
                  type="button"
                  disabled={reportReason.trim().length < 5 || submitReportMutation.isPending}
                  onClick={() => submitReportMutation.mutate()}
                >
                  Submit Report
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Button type="button" variant="outline" size="sm" onClick={handleLeaveRoom}>
            Leave Room
          </Button>
        </div>
      </div>

      {sessionNotice && (
        <Alert>
          <AlertDescription>{sessionNotice}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left/Main Column: Shared Timer + Mode Surface */}
        <div className="lg:col-span-2 space-y-6">
          {/* Shared Synchronized Timer */}
          <Card className="bg-room-surface border-room-border text-room-fg">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Shared Reading Timer</CardTitle>
                  <CardDescription className="text-room-muted">
                    Synchronized across all participants in this room.
                  </CardDescription>
                </div>
                <Badge variant="outline" className="uppercase">
                  {room.timerStatus}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <p
                  aria-label="Shared timer countdown"
                  className="font-mono text-4xl font-semibold tracking-tight"
                >
                  {formatDuration(remainingSec)}
                </p>

                <div className="flex flex-wrap gap-2">
                  {isHost && (
                    <>
                      {room.timerStatus === 'running' ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void handleTimerAction('pause')}
                        >
                          <Pause className="h-4 w-4" aria-hidden="true" />
                          <span>Pause</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void handleTimerAction('start')}
                        >
                          <Play className="h-4 w-4" aria-hidden="true" />
                          <span>Start Timer</span>
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleTimerAction('reset')}
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Reset</span>
                      </Button>
                      <select
                        aria-label="Timer duration"
                        value={room.timerDurationSec}
                        onChange={(e) =>
                          void handleTimerAction('set_duration', Number(e.target.value))
                        }
                        className="h-8 rounded-md border border-room-border bg-background px-2 text-xs text-foreground"
                      >
                        <option value={900}>15 min</option>
                        <option value={1500}>25 min</option>
                        <option value={2700}>45 min</option>
                        <option value={3000}>50 min</option>
                        <option value={3600}>60 min</option>
                      </select>
                    </>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => logSessionMutation.mutate()}
                    disabled={logSessionMutation.isPending}
                  >
                    Log Session
                  </Button>
                </div>
              </div>

              {featuredBook && (
                <div className="flex items-center justify-between rounded-md border border-room-border p-3 text-sm">
                  <div>
                    <p className="font-medium">Room Book: {featuredBook.title}</p>
                    <p className="text-xs text-room-muted">by {featuredBook.author}</p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/library/${featuredBook.id}/read`}>Open in Reader</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Silent Together vs Discussion Mode */}
          <Card className="bg-room-surface border-room-border text-room-fg">
            <CardHeader>
              <CardTitle>
                {room.mode === 'silent' ? 'Silent Together' : 'Room Discussion'}
              </CardTitle>
              <CardDescription className="text-room-muted">
                {room.mode === 'silent'
                  ? 'Chat is disabled so everyone can read independently without interruption.'
                  : 'Share chapter thoughts and questions with active room participants.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {room.mode === 'silent' ? (
                <div className="rounded-md border border-room-border p-6 text-center space-y-2">
                  <VolumeX className="h-6 w-6 mx-auto text-room-muted" aria-hidden="true" />
                  <p className="text-sm font-medium">Silent Reading Mode Active</p>
                  <p className="text-xs text-room-muted">
                    Focus on your book while seeing peers reading beside you.
                  </p>
                </div>
              ) : (
                <>
                  <div className="max-h-64 overflow-y-auto space-y-2 rounded-md border border-room-border p-3">
                    {messages.length === 0 ? (
                      <p className="text-xs text-room-muted">
                        No messages yet. Start the discussion!
                      </p>
                    ) : (
                      messages.map((msg) => (
                        <div
                          key={msg.id}
                          className="flex items-start justify-between gap-2 text-sm border-b border-room-border/50 pb-2 last:border-b-0 last:pb-0"
                        >
                          <div>
                            <span className="font-medium">{msg.authorName}: </span>
                            <span>{msg.content}</span>
                          </div>
                          <button
                            type="button"
                            className="text-xs text-room-muted hover:underline shrink-0"
                            onClick={() => {
                              setReportTarget({
                                type: 'discussion',
                                id: msg.id,
                                label: `message from ${msg.authorName}`,
                              });
                              setReportOpen(true);
                            }}
                          >
                            Report
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleSendMessage} className="flex gap-2">
                    <Input
                      aria-label="Room discussion message"
                      placeholder="Write a message to the room..."
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      className="bg-background text-foreground"
                    />
                    <Button type="submit" size="sm">
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>Send</span>
                    </Button>
                  </form>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Live Presence & Host Controls */}
        <div className="space-y-6">
          <Card className="bg-room-surface border-room-border text-room-fg">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span className="inline-flex items-center gap-2">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>Active Readers ({peers.length || members.length})</span>
                </span>
                <span className="text-xs font-normal text-room-muted">
                  Cap {room.maxCapacity}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="room-privacy-select">Your Presence Privacy</Label>
                <select
                  id="room-privacy-select"
                  value={privacyMode}
                  onChange={(e) => void handlePrivacyChange(e.target.value as PresencePrivacy)}
                  className="flex h-9 w-full rounded-md border border-room-border bg-background px-3 py-1 text-sm text-foreground"
                >
                  <option value="show_name">Show my name</option>
                  <option value="anonymous">Anonymous Reader</option>
                  <option value="hidden">Hidden (count only)</option>
                </select>
              </div>

              <ul aria-label="Active participants" className="space-y-2">
                {visiblePeers.map((peer) => (
                  <li
                    key={peer.userId}
                    className="flex items-center justify-between rounded-md border border-room-border px-3 py-2 text-sm"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full bg-sage-accent shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-medium truncate">
                          {peer.displayName}
                          {peer.userId === profile?.id ? ' (You)' : ''}
                        </p>
                        {peer.isHost && (
                          <span className="text-[11px] text-room-muted">Host</span>
                        )}
                      </div>
                    </div>
                    {isHost && peer.userId !== profile?.id && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Transfer host"
                          aria-label={`Transfer host to ${peer.displayName}`}
                          onClick={async () => {
                            const updated = await dataClient.transferHost(
                              profile!.id,
                              room.id,
                              peer.userId
                            );
                            setRoom(updated);
                          }}
                        >
                          <Shield className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          title="Remove participant"
                          aria-label={`Remove ${peer.displayName}`}
                          onClick={() => dataClient.kickMember(profile!.id, room.id, peer.userId)}
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
                {hiddenCount > 0 && (
                  <li className="text-xs text-room-muted px-1">
                    + {hiddenCount} hidden {hiddenCount === 1 ? 'reader' : 'readers'} studying privately
                  </li>
                )}
              </ul>
            </CardContent>
          </Card>

          {isHost && (
            <Card className="bg-room-surface border-room-border text-room-fg">
              <CardHeader>
                <CardTitle className="text-base">Host Controls</CardTitle>
                <CardDescription className="text-room-muted">
                  Manage room access, theme, and reading mode.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="host-theme-select">Room Theme</Label>
                  <select
                    id="host-theme-select"
                    value={room.theme}
                    onChange={(e) =>
                      void handleRoomSetting({ theme: e.target.value as RoomTheme })
                    }
                    className="flex h-9 w-full rounded-md border border-room-border bg-background px-3 py-1 text-sm text-foreground"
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

                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() =>
                      void handleRoomSetting({
                        mode: room.mode === 'silent' ? 'discussion' : 'silent',
                      })
                    }
                  >
                    Switch to {room.mode === 'silent' ? 'Discussion' : 'Silent'}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleRoomSetting({ isLocked: !room.isLocked })}
                  >
                    {room.isLocked ? (
                      <>
                        <Unlock className="h-4 w-4" aria-hidden="true" />
                        <span>Unlock</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        <span>Lock</span>
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
