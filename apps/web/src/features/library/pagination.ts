import type { BookChapter } from '@/types/domain';

export interface BookPage {
  pageIndex: number;
  chapterIndex: number;
  chapterTitle: string;
  content: string;
}

export interface PaginationOptions {
  fontSize: number;
  lineHeight: number;
  pageWidth: number;
  pageHeight: number;
}

/**
 * Paginates book chapters into fixed-size pages tuned to the current page box
 * and reader typography settings so pages recompute cleanly on resize or font change.
 */
export function paginateChapters(
  chapters: BookChapter[],
  options: PaginationOptions
): BookPage[] {
  const usableWidth = Math.max(240, options.pageWidth - 48);
  const usableHeight = Math.max(240, options.pageHeight - 84);
  const linePx = Math.max(18, options.fontSize * options.lineHeight);
  const avgCharPx = Math.max(7, options.fontSize * 0.52);

  const linesPerPage = Math.max(5, Math.floor(usableHeight / linePx));
  const charsPerLine = Math.max(26, Math.floor(usableWidth / avgCharPx));
  const targetCharsPerPage = Math.max(180, Math.floor(linesPerPage * charsPerLine * 0.85));

  const pages: BookPage[] = [];

  for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
    const ch = chapters[cIdx];
    const paragraphs = ch.content.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    if (paragraphs.length === 0) {
      pages.push({
        pageIndex: pages.length,
        chapterIndex: cIdx,
        chapterTitle: ch.title,
        content: '',
      });
      continue;
    }

    let buffer = '';
    for (const para of paragraphs) {
      const words = para.split(/\s+/);
      for (const word of words) {
        const candidate = buffer ? `${buffer} ${word}` : word;
        if (candidate.length > targetCharsPerPage && buffer.length > 0) {
          pages.push({
            pageIndex: pages.length,
            chapterIndex: cIdx,
            chapterTitle: ch.title,
            content: buffer,
          });
          buffer = word;
        } else {
          buffer = candidate;
        }
      }
      if (buffer) {
        buffer += '\n\n';
      }
    }

    if (buffer.trim()) {
      pages.push({
        pageIndex: pages.length,
        chapterIndex: cIdx,
        chapterTitle: ch.title,
        content: buffer.trim(),
      });
    }
  }

  return pages.length > 0
    ? pages
    : [{ pageIndex: 0, chapterIndex: 0, chapterTitle: 'Page 1', content: '' }];
}
