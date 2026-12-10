import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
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
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';

export function AdminModerationPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);

  // Import public-domain book form state
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [categorySlug, setCategorySlug] = useState('classics');
  const [license, setLicense] = useState('Public Domain');
  const [contentText, setContentText] = useState('');

  const { data: reports = [] } = useQuery({
    queryKey: ['admin-reports', profile?.id],
    queryFn: () => dataClient.listReports(profile!.id),
    enabled: profile?.role === 'admin',
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => dataClient.listCategories(),
  });

  const resolveMutation = useMutation({
    mutationFn: (input: {
      reportId: string;
      status: 'resolved' | 'dismissed';
      action: 'none' | 'archive_room' | 'suspend_user' | 'delete_message';
    }) =>
      dataClient.resolveReport(profile!.id, input.reportId, {
        status: input.status,
        resolutionNote: `Handled by ${profile!.displayName}`,
        action: input.action,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-reports', profile?.id] });
      setNotice('Moderation report updated.');
    },
  });

  const importMutation = useMutation({
    mutationFn: () =>
      dataClient.importBook(profile!.id, {
        title,
        author,
        description,
        categorySlug,
        sourceUrl: null,
        license,
        isStudentResource: categorySlug === 'study-resources',
        contentText,
      }),
    onSuccess: (book) => {
      void queryClient.invalidateQueries({ queryKey: ['books'] });
      setTitle('');
      setAuthor('');
      setDescription('');
      setContentText('');
      setNotice(`Imported "${book.title}" into catalogue.`);
    },
  });

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link to="/#dashboard">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Workspace</span>
        </Link>
      </Button>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Moderation & Admin</h1>
        <p className="text-sm text-muted-foreground">
          Review reported rooms, messages, and users, or import verified public-domain books.
        </p>
      </div>

      {notice && (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {/* Moderation Queue */}
      <Card>
        <CardHeader>
          <CardTitle>Moderation Queue ({reports.length})</CardTitle>
          <CardDescription>Enforce community guidelines across rooms and discussions.</CardDescription>
        </CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reports in the queue.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Target</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((rep) => (
                  <TableRow key={rep.id}>
                    <TableCell className="capitalize">{rep.targetType}</TableCell>
                    <TableCell>{rep.reason}</TableCell>
                    <TableCell>
                      <Badge variant={rep.status === 'open' ? 'destructive' : 'secondary'}>
                        {rep.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-x-2">
                      {rep.status === 'open' ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              resolveMutation.mutate({
                                reportId: rep.id,
                                status: 'resolved',
                                action:
                                  rep.targetType === 'room'
                                    ? 'archive_room'
                                    : rep.targetType === 'user'
                                      ? 'suspend_user'
                                      : rep.targetType === 'discussion'
                                        ? 'delete_message'
                                        : 'none',
                              })
                            }
                          >
                            Resolve & Enforce
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              resolveMutation.mutate({
                                reportId: rep.id,
                                status: 'dismissed',
                                action: 'none',
                              })
                            }
                          >
                            Dismiss
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">{rep.resolutionNote}</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Public-Domain Book Import */}
      <Card>
        <CardHeader>
          <CardTitle>Import Public-Domain Book</CardTitle>
          <CardDescription>
            Add verified Public Domain or open-license texts to the library.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="import-title">Book Title</Label>
              <Input
                id="import-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. On Liberty"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="import-author">Author</Label>
              <Input
                id="import-author"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g. John Stuart Mill"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="import-category">Category</Label>
              <select
                id="import-category"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="import-license">License</Label>
              <select
                id="import-license"
                value={license}
                onChange={(e) => setLicense(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="Public Domain">Public Domain</option>
                <option value="CC BY 4.0">CC BY 4.0</option>
                <option value="CC0">CC0</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="import-desc">Synopsis</Label>
            <Input
              id="import-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="import-content">Text Content (split by Chapter/Section)</Label>
            <Textarea
              id="import-content"
              rows={5}
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              placeholder={'Chapter 1\nOpening section...\n\nChapter 2\nNext section...'}
            />
          </div>

          <Button
            type="button"
            disabled={!title.trim() || !author.trim() || contentText.trim().length < 20}
            onClick={() => importMutation.mutate()}
          >
            Import Book
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
