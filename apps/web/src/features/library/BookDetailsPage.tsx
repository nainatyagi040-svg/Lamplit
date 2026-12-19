import { bookTextStats } from '@/lib/bookText';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Star } from 'lucide-react';
import { z } from 'zod';
import { LIBRARY_DESTINATION } from '@/components/layout/ScrollSectionContext';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { getBookAccess } from '@/lib/bookAccess';
import { getDataClient } from '@/lib/data';
import { getEditionUrl } from '@/lib/librarySearch';
import { reviewSchema, type BookshelfStatus } from '@/types/domain';
import { BookCover } from './BookCover';

type ReviewFormValues = z.infer<typeof reviewSchema>;

const STATUS_LABELS: Record<BookshelfStatus, string> = {
  want_to_read: 'Want to Read',
  currently_reading: 'Currently Reading',
  completed: 'Completed',
};

export function BookDetailsPage() {
  const { bookId = '' } = useParams();
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);

  const { data: book, isLoading } = useQuery({
    queryKey: ['book', bookId],
    queryFn: () => dataClient.getBook(bookId),
    enabled: Boolean(bookId),
  });

  const { data: userBooks = [] } = useQuery({
    queryKey: ['userBooks', profile?.id],
    queryFn: () => dataClient.getUserBooks(profile!.id),
    enabled: Boolean(profile),
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ['reviews', bookId],
    queryFn: () => dataClient.listReviews(bookId),
    enabled: Boolean(bookId),
  });

  const shelfEntry = userBooks.find((ub) => ub.bookId === bookId);

  const shelfMutation = useMutation({
    mutationFn: (status: BookshelfStatus) =>
      dataClient.upsertUserBook(profile!.id, bookId, {
        status,
        ...(status === 'completed' ? { progressPercent: 100 } : {}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['userBooks', profile?.id] });
      setNotice('Bookshelf status updated.');
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 5, comment: '' },
  });

  const reviewMutation = useMutation({
    mutationFn: (values: ReviewFormValues) =>
      dataClient.upsertReview(profile!.id, { bookId, ...values }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviews', bookId] });
      reset({ rating: 5, comment: '' });
      setNotice('Review saved.');
    },
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading book details...</p>;
  }

  if (!book) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Book not found.</p>
        <Button asChild variant="outline">
          <Link to={LIBRARY_DESTINATION}>Back to Library</Link>
        </Button>
      </div>
    );
  }

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const access = getBookAccess(book);
  const { chapterCount, pageCount } = bookTextStats(book);
  const sourceUrl = access?.kind === 'source' ? access.url : access && getEditionUrl(book.sourceUrl)?.href;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link to={LIBRARY_DESTINATION}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Library</span>
        </Link>
      </Button>

      {notice && (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-6">
            <BookCover
              title={book.title}
              author={book.author}
              coverUrl={book.coverUrl}
              genre={book.genre}
              isbn={book.isbn}
              className="w-40 shrink-0"
            />
            <div className="flex-1 space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {book.categoryName && <Badge variant="secondary">{book.categoryName}</Badge>}
                  <Badge variant="outline">{book.license}</Badge>
                  {book.isStudentResource && <Badge>Student Resource</Badge>}
                </div>
                <h1 className="text-2xl font-semibold tracking-tight">{book.title}</h1>
                <p className="text-sm text-muted-foreground">
                  by {book.author} · {chapterCount} chapters · {pageCount} pages
                  {avgRating ? ` · ★ ${avgRating} (${reviews.length})` : ''}
                </p>
              </div>

              <p className="text-sm leading-relaxed">{book.description}</p>

              <div className="flex flex-wrap items-end gap-3 pt-2">
                <div className="space-y-1">
                  <Label htmlFor="shelf-status">Personal Bookshelf</Label>
                  <select
                    id="shelf-status"
                    disabled={!access}
                    value={shelfEntry?.status ?? ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        shelfMutation.mutate(e.target.value as BookshelfStatus);
                      }
                    }}
                    className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="" disabled>
                      Add to bookshelf...
                    </option>
                    {Object.entries(STATUS_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {access?.kind === 'reader' && (
                  <Button asChild>
                    <Link to={`/library/${book.id}/read`}>
                      {shelfEntry && shelfEntry.progressPercent > 0
                        ? `Continue Reading (${shelfEntry.progressPercent}%)`
                        : 'Start Reading'}
                    </Link>
                  </Button>
                )}

                {sourceUrl && (
                  <Button asChild variant={access?.kind === 'source' ? 'default' : 'outline'}>
                    <a href={sourceUrl} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      <span>{access?.kind === 'source' ? access.label : 'Original Source'}</span>
                    </a>
                  </Button>
                )}
                {!access && <p className="text-sm text-muted-foreground">No verified reading source is available.</p>}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ratings & Reviews */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Ratings & Reviews ({reviews.length})</CardTitle>
            <CardDescription>Student perspectives on this text.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">No reviews yet. Be the first!</p>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="border-b pb-3 last:border-b-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{rev.authorName}</p>
                    <span className="inline-flex items-center gap-1 text-xs font-medium">
                      <Star className="h-3.5 w-3.5 fill-current text-primary" aria-hidden="true" />
                      {rev.rating}/5
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{rev.comment}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Write a Review</CardTitle>
            <CardDescription>Share how this book fits your study or reading goals.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit((vals) => reviewMutation.mutate(vals))}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="rating">Rating (1–5)</Label>
                <select
                  id="rating"
                  {...register('rating', { valueAsNumber: true })}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Stars
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="comment">Comment</Label>
                <Textarea id="comment" rows={3} {...register('comment')} />
                {errors.comment && (
                  <p className="text-xs text-destructive">{errors.comment.message}</p>
                )}
              </div>

              <Button type="submit" disabled={isSubmitting || reviewMutation.isPending}>
                Submit Review
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
