import { Link } from 'react-router-dom';
import type { Book } from '@/types/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, Check, ExternalLink, Info, RefreshCw, Search, X } from 'lucide-react';
import { saveWorkspaceScrollPosition } from '@/components/layout/ScrollWorkspacePage';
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
  enrichBookMetadata,
  formatBookPrice,
  getBookOfferUrl,
  getCachedBookEnrichment,
  getInstantBookResults,
  isTrulyFreeBook,
  MIN_LIBRARY_QUERY_LENGTH,
  normalizeLibraryQuery,
  searchBooksLive,
  type LiveBookResult,
  type LiveBookSearchUpdate,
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
    const trulyFree = isTrulyFreeBook(b);
    if (filter === 'free') {
      return trulyFree;
    }
    if (filter === 'under_300') {
      return (
        trulyFree ||
        b.availability === 'borrow' ||
        (typeof b.priceAmount === 'number' &&
          (b.priceCurrency === 'INR' || !b.priceCurrency) &&
          b.priceAmount <= 300)
      );
    }
    if (filter === 'under_500') {
      return (
        trulyFree ||
        b.availability === 'borrow' ||
        (typeof b.priceAmount === 'number' &&
          (b.priceCurrency === 'INR' || !b.priceCurrency) &&
          b.priceAmount <= 500)
      );
    }
    return true;
  });

  const rank = (b: LiveBookResult) =>
    isTrulyFreeBook(b) ? 0 : b.availability === 'borrow' ? 1 : b.availability === 'paid' ? 2 : 3;

  return [...filtered].sort((a, b) => {
    if (sort === 'free_first') {
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return (a.priceAmount ?? Number.MAX_SAFE_INTEGER) - (b.priceAmount ?? Number.MAX_SAFE_INTEGER);
    }
    const pa =
      isTrulyFreeBook(a) || a.availability === 'borrow'
        ? 0
        : a.priceAmount ?? Number.MAX_SAFE_INTEGER;
    const pb =
      isTrulyFreeBook(b) || b.availability === 'borrow'
        ? 0
        : b.priceAmount ?? Number.MAX_SAFE_INTEGER;
    return pa - pb;
  });
}

