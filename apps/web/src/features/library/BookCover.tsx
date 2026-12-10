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
        className={cn('w-full aspect-[3/4] object-cover rounded-md border bg-muted', className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'w-full aspect-[3/4] rounded-md border bg-secondary text-secondary-foreground p-4 flex flex-col justify-between',
        className
      )}
    >
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Lamplit</span>
      <div className="space-y-1">
        <p className="font-serif text-sm font-semibold leading-snug line-clamp-4">{title}</p>
        <p className="text-xs text-muted-foreground truncate">{author}</p>
      </div>
    </div>
  );
}
