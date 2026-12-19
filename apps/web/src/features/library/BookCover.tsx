import { useEffect, useMemo, useRef, useState } from 'react';
import { cleanIsbnList, isKnownPlaceholderCoverUrl } from '@/lib/librarySearch';
import { cn } from '@/lib/utils';

interface BookCoverProps {
  title: string;
  author: string;
  coverUrl: string | null;
  genre?: string;
  isbn?: string | null;
  isbns?: string[];
  coverCandidates?: string[];
  onNeedLazyCover?: () => void;
  className?: string;
}

export function resolveBookCoverUrl(coverUrl: string | null, isbn?: string | null): string | null {
  if (coverUrl && !isKnownPlaceholderCoverUrl(coverUrl)) return coverUrl;
  if (isbn?.trim()) {
    const clean = cleanIsbnList([isbn], 1)[0] ?? isbn.trim();
    return `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(clean)}-L.jpg?default=false`;
  }
  return null;
}

export function BookCover({
  title,
  author,
  coverUrl,
  genre,
  isbn,
  isbns,
  coverCandidates,
  onNeedLazyCover,
  className,
}: BookCoverProps) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const lazyRequestedForKeyRef = useRef<string | null>(null);

  const candidates = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    const push = (url?: string | null) => {
      if (!url || isKnownPlaceholderCoverUrl(url)) return;
      const normalized = url.trim().replace(/^http:\/\//i, 'https://');
      if (!seen.has(normalized)) {
        seen.add(normalized);
        ordered.push(normalized);
      }
    };

    for (const url of coverCandidates ?? []) {
      push(url);
    }
    push(coverUrl);

    const allIsbns = cleanIsbnList([...(isbns ?? []), isbn], 3);
    for (const code of allIsbns) {
      push(`https://covers.openlibrary.org/b/isbn/${encodeURIComponent(code)}-L.jpg?default=false`);
    }

    return ordered;
  }, [coverCandidates, coverUrl, isbn, isbns]);

  const activeUrl = useMemo(
    () => candidates.find((url) => !failedUrls.includes(url)) ?? null,
    [candidates, failedUrls]
  );

  const bookSignature = `${title}::${author}::${isbn ?? ''}`;

  useEffect(() => {
    if (!activeUrl && onNeedLazyCover && lazyRequestedForKeyRef.current !== bookSignature) {
      lazyRequestedForKeyRef.current = bookSignature;
      onNeedLazyCover();
    }
  }, [activeUrl, bookSignature, onNeedLazyCover]);

  const markFailed = (url: string) => {
    setLoadedUrl((prev) => (prev === url ? null : prev));
    setFailedUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  const frameClasses = cn(
    'w-full aspect-[2/3] rounded-[6px] border border-oat/80 relative overflow-hidden shadow-espresso transition-transform duration-300 ease-out hover:-translate-y-1 hover:[transform:perspective(650px)_rotateY(-5deg)_translateY(-4px)]',
    className
  );

  if (activeUrl) {
    const isLoaded = loadedUrl === activeUrl;
    return (
      <div className={cn(frameClasses, 'bg-latte dark:bg-card')}>
        {!isLoaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 animate-pulse bg-gradient-to-br from-latte via-oat/60 to-latte dark:from-muted/40 dark:via-muted/20 dark:to-muted/40"
          />
        )}
        <img
          key={activeUrl}
          src={activeUrl}
          alt={`Cover of ${title}`}
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth < 60 || img.naturalHeight < 60) {
              markFailed(activeUrl);
              return;
            }
            setLoadedUrl(activeUrl);
          }}
          onError={() => markFailed(activeUrl)}
          className="relative z-[1] w-full h-full object-cover"
        />
        {/* Subtle left book-spine shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-[2] w-3 bg-gradient-to-r from-espresso/30 to-transparent"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        frameClasses,
        'bg-gradient-to-br text-white p-4 flex flex-col justify-end',
        {
          'from-indigo-700 to-slate-950': genre === 'Gothic',
          'from-emerald-800 to-slate-950': genre === 'Philosophy',
          'from-stone-600 to-stone-950': genre === 'Strategy',
          'from-fuchsia-800 to-indigo-950': genre === 'Fantasy',
          'from-sky-800 to-slate-950': genre === 'Mystery',
          'from-amber-800 to-rose-950': !genre || !['Gothic', 'Philosophy', 'Strategy', 'Fantasy', 'Mystery'].includes(genre),
        }
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-espresso/20 to-transparent"
      />
      <div className="space-y-1">
        <p className="font-serif text-sm font-semibold leading-snug line-clamp-4">{title}</p>
        <p className="truncate text-xs text-white/80">{author}</p>
      </div>
    </div>
  );
}
