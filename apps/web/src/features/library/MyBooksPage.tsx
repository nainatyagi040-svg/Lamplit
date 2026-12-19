import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { LIBRARY_DESTINATION } from '@/components/layout/ScrollSectionContext';
import { saveWorkspaceScrollPosition } from '@/components/layout/ScrollWorkspacePage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/AuthContext';
import { getBookAccess } from '@/lib/bookAccess';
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
  const navigate = useNavigate();
  const dataClient = getDataClient();
  const [filter, setFilter] = useState<'all' | BookshelfStatus>('all');

  const { data: userBooks = [], isPending: loadingShelf, isError: shelfError } = useQuery({
    queryKey: ['userBooks', profile?.id],
    queryFn: () => dataClient.getUserBooks(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: books = [], isPending: loadingBooks, isError: booksError } = useQuery({
    queryKey: ['books'],
    queryFn: () => dataClient.listBooks(),
  });

  const bookMap = new Map(books.map((b) => [b.id, b]));
  const shelf = userBooks.flatMap((entry) => {
    const book = bookMap.get(entry.bookId);
    const access = book && getBookAccess(book);
    return book && access ? [{ entry, book, access }] : [];
  });
  const filtered = filter === 'all' ? shelf : shelf.filter(({ entry }) => entry.status === filter);

  return (
    <div className="space-y-6">
      <div className="lamplit-section-heading flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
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
            <TabsTrigger value="all">All ({shelf.length})</TabsTrigger>
            <TabsTrigger value="currently_reading">Reading</TabsTrigger>
            <TabsTrigger value="want_to_read">Want to Read</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {shelfError || booksError ? (
        <p role="alert" className="text-sm text-destructive">Couldn’t load your bookshelf.</p>
      ) : loadingShelf || loadingBooks ? (
        <p role="status" className="text-sm text-muted-foreground">Loading your bookshelf…</p>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-3">
            <p className="text-sm text-muted-foreground">No available books in this shelf view yet.</p>
            <Button type="button" variant="outline" className="min-h-11 cursor-pointer" onClick={() => navigate(LIBRARY_DESTINATION)}>
              Browse Library
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(({ entry: ub, book, access }) => (
            <Card key={ub.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex gap-4">
                  <BookCover
                    title={book.title}
                    author={book.author}
                    coverUrl={book.coverUrl}
                    genre={book.genre}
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
                {(access.kind === 'reader' || ub.progressPercent > 0) && (
                  <>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Progress</span>
                      <span>{ub.progressPercent}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Reading progress for ${book.title}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={ub.progressPercent}
                      className="h-2 w-full overflow-hidden rounded-full bg-secondary"
                    >
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${ub.progressPercent}%` }}
                      />
                    </div>
                  </>
                )}
              </CardContent>
              <CardFooter className="gap-2">
                <Button asChild variant="outline" size="sm" className="flex-1" onClick={saveWorkspaceScrollPosition}>
                  <Link to={`/library/${book.id}`}>Details</Link>
                </Button>
                {access.kind === 'reader' ? (
                  <Button asChild size="sm" className="flex-1" onClick={saveWorkspaceScrollPosition}>
                    <Link to={`/library/${book.id}/read`}>Open Reader</Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" className="flex-1">
                    <a href={access.url} target="_blank" rel="noreferrer">{access.label}</a>
                  </Button>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
