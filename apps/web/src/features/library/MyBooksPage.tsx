import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { saveWorkspaceScrollPosition } from '@/components/layout/ScrollWorkspacePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';
import type { BookshelfStatus } from '@/types/domain';
import { BookCover } from './BookCover';

const STATUS_BADGE: Record<BookshelfStatus, string> = {
  want_to_read: 'Want to Read',
  currently_reading: 'Currently Reading',
  completed: 'Completed',
};

export function MyBooksPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const [filter, setFilter] = useState<'all' | BookshelfStatus>('all');

  const { data: userBooks = [] } = useQuery({
    queryKey: ['userBooks', profile?.id],
    queryFn: () => dataClient.getUserBooks(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: books = [] } = useQuery({
    queryKey: ['books'],
    queryFn: () => dataClient.listBooks(),
  });

  const bookMap = new Map(books.map((b) => [b.id, b]));
  const filtered =
    filter === 'all' ? userBooks : userBooks.filter((ub) => ub.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-5 py-4 shadow-espresso">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">My Books</h2>
          <p className="text-sm text-muted-foreground">
            Track your personal bookshelf and reading progress.
          </p>
        </div>

        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as 'all' | BookshelfStatus)}
        >
          <TabsList>
            <TabsTrigger value="all">All ({userBooks.length})</TabsTrigger>
            <TabsTrigger value="currently_reading">Reading</TabsTrigger>
            <TabsTrigger value="want_to_read">Want to Read</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-3">
            <p className="text-sm text-muted-foreground">No books in this shelf view yet.</p>
            <Button asChild variant="outline">
              <Link to="/library">Browse Explore Library</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ub) => {
            const book = bookMap.get(ub.bookId);
            if (!book) return null;
            return (
              <Card key={ub.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex gap-4">
                    <BookCover
                      title={book.title}
                      author={book.author}
                      coverUrl={book.coverUrl}
                      isbn={book.isbn}
                      className="w-20 shrink-0"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <CardTitle className="text-base line-clamp-2">{book.title}</CardTitle>
                      <CardDescription>{book.author}</CardDescription>
                      <Badge variant="secondary">{STATUS_BADGE[ub.status]}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Progress</span>
                    <span>{ub.progressPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${ub.progressPercent}%` }}
                    />
                  </div>
                </CardContent>
                <CardFooter className="gap-2">
                  <Button asChild variant="outline" size="sm" className="flex-1" onClick={saveWorkspaceScrollPosition}>
                    <Link to={`/library/${book.id}`}>Details</Link>
                  </Button>
                  <Button asChild size="sm" className="flex-1" onClick={saveWorkspaceScrollPosition}>
                    <Link to={`/library/${book.id}/read`}>Open Reader</Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