function SkeletonBookCard() {
  return (
    <Card aria-hidden="true" className="flex flex-col motion-safe:animate-pulse">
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
  if (isTrulyFreeBook(book)) {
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
  if (book.availability === 'paid') {
    return (
      <Badge className="border-transparent bg-amber-100 text-amber-950 dark:bg-amber-900/60 dark:text-amber-100 text-[11px]">
        {formattedPrice ?? 'Paid ebook'}
      </Badge>
    );
  }
  return null;
}

function getOfferLabel(availability: LiveBookResult['availability']): string {
  if (availability === 'free') return 'Read free';
  if (availability === 'borrow') return 'Borrow free';
  return 'Buy ebook';
}

function getPrimaryAction(book: LiveBookResult) {
  const actions = book.sources.flatMap((source) => {
    const url = getBookOfferUrl(source);
    return url ? [{ label: getOfferLabel(source.availability), url, availability: source.availability }] : [];
  });
  return actions.find((action) => action.availability === book.availability) ?? actions[0];
}

function applyCachedEnrichment(book: LiveBookResult, patch?: { coverUrl?: string | null; description?: string | null }): LiveBookResult {
  const cached = getCachedBookEnrichment(book);
  const extraCover = patch?.coverUrl ?? cached?.coverUrl ?? null;
  const extraDesc = patch?.description ?? cached?.description ?? null;

  const coverCandidates = [...(book.coverCandidates ?? [])];
  if (extraCover && !coverCandidates.includes(extraCover)) {
    // Prefer resolved Google cover first when book lacked a primary cover
    if (!book.googleThumbnailUrl) {
      coverCandidates.unshift(extraCover);
    } else {
      coverCandidates.push(extraCover);
    }
  }

  return {
    ...book,
    coverUrl: coverCandidates[0] ?? book.coverUrl ?? null,
    coverCandidates,
    description: book.description || extraDesc || '',
  };
}

interface LibraryBookCardProps {
  book: LiveBookResult;
  onSelect: (book: LiveBookResult) => void;
}

function LibraryBookCard({ book, onSelect }: LibraryBookCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [enrichment, setEnrichment] = useState<{ coverUrl?: string | null; description?: string | null }>(() => {
    const cached = getCachedBookEnrichment(book);
    return cached ? { coverUrl: cached.coverUrl, description: cached.description } : {};
  });
  const enrichmentStartedRef = useRef(false);

  const effectiveBook = useMemo(
    () => applyCachedEnrichment(book, enrichment),
    [book, enrichment]
  );

  const triggerEnrichment = useCallback(
    (forceCoverLookup = false, signal?: AbortSignal) => {
      if (!forceCoverLookup && enrichmentStartedRef.current) return;
      enrichmentStartedRef.current = true;
      void enrichBookMetadata(book, { forceCoverLookup, signal }).then((res) => {
        if (signal?.aborted) return;
        if (res.coverUrl || res.description) {
          setEnrichment((prev) => ({
            coverUrl: res.coverUrl ?? prev.coverUrl,
            description: res.description ?? prev.description,
          }));
        }
      });
    },
    [book]
  );

  // Lazily resolve missing cover (when Open Library had none) and missing descriptions once visible
  useEffect(() => {
    const needsCover = !effectiveBook.coverUrl;
    const needsDesc = !effectiveBook.description.trim();
    if (!needsCover && !needsDesc) return;

    const controller = new AbortController();
    const el = cardRef.current;

    if (typeof IntersectionObserver === 'undefined' || !el) {
      triggerEnrichment(false, controller.signal);
      return () => controller.abort();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          triggerEnrichment(false, controller.signal);
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, [effectiveBook.coverUrl, effectiveBook.description, triggerEnrichment]);

  const primary = getPrimaryAction(effectiveBook);
  const fallbackMetaLine = `by ${effectiveBook.authors.join(', ')}${
    effectiveBook.publishYear ? ` · First published ${effectiveBook.publishYear}` : ''
  }`;

  return (
    <Card ref={cardRef} className="flex flex-col motion-safe:transition-shadow hover:shadow-md focus-within:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex gap-4">
          <BookCover
            title={effectiveBook.title}
            author={effectiveBook.authors[0] ?? 'Unknown'}
            coverUrl={effectiveBook.coverUrl}
            isbn={effectiveBook.isbn}
            isbns={effectiveBook.isbns}
            coverCandidates={effectiveBook.coverCandidates}
            onNeedLazyCover={() => triggerEnrichment(true)}
            className="w-20 shrink-0"
          />
          <div className="min-w-0 space-y-1">
            <CardTitle className="text-base leading-snug line-clamp-2">
              {effectiveBook.title}
            </CardTitle>
            <CardDescription className="line-clamp-1">
              {effectiveBook.authors.join(', ')}
            </CardDescription>
            <div className="flex flex-wrap gap-1 pt-1">
              <AvailabilityBadge book={effectiveBook} />
              {effectiveBook.category && (
                <Badge variant="secondary" className="text-[11px]">
                  {effectiveBook.category}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1">
        <p className="text-sm text-muted-foreground line-clamp-3">
          {effectiveBook.description.trim() || fallbackMetaLine}
        </p>
      </CardContent>
      <CardFooter className="flex justify-between gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => onSelect(effectiveBook)}
        >
          Details
        </Button>
        {primary && (
          <Button asChild size="sm" className="flex-1">
            <a href={primary.url} target="_blank" rel="noopener noreferrer">
              <span>{primary.label}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </Button>
        )}
      </CardFooter>
    </Card>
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

  const [searchState, setSearchState] = useState<{ query: string; update: LiveBookSearchUpdate } | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const [selectedBook, setSelectedBook] = useState<LiveBookResult | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const query = normalizeLibraryQuery(searchInput);
  const isSearching = query.length >= MIN_LIBRARY_QUERY_LENGTH;

  const updateSearchInput = (value: string) => {
    setSearchInput(value);
    if (normalizeLibraryQuery(value) !== query) {
      setDebouncedQuery('');
      setSearchState(null);
    }
  };

  // Debounce search query (400ms)
  useEffect(() => {
    if (!isSearching || query === debouncedQuery) return;
    const timer = window.setTimeout(() => setDebouncedQuery(query), 400);
    return () => window.clearTimeout(timer);
  }, [debouncedQuery, isSearching, query]);

  useEffect(() => {
    if (!isSearching || query !== debouncedQuery) return;
    const controller = new AbortController();
    void searchBooksLive(query, controller.signal, (update) => setSearchState({ query, update }))
      .catch(() => {
        if (controller.signal.aborted) return;
        setSearchState({
          query,
          update: { results: getInstantBookResults(query), allFailed: true, pendingProviders: [], googleRateLimited: false },
        });
      });
    return () => controller.abort();
  }, [debouncedQuery, isSearching, query, retryCounter]);

  // Enrich selected modal book if missing cover or description
  useEffect(() => {
    if (!selectedBook) return;
    if (selectedBook.coverUrl && selectedBook.description.trim()) return;
    const controller = new AbortController();
    void enrichBookMetadata(selectedBook, { signal: controller.signal }).then((res) => {
      if (controller.signal.aborted) return;
      if (!res.coverUrl && !res.description) return;
      setSelectedBook((prev) => (prev ? applyCachedEnrichment(prev, res) : null));
    });
    return () => controller.abort();
  }, [selectedBook]);

  const { data: catalogue = [], isError: catalogueError } = useQuery({
    queryKey: ['books', 'catalogue'],
    queryFn: () => dataClient.listBooks(),
  });
  const { data: shelf = [] } = useQuery({
    queryKey: ['userBooks', profile?.id],
    queryFn: () => dataClient.getUserBooks(profile!.id),
    enabled: Boolean(profile),
  });
  const addToShelfMutation = useMutation({
    mutationFn: (book: Book) =>
      dataClient.upsertUserBook(profile!.id, book.id, { status: 'want_to_read' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['userBooks', profile?.id] }),
  });
  const search = isSearching ? query : '';
  const catalogueMatches = catalogue.filter((book) =>
    [book.title, book.author, book.genre, book.isbn, ...book.keywords]
      .some((field) => field && normalizeLibraryQuery(field).includes(search))
  );

  const instantResults = useMemo(() => getInstantBookResults(query), [query]);
  const searchUpdate = searchState?.query === query ? searchState.update : undefined;
  const searchResults = searchUpdate?.results ?? instantResults;
  const visibleSearchResults = useMemo(
    () => filterAndSortBooks(searchResults, filter, sort),
    [searchResults, filter, sort]
  );

  const visibleSuggested = useMemo(
    () => filterAndSortBooks(SUGGESTED_BOOKS, filter, sort),
    [filter, sort]
  );

  const pendingProviders = searchUpdate?.pendingProviders;
  const searchPending = isSearching && (!pendingProviders || pendingProviders.length > 0);
  const onlineResultsCount = visibleSearchResults.length;
  const searchStatus = searchPending
    ? pendingProviders ? `Searching ${pendingProviders.join(', ')}…` : 'Searching online editions…'
    : !searchUpdate?.allFailed
      ? `${onlineResultsCount} online ${onlineResultsCount === 1 ? 'edition' : 'editions'} found.`
      : '';

  return (
    <div className="space-y-6">
      <div className="lamplit-section-heading">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Explore Library</h2>
          <p className="text-sm text-muted-foreground">
            Find recommended books and full editions you can read, borrow, or buy.
          </p>
        </div>
      </div>

      {/* Live Search + Filter Chips + Sort */}
      <div className="space-y-3 rounded-xl border border-[color:var(--surface-border)] bg-[var(--surface-glass)] p-3 shadow-espresso sm:p-4" role="search" aria-label="Library catalogue">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 z-10"
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              aria-label="Search library"
              placeholder="Title, author, keyword, or ISBN"
              value={searchInput}
              onChange={(e) => updateSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && isSearching) {
                  e.preventDefault();
                  setDebouncedQuery(query);
                }
              }}
              className="h-11 pl-9 pr-12"
            />
            {searchInput && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2"
                aria-label="Clear library search"
                onClick={() => {
                  updateSearchInput('');
                  searchInputRef.current?.focus();
                }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>

          <div className="sm:w-52">
            <label htmlFor="library-sort" className="sr-only">
              Sort results
            </label>
            <select
              id="library-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              className="h-11 w-full rounded-md border border-input bg-card px-3 text-base text-foreground shadow-sm sm:text-sm"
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
              aria-pressed={filter === val}
              onClick={() => setFilter(val)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {/* Results Area */}
      {isSearching && (
        <p role="status" className="text-sm text-muted-foreground">
          {searchStatus}
          {searchUpdate?.googleRateLimited && ' Google Books is rate-limited. Try again in a minute.'}
        </p>
      )}
      {catalogueError && <p role="alert">The full-text catalogue could not be loaded.</p>}
      {catalogueMatches.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-xl font-semibold">Read on Lamplit</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {catalogueMatches.map((book) => {
              const saved = shelf.some((entry) => entry.bookId === book.id);
              return (
                <Card key={book.id} className="flex flex-col motion-safe:transition-shadow hover:shadow-md focus-within:shadow-md">
                  <CardHeader>
                    <Link to={`/library/${book.id}`} onClick={saveWorkspaceScrollPosition} className="group block rounded-lg">
                      <div className="grid place-items-center rounded-lg bg-secondary/65 px-4 py-5">
                        <BookCover title={book.title} author={book.author} coverUrl={book.coverUrl} genre={book.genre} className="max-w-36" />
                      </div>
                      <CardTitle className="mt-3 group-hover:underline group-hover:underline-offset-4">{book.title}</CardTitle>
                    </Link>
                    <CardDescription>{book.author}</CardDescription>
                  </CardHeader>
                  {profile && (
                    <CardFooter className="mt-auto flex flex-col items-start gap-2">
                      <Button disabled={saved || addToShelfMutation.isPending} onClick={() => addToShelfMutation.mutate(book)}>
                        {saved ? <Check aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />}
                        {saved ? 'Added to My Books' : 'Add to My Books'}
                      </Button>
                      {addToShelfMutation.isError && addToShelfMutation.variables?.id === book.id && (
                        <p role="alert" className="text-sm text-destructive">Couldn’t add this book. Please try again.</p>
                      )}
                    </CardFooter>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {isSearching ? (
        searchPending && catalogueMatches.length === 0 && searchResults.length === 0 ? (
          <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <SkeletonBookCard key={idx} />
              ))}
            </div>
          </div>
        ) : searchUpdate?.allFailed && visibleSearchResults.length === 0 ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>Unable to reach book search providers right now. Please try again.</span>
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
        ) : !searchPending && visibleSearchResults.length === 0 ? (
          <Card>
            <CardContent className="space-y-3 py-10 text-center text-sm text-muted-foreground">
              <p>No online editions matched “{query}”{filter !== 'all' ? ' with these filters' : ''}.</p>
              {filter === 'all' ? (
                <p>Try a different title, author, or ISBN.</p>
              ) : (
                <Button type="button" variant="outline" size="sm" onClick={() => setFilter('all')}>
                  Clear availability filter
                </Button>
              )}
            </CardContent>
          </Card>
        ) : visibleSearchResults.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h3 className="text-xl font-semibold">Online Editions</h3>
              <p className="text-sm text-muted-foreground">{onlineResultsCount} found</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleSearchResults.map((book) => (
                <LibraryBookCard
                  key={book.id}
                  book={book}
                  onSelect={setSelectedBook}
                />
              ))}
            </div>
          </section>
        )
      ) : (
        <div className="space-y-8">
          <h3 className="text-xl font-semibold">Suggested Reading</h3>
          {SUGGESTED_CATEGORIES.map((category) => {
            const group = visibleSuggested.filter((b) => b.category === category);
            if (group.length === 0) return null;
            return (
              <div key={category} className="space-y-3">
                <h4 className="font-serif text-lg font-semibold">{category}</h4>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map((book, idx) => (
                    <LibraryBookCard
                      key={`${category}-${book.id}-${idx}`}
                      book={book}
                      onSelect={setSelectedBook}
                    />
                  ))}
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
            const modalBook = applyCachedEnrichment(selectedBook);
            const hasBorrowSource = modalBook.sources.some((s) =>
              s.availability === 'borrow' && getBookOfferUrl(s)
            );

            return (
              <>
                <DialogHeader>
                  <DialogTitle>{modalBook.title}</DialogTitle>
                  <DialogDescription>
                    by {modalBook.authors.join(', ')}
                    {modalBook.publishYear ? ` · ${modalBook.publishYear}` : ''}
                    {modalBook.isbn ? ` · ISBN ${modalBook.isbn}` : ''}
                  </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col sm:flex-row gap-5 pt-2">
                  <BookCover
                    title={modalBook.title}
                    author={modalBook.authors[0] ?? 'Unknown'}
                    coverUrl={modalBook.coverUrl}
                    isbn={modalBook.isbn}
                    isbns={modalBook.isbns}
                    coverCandidates={modalBook.coverCandidates}
                    className="w-32 shrink-0"
                  />
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap gap-2">
                      <AvailabilityBadge book={modalBook} />
                      <Badge variant="secondary">{modalBook.category}</Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground">
                      {modalBook.description.trim() ||
                        `by ${modalBook.authors.join(', ')}${
                          modalBook.publishYear ? ` · First published ${modalBook.publishYear}` : ''
                        }`}
                    </p>

                    {hasBorrowSource && (
                      <div className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50/90 px-3 py-2 text-xs text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-100">
                        <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Borrowing this title requires a free Open Library account. It is not a permanent free download.
                        </span>
                      </div>
                    )}

                  </div>
                </div>

                <div className="space-y-2 border-t pt-4">
                  <h4 className="text-sm font-semibold">Reading Sources</h4>
                  <ul className="space-y-2">
                    {modalBook.sources.map((source) => {
                      const url = getBookOfferUrl(source);
                      if (!url) return null;
                      return (
                        <li
                          key={`${source.provider}-${url}`}
                          className="flex items-center justify-between rounded-md border border-[color:var(--surface-border)] px-3 py-2 text-sm"
                        >
                          <div>
                            <span className="font-medium">{source.provider}</span>
                            <span className="ml-2 text-xs text-muted-foreground">{source.label}</span>
                          </div>
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            {getOfferLabel(source.availability)}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
