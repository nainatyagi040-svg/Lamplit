import { useState } from 'react';
import { cn } from '@/lib/utils';

interface BookCoverProps {
  title: string;
  author: string;
  coverUrl: string | null;
  isbn?: string | null;
  className?: string;
}

export function resolveBookCoverUrl(coverUrl: string | null, isbn?: string | null): string | null {
  if (coverUrl) return coverUrl;
  if (isbn?.trim()) {
    return `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn.trim())}-L.jpg?default=false`;
  }
  return null;
}

export function BookCover({ title, author, coverUrl, isbn, className }: BookCoverProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const resolvedUrl = resolveBookCoverUrl(coverUrl, isbn);

  const frameClasses = cn(
    'w-full aspect-[2/3] rounded-[6px] border border-oat/80 relative overflow-hidden shadow-espresso transition-transform duration-300 ease-out hover:-translate-y-1 hover:[transform:perspective(650px)_rotateY(-5deg)_translateY(-4px)]',
    className
  );

  if (resolvedUrl && !imageFailed) {
    return (
      <div className={cn(frameClasses, 'bg-latte')}>
        <img
          src={resolvedUrl}
          alt={`Cover of ${title}`}
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
          className="w-full h-full object-cover"
        />
        {/* Subtle left book-spine shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-espresso/30 to-transparent"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        frameClasses,
        'bg-secondary text-secondary-foreground p-4 flex flex-col justify-between'
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-espresso/20 to-transparent"
      />
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground pl-2">
        Lamplit
      </span>
      <div className="space-y-1 pl-2">
        <p className="font-serif text-sm font-semibold leading-snug line-clamp-4">{title}</p>
        <p className="text-xs text-muted-foreground truncate">{author}</p>
      </div>
    </div>
  );
}
