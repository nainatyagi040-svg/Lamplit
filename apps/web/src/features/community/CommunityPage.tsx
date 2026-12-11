import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, MessageSquare, Plus, Quote, UserCheck, UserPlus } from 'lucide-react';
import { ProgressiveSectionList } from '@/components/effects/ProgressiveSectionList';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';

export function CommunityPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();

  const [updateKind, setUpdateKind] = useState<'update' | 'quote'>('update');
  const [updateBookId, setUpdateBookId] = useState('');
  const [updateContent, setUpdateContent] = useState('');

  const [clubName, setClubName] = useState('');
  const [clubDesc, setClubDesc] = useState('');
  const [clubBookId, setClubBookId] = useState('');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [chapterTag, setChapterTag] = useState('1');
  const [clubMessage, setClubMessage] = useState('');

  const { data: books = [] } = useQuery({
    queryKey: ['books'],
    queryFn: () => dataClient.listBooks(),
  });

  const { data: updates = [] } = useQuery({
    queryKey: ['community-updates'],
    queryFn: () => dataClient.listCommunityUpdates(),
  });

  const { data: clubs = [] } = useQuery({
    queryKey: ['book-clubs'],
    queryFn: () => dataClient.listBookClubs(),
  });

  const activeClubId = selectedClubId ?? clubs[0]?.id ?? null;

  const { data: clubDiscussions = [] } = useQuery({
    queryKey: ['club-discussions', activeClubId],
    queryFn: () => dataClient.listClubDiscussions(activeClubId!),
    enabled: Boolean(activeClubId),
  });

  const { data: followingIds = [] } = useQuery({
    queryKey: ['following', profile?.id],
    queryFn: () => dataClient.listFollowingIds(profile!.id),
    enabled: Boolean(profile),
  });

  const postUpdateMutation = useMutation({
    mutationFn: () =>
      dataClient.createCommunityUpdate(profile!.id, {
        bookId: updateBookId || null,
        kind: updateKind,
        content: updateContent,
      }),
    onSuccess: () => {
      setUpdateContent('');
      void queryClient.invalidateQueries({ queryKey: ['community-updates'] });
    },
  });

  const reactMutation = useMutation({
    mutationFn: (id: string) => dataClient.reactToUpdate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['community-updates'] });
    },
  });

  const followMutation = useMutation({
    mutationFn: (targetId: string) => dataClient.toggleFollow(profile!.id, targetId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['following', profile?.id] });
    },
  });

  const createClubMutation = useMutation({
    mutationFn: () =>
      dataClient.createBookClub(profile!.id, {
        name: clubName,
        description: clubDesc,
        bookId: clubBookId || null,
      }),
    onSuccess: (club) => {
      setClubName('');
      setClubDesc('');
      setSelectedClubId(club.id);
      void queryClient.invalidateQueries({ queryKey: ['book-clubs'] });
    },
  });

  const postClubMsgMutation = useMutation({
    mutationFn: () =>
      dataClient.postClubDiscussion(profile!.id, {
        clubId: activeClubId!,
        chapterIndex: chapterTag ? Number(chapterTag) : null,
        content: clubMessage,
      }),
    onSuccess: () => {
      setClubMessage('');
      void queryClient.invalidateQueries({ queryKey: ['club-discussions', activeClubId] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-5 py-4 shadow-espresso">
        <h2 className="text-2xl font-semibold tracking-tight">Community</h2>
        <p className="text-sm text-muted-foreground">
          Share quotes, follow reading partners, and join chapter-by-chapter book clubs.
        </p>
      </div>

      <Tabs defaultValue="feed">
        <TabsList>
          <TabsTrigger value="feed">Quotes & Updates</TabsTrigger>
          <TabsTrigger value="clubs">Book Clubs ({clubs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="feed" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Share a Reading Update or Quote</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="update-kind">Type</Label>
                  <select
                    id="update-kind"
                    value={updateKind}
                    onChange={(e) => setUpdateKind(e.target.value as 'update' | 'quote')}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  >
                    <option value="update">Reading Update</option>
                    <option value="quote">Memorable Quote</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="update-book">Book (optional)</Label>
                  <select
                    id="update-book"
                    value={updateBookId}
                    onChange={(e) => setUpdateBookId(e.target.value)}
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

              <div className="space-y-1">
                <Label htmlFor="update-content">Post</Label>
                <Textarea
                  id="update-content"
                  rows={2}
                  value={updateContent}
                  onChange={(e) => setUpdateContent(e.target.value)}
                  placeholder="Share a favorite passage or today's reading milestone..."
                />
              </div>

              <Button
                type="button"
                disabled={updateContent.trim().length < 3 || postUpdateMutation.isPending}
                onClick={() => postUpdateMutation.mutate()}
              >
                Publish
              </Button>
            </CardContent>
          </Card>

          <ProgressiveSectionList
            items={updates}
            initialCount={5}
            stepCount={5}
            className="space-y-3"
            renderItem={(item) => {
              const isSelf = item.userId === profile?.id;
              const isFollowing = followingIds.includes(item.userId);
              return (
                <Card key={item.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{item.authorName}</span>
                        <Badge variant="outline" className="text-[11px]">
                          {item.kind === 'quote' ? (
                            <span className="inline-flex items-center gap-1">
                              <Quote className="h-3 w-3" /> Quote
                            </span>
                          ) : (
                            'Update'
                          )}
                        </Badge>
                        {item.bookTitle && (
                          <span className="text-xs text-muted-foreground">· {item.bookTitle}</span>
                        )}
                      </div>

                      {!isSelf && (
                        <Button
                          type="button"
                          size="sm"
                          variant={isFollowing ? 'secondary' : 'outline'}
                          onClick={() => followMutation.mutate(item.userId)}
                        >
                          {isFollowing ? (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>Following</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3.5 w-3.5" />
                              <span>Follow</span>
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className={item.kind === 'quote' ? 'font-serif italic text-sm' : 'text-sm'}>
                      {item.content}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => reactMutation.mutate(item.id)}
                    >
                      <Heart className="h-3.5 w-3.5" />
                      <span>Appreciate ({item.reactionCount})</span>
                    </Button>
                  </CardContent>
                </Card>
              );
            }}
          />
        </TabsContent>

        <TabsContent value="clubs" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Book Clubs</CardTitle>
                  <CardDescription>Select a club for chapter-wise discussions.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {clubs.map((club) => (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() => setSelectedClubId(club.id)}
                      className={`w-full text-left rounded-md border p-3 text-sm transition-colors ${
                        activeClubId === club.id ? 'border-primary bg-accent' : 'hover:bg-accent/50'
                      }`}
                    >
                      <p className="font-medium">{club.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {club.bookTitle ?? 'Open reading club'}
                      </p>
                    </button>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Create Book Club</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="club-name">Club Name</Label>
                    <Input
                      id="club-name"
                      value={clubName}
                      onChange={(e) => setClubName(e.target.value)}
                      placeholder="e.g. Frankenstein Readers"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="club-book">Featured Book</Label>
                    <select
                      id="club-book"
                      value={clubBookId}
                      onChange={(e) => setClubBookId(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                    >
                      <option value="">Any book</option>
                      {books.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="club-desc">Description</Label>
                    <Textarea
                      id="club-desc"
                      rows={2}
                      value={clubDesc}
                      onChange={(e) => setClubDesc(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    disabled={clubName.trim().length < 3 || createClubMutation.isPending}
                    onClick={() => createClubMutation.mutate()}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create Club</span>
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Card className="lg:col-span-2 h-fit">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="h-4 w-4" />
                  <span>
                    {clubs.find((c) => c.id === activeClubId)?.name ?? 'Chapter Discussion'}
                  </span>
                </CardTitle>
                <CardDescription>
                  {clubs.find((c) => c.id === activeClubId)?.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 max-h-72 overflow-y-auto border rounded-md p-3">
                  {clubDiscussions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No chapter discussion posts yet. Start the conversation below!
                    </p>
                  ) : (
                    clubDiscussions.map((d) => (
                      <div key={d.id} className="border-b pb-2 last:border-b-0 last:pb-0 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{d.authorName}</span>
                          {d.chapterIndex !== null && (
                            <Badge variant="secondary" className="text-[11px]">
                              Chapter {d.chapterIndex}
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground mt-0.5">{d.content}</p>
                      </div>
                    ))
                  )}
                </div>

                {activeClubId && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      aria-label="Chapter number"
                      type="number"
                      min={1}
                      className="sm:w-28"
                      value={chapterTag}
                      onChange={(e) => setChapterTag(e.target.value)}
                      placeholder="Ch #"
                    />
                    <Input
                      aria-label="Club discussion post"
                      className="flex-1"
                      value={clubMessage}
                      onChange={(e) => setClubMessage(e.target.value)}
                      placeholder="Share your chapter reflection..."
                    />
                    <Button
                      type="button"
                      disabled={!clubMessage.trim() || postClubMsgMutation.isPending}
                      onClick={() => postClubMsgMutation.mutate()}
                    >
                      Post
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
