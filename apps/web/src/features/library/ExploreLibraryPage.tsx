import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, Check, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SUGGESTED_BOOKS, SUGGESTED_CATEGORIES } from '@/data/suggestedBooks';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';
import {
  buildStoreSearchLinks,
  formatBookPrice,
  readSuggestedCache,
  resolveSuggestedBook,
  searchBooksLive,
  writeSuggestedCache,
  type LiveBookResult,
} from '@/lib/librarySearch';
import { BookCover } from './BookCover';

type PriceFilter = 'all' | 'free' | 'under_300' | 'under_500';
type SortOption = 'free_first' | 'price_asc';

function filterAndSortBooks(
  books: LiveBookResult[],
  filter: PriceFilter,
  sort: SortOption
): LiveBookResult[] {
  const filtered = books.filter((b) => {
    if (filter === 'free') {
      return b.availability === 'free' || b.availability === 'borrow';
    }
    if (filter === 'under_300') {
      return (
        b.availability === 'free' ||
        b.availability === 'borrow' ||
        (typeof b.priceAmount === 'number' &&
          (b.priceCurrency === 'INR' || !b.priceCurrency) &&
          b.priceAmount <= 300)
      );
    }
    if (filter === 'under_500') {
      return (
        b.availability === 'free' ||
        b.availability === 'borrow' ||
        (typeof b.priceAmount === 'number' &&
          (b.priceCurrency === 'INR' || !b.priceCurrency) &&
          b.priceAmount <= 500)
      );
    }
    return true;
  });

  const rank = (b: LiveBookResult) =>
    b.availability === 'free' ? 0 : b.availability === 'borrow' ? 1 : b.availability === 'paid' ? 2 : 3;

  return [...filtered].sort((a, b) => {
    if (sort === 'free_first') {
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return (a.priceAmount ?? Number.MAX_SAFE_INTEGER) - (b.priceAmount ?? Number.MAX_SAFE_INTEGER);
    }
    const pa =
      a.availability === 'free' || a.availability === 'borrow'
        ? 0
        : a.priceAmount ?? Number.MAX_SAFE_INTEGER;
    const pb =
      b.availability === 'free' || b.availability === 'borrow'
        ? 0
        : b.priceAmount ?? Number.MAX_SAFE_INTEGER;
    return pa - pb;
  });
}

function SkeletonBookCard() {
  return (
    <Card className="flex flex-col animate-pulse">
      <CardHeader className="pb-3">
        <div className="flex gap-4">
          <div className="w-20 aspect-[2/3] rounded-[6px] bg-oat/40 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-oat/50 rounded w-3/4" />
            <div className="h-3 bg-oat/40 rounded w-1/2" />
            <div className="h-5 bg-oat/40 rounded w-1/3 mt-2" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 flex-1">
        <div className="h-3 bg-oat/40 rounded w-full" />
        <div className="h-3 bg-oat/40 rounded w-5/6" />
        <div className="h-3 bg-oat/40 rounded w-2/3" />
      </CardContent>
      <CardFooter className="gap-2">
        <div className="h-8 bg-oat/40 rounded flex-1" />
        <div className="h-8 bg-oat/40 rounded flex-1" />
      </CardFooter>
    </Card>
  );
}

