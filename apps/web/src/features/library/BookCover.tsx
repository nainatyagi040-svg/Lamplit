import { cn } from '@/lib/utils';

interface BookCoverProps {
  title: string;
  author: string;
  coverUrl: string | null;
  className?: string;
}

export function BookCover({ title, author, coverUrl, className }: BookCoverProps) {
  if (coverUrl) {
    return (
      <img
        src={coverUrl}
        alt={`Cover of ${title}`}
        loading="lazy"
        decoding="async"
        className={cn('w-full aspect-[3/4] object-cover rounded-lg border bg-muted shadow-sm', className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'w-full aspect-[3/4] rounded-lg border border-border bg-secondary text-secondary-foreground p-4 flex flex-col justify-between shadow-sm relative overflow-hidden',
        className
      )}
    >
      <div className="absolute inset-y-0 left-0 w-1.5 bg-primary/30" aria-hidden="true" />
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground pl-1.5">
        Lamplit
      </span>
      <div className="space-y-1 pl-1.5">
        <p className="font-serif text-sm font-semibold leading-snug line-clamp-4">{title}</p>
        <p className="text-xs text-muted-foreground truncate">{author}</p>
      </div>
    </div>
  );
}