function AvailabilityBadge({ book }: { book: LiveBookResult }) {
  if (book.availability === 'free') {
    return (
      <Badge variant="success" className="text-[11px]">
        Free{book.freeSourceName ? ` · ${book.freeSourceName}` : ''}
      </Badge>
    );
  }
  if (book.availability === 'borrow') {
    return (
      <Badge className="border-transparent bg-sky-100 text-sky-950 dark:bg-sky-900/70 dark:text-sky-100 text-[11px]">
        Borrow free
      </Badge>
    );
  }
  const formattedPrice = formatBookPrice(book.priceAmount, book.priceCurrency);
  if (book.availability === 'paid' && formattedPrice) {
    return (
      <Badge className="border-transparent bg-amber-100 text-amber-950 dark:bg-amber-900/60 dark:text-amber-100 text-[11px]">
        {formattedPrice}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-[11px]">
      Preview / Check price
    </Badge>
  );
}

export function ExploreLibraryPage() {
  const { profile } = useAuth();
  const dataClient = getDataClient();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filter, setFilter] = useState<PriceFilter>('all');
  const [sort, setSort] = useState<SortOption>('free_first');

  const [suggestedBooks, setSuggestedBooks] = useState<LiveBookResult[]>(
    () => readSuggestedCache() ?? []
  );
  const [loadingSuggested, setLoadingSuggested] = useState(
    () => (readSuggestedCache() ?? []).length === 0
  );

  const [searchResults, setSearchResults] = useState<LiveBookResult[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const [selectedBook, setSelectedBook] = useState<LiveBookResult | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const searchAbortRef = useRef<AbortController | null>(null);

  // Debounce search query (400ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Resolve curated suggested books at runtime (cached 24h in localStorage)
  useEffect(() => {
    if (suggestedBooks.length > 0) {
      setLoadingSuggested(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoadingSuggested(true);

    Promise.allSettled(
      SUGGESTED_BOOKS.map((seed) => resolveSuggestedBook(seed, controller.signal))
    )
      .then((outcomes) => {
        if (!active) return;
        const resolved = outcomes
          .filter((o): o is PromiseFulfilledResult<LiveBookResult> => o.status === 'fulfilled')
          .map((o) => o.value);
        setSuggestedBooks(resolved);
        writeSuggestedCache(resolved);
        setLoadingSuggested(false);
      })
      .catch(() => {
        if (active) setLoadingSuggested(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [suggestedBooks.length]);

  // Live parallel search across Google Books, Open Library, and Gutendex with AbortController
  const runSearch = useCallback(async (query: string) => {
    searchAbortRef.current?.abort();
    if (!query) {
      setSearchResults([]);
      setSearchError(null);
      setLoadingSearch(false);
      return;
    }

    const controller = new AbortController();
    searchAbortRef.current = controller;
    setLoadingSearch(true);
    setSearchError(null);

    try {
      const { results, allFailed } = await searchBooksLive(query, controller.signal);
      if (controller.signal.aborted) return;
      if (allFailed) {
        setSearchError('Unable to reach book search providers right now. Please try again.');
        setSearchResults([]);
      } else {
        setSearchResults(results);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setSearchError('Search failed unexpectedly. Please retry.');
      setSearchResults([]);
    } finally {
      if (!controller.signal.aborted) {
        setLoadingSearch(false);
      }
    }
  }, []);

  useEffect(() => {
    void runSearch(debouncedQuery);
    return () => {
      searchAbortRef.current?.abort();
    };
  }, [debouncedQuery, retryCounter, runSearch]);

  const addToShelfMutation = useMutation({
    mutationFn: (book: LiveBookResult) => {
      const bestSource =
        book.readLink ?? book.previewLink ?? book.buyLink ?? null;
      return dataClient.saveExternalBookToShelf(profile!.id, {
        externalId: book.id,
        title: book.title,
        authors: book.authors,
        description: book.description,
        coverUrl: book.coverUrl,
        isbn: book.isbn,
        sourceUrl: bestSource,
        readLink: book.readLink,
        previewLink: book.previewLink,
        buyLink: book.buyLink,
        priceAmount: book.priceAmount,
        priceCurrency: book.priceCurrency,
        availability: book.availability,
      });
    },
    onSuccess: (_data, book) => {
      setSavedIds((prev) => ({ ...prev, [book.id]: true }));
      void queryClient.invalidateQueries({ queryKey: ['userBooks', profile?.id] });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
  });

  const visibleSearchResults = useMemo(
    () => filterAndSortBooks(searchResults, filter, sort),
    [searchResults, filter, sort]
  );

  const visibleSuggested = useMemo(
    () => filterAndSortBooks(suggestedBooks, filter, sort),
    [suggestedBooks, filter, sort]
  );

  const renderBookCard = (book: LiveBookResult) => {
    const primaryUrl = book.readLink ?? book.previewLink;
    const primaryLabel = book.readLink
      ? 'Read free'
      : book.previewLink
        ? 'Preview'
        : 'Where to buy';

    return (
      <Card key={book.id} className="flex flex-col">
        <CardHeader className="pb-3">
          <div className="flex gap-4">
            <BookCover
              title={book.title}
              author={book.authors[0] ?? 'Unknown'}
              coverUrl={book.coverUrl}
              isbn={book.isbn}
              className="w-20 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <CardTitle className="text-base leading-snug line-clamp-2">
                {book.title}
              </CardTitle>
              <CardDescription className="line-clamp-1">
                {book.authors.join(', ')}
              </CardDescription>
              <div className="flex flex-wrap gap-1 pt-1">
                <AvailabilityBadge book={book} />
                {book.category && (
                  <Badge variant="secondary" className="text-[11px]">
                    {book.category}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-1">
          <p className="text-sm text-muted-foreground line-clamp-3">
            {book.description || 'Open Details to inspect available reading and store options.'}
          </p>
        </CardContent>
        <CardFooter className="flex justify-between gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => setSelectedBook(book)}
          >
            Details
          </Button>
          {primaryUrl ? (
            <Button asChild size="sm" className="flex-1">
              <a href={primaryUrl} target="_blank" rel="noopener noreferrer">
                <span>{primaryLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              className="flex-1"
              onClick={() => setSelectedBook(book)}
            >
              {primaryLabel}
            </Button>
          )}
        </CardFooter>
      </Card>
    );
  };

  const isSearching = Boolean(debouncedQuery);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-5 py-4 shadow-espresso">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Explore Library</h2>
          <p className="text-sm text-muted-foreground">
            Search any book. See where to read it free or what it costs.
          </p>
          <p className="font-cursive font-medium text-lg text-mocha dark:text-[#f3e9dc] mt-0.5">
            Brew a cup, find your next chapter.
          </p>
        </div>
      </div>

      {/* Live Search + Filter Chips + Sort */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 z-10"
              aria-hidden="true"
            />
            <Input
              aria-label="Search library"
              placeholder="Search by title, author, keyword, or ISBN..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="sm:w-52">
            <label htmlFor="library-sort" className="sr-only">
              Sort results
            </label>
            <select
              id="library-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              className="flex h-9 w-full rounded-md border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] px-3 py-1 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="free_first">Sort: Free first</option>
              <option value="price_asc">Sort: Price low to high</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Availability filters">
          {(
            [
              ['all', 'All'],
              ['free', 'Free only'],
              ['under_300', 'Under ₹300'],
              ['under_500', 'Under ₹500'],
            ] as Array<[PriceFilter, string]>
          ).map(([val, label]) => (
            <Button
              key={val}
              type="button"
              size="sm"
              variant={filter === val ? 'default' : 'outline'}
              onClick={() => setFilter(val)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {/* Results Area */}
      {isSearching ? (
        loadingSearch ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonBookCard key={idx} />
            ))}
          </div>
        ) : searchError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{searchError}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setRetryCounter((c) => c + 1)}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </Button>
            </AlertDescription>
          </Alert>
        ) : visibleSearchResults.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No books matched "{debouncedQuery}" with the active filter. Try broadening your search.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleSearchResults.map(renderBookCard)}
          </div>
        )
      ) : loadingSuggested ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonBookCard key={idx} />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {SUGGESTED_CATEGORIES.map((category) => {
            const group = visibleSuggested.filter((b) => b.category === category);
            if (group.length === 0) return null;
            return (
              <div key={category} className="space-y-3">
                <h3 className="text-lg font-semibold">{category}</h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map(renderBookCard)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Book Details & Sources Modal */}
      <Dialog open={Boolean(selectedBook)} onOpenChange={(open) => !open && setSelectedBook(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selectedBook && (() => {
            const { amazonUrl, flipkartUrl } = buildStoreSearchLinks(
              selectedBook.title,
              selectedBook.authors[0] ?? ''
            );
            const isSaved = Boolean(savedIds[selectedBook.id]);
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{selectedBook.title}</DialogTitle>
                  <DialogDescription>
                    by {selectedBook.authors.join(', ')}
                    {selectedBook.publishYear ? ` · ${selectedBook.publishYear}` : ''}
                    {selectedBook.isbn ? ` · ISBN ${selectedBook.isbn}` : ''}
                  </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col sm:flex-row gap-5 pt-2">
                  <BookCover
                    title={selectedBook.title}
                    author={selectedBook.authors[0] ?? 'Unknown'}
                    coverUrl={selectedBook.coverUrl}
                    isbn={selectedBook.isbn}
                    className="w-32 shrink-0"
                  />
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap gap-2">
                      <AvailabilityBadge book={selectedBook} />
                      <Badge variant="secondary">{selectedBook.category}</Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground">
                      {selectedBook.description ||
                        'No extended synopsis was returned by the source APIs for this edition.'}
                    </p>

                    {profile && (
                      <Button
                        type="button"
                        size="sm"
                        variant={isSaved ? 'secondary' : 'default'}
                        disabled={addToShelfMutation.isPending}
                        onClick={() => addToShelfMutation.mutate(selectedBook)}
                      >
                        {isSaved ? (
                          <>
                            <Check className="h-4 w-4" aria-hidden="true" />
                            <span>Added to My Books</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                            <span>Add to My Books</span>
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {/* All Merged Sources */}
                <div className="space-y-2 border-t pt-4">
                  <h4 className="text-sm font-semibold">Available Reading Sources</h4>
                  {selectedBook.sources.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No direct online reading links returned for this query.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {selectedBook.sources.map((src, idx) => {
                        const targetUrl = src.readLink ?? src.previewLink ?? src.buyLink;
                        return (
                          <li
                            key={`${src.provider}-${idx}`}
                            className="flex items-center justify-between rounded-md border border-[color:var(--surface-border)] px-3 py-2 text-sm"
                          >
                            <div>
                              <span className="font-medium">{src.provider}</span>
                              <span className="text-xs text-muted-foreground ml-2">
                                {src.label}
                              </span>
                            </div>
                            {targetUrl && (
                              <a
                                href={targetUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                              >
                                <span>
                                  {src.availability === 'free' || src.availability === 'borrow'
                                    ? 'Open'
                                    : src.buyLink
                                      ? 'Buy'
                                      : 'Preview'}
                                </span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Where to Buy Links (Amazon.in / Flipkart / Google Books) */}
                <div className="space-y-2 border-t pt-4">
                  <h4 className="text-sm font-semibold">Where to Buy</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedBook.buyLink && (
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={selectedBook.buyLink}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span>Google Books Store</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </Button>
                    )}
                    <Button asChild size="sm" variant="outline">
                      <a href={amazonUrl} target="_blank" rel="noopener noreferrer">
                        <span>Check price on Amazon.in</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <a href={flipkartUrl} target="_blank" rel="noopener noreferrer">
                        <span>Check price on Flipkart</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </Button>
                  </div>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
