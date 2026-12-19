require('dotenv/config');
const { readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { createClient } = require('@supabase/supabase-js');

const editions = {
  1342: ['Pride and Prejudice', 'Jane Austen', 1813, 'Classic Literature'],
  132: ['The Art of War', 'Sun Tzu', -500, 'Strategy'],
  84: ['Frankenstein; or, The Modern Prometheus', 'Mary Shelley', 1818, 'Gothic'],
  98: ['A Tale of Two Cities', 'Charles Dickens', 1859, 'Historical Fiction'],
  11: ["Alice’s Adventures in Wonderland", 'Lewis Carroll', 1865, 'Fantasy'],
  1661: ['The Adventures of Sherlock Holmes', 'Arthur Conan Doyle', 1892, 'Mystery'],
  345: ['Dracula', 'Bram Stoker', 1897, 'Gothic'],
  1260: ['Jane Eyre', 'Charlotte Brontë', 1847, 'Classic Literature'],
  2680: ['Meditations', 'Marcus Aurelius', 180, 'Philosophy'],
  5200: ['The Metamorphosis', 'Franz Kafka', 1915, 'Classic Literature'],
  174: ['The Picture of Dorian Gray', 'Oscar Wilde', 1890, 'Gothic'],
  1400: ['Great Expectations', 'Charles Dickens', 1861, 'Classic Literature'],
  514: ['Little Women', 'Louisa May Alcott', 1868, 'Classic Literature'],
};

const ordinals = 'first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth';
const numberWords = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|(?:twenty|thirty|forty)(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?)';
const numberedHeading = new RegExp(
  String.raw`^(?:chapter|book|part)\s+(?:\d+|[ivxlcdm]+|${numberWords})(?:[.:—\-]\s*.*)?\.?\]?$`, 'i'
);
const ordinalBook = new RegExp(`^(?:THE )?(?:${ordinals}) BOOK$`, 'i');

function wordCount(text) {
  return text.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

function findHeading(line, id) {
  if (!line || /^\s/.test(line) || line.length > 120) return false;
  const title = line.trimEnd();
  if (id === '2680') return /^THE /.test(title) && ordinalBook.test(title);
  if (id === '1661') return /^[IVXLCDM]+\. [A-Z]/.test(title) && title === title.toUpperCase();
  if (id === '84' && /^Letter [1-4]$/.test(title)) return true;
  if (id === '345') return /^CHAPTER [IVXLCDM]+$/.test(title);
  if (id === '514' && /^PART /i.test(title)) return false;
  return numberedHeading.test(title) || ordinalBook.test(title) || /^[IVXLCDM]{1,12}\.?$/.test(title);
}

function parseText(text, id) {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const start = normalized.match(/^\*{3}\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*{3}\s*$/im);
  const end = normalized.match(/^\*{3}\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*{3}\s*$/im);
  if (!start || !end || end.index <= start.index) throw new Error('Missing Gutenberg text boundaries');

  const header = normalized.slice(0, start.index);
  if (/copyrighted|used by permission/i.test(header.split(/\n\n/)[0])) {
    throw new Error('Check the edition’s copyright status before importing');
  }

  const body = normalized.slice(start.index + start[0].length, end.index);
  const lines = body.split('\n');
  const headings = lines.flatMap((line, index) => findHeading(line, id) ? [index] : []);
  const hasChapters = headings.some((index) => /^chapter\s/i.test(lines[index]));
  const sections = headings.filter((index) =>
    !hasChapters || /^chapter\s/i.test(lines[index]) || (id === '84' && /^Letter /.test(lines[index]))
  );
  const chapters = sections.flatMap((lineIndex, index) => {
    let content = lines.slice(lineIndex + 1, sections[index + 1]).join('\n').trim();
    if (id === '514') content = content.replace(/^PART [12]\s*$/gm, '').trim();
    if (id === '2680') content = content.split(/^APPENDIX\s*$/m)[0].trim();
    if (id === '1342') {
      content = content.replace(/\[Illustration:[\s\S]*?\](?=\s*(?:\n|$))/g, '').trim();
    }
    if (id === '174' && index === 0) {
      const preface = lines.slice(0, lineIndex).join('\n').match(/^THE PREFACE\s*$[\s\S]*/m)?.[0].trim();
      if (preface) content = `${preface}\n\n${lines[lineIndex].trim()}\n\n${content}`;
    }
    // Consecutive headings with no body are usually a printed table of contents.
    if (!content || !wordCount(content)) return [];
    return [{ title: lines[lineIndex].trim().replace(/\]$/, ''), content }];
  });
  return {
    header,
    chapters: chapters.map((chapter, index) => ({ index, ...chapter })),
  };
}

async function downloadText(id) {
  const base = 'https://www.gutenberg.org';
  for (const url of [
    `${base}/cache/epub/${id}/pg${id}.txt`,
    `${base}/ebooks/${id}.txt.utf-8`,
  ]) {
    const response = await fetch(url, { signal: AbortSignal.timeout(45_000) });
    if (response.ok) return response.text();
    if (response.status !== 404) throw new Error(`Gutenberg returned HTTP ${response.status}`);
  }
  throw new Error('No plain-text edition found');
}

async function importEdition(client, book) {
  const { data: existing, error: lookupError } = await client.from('books')
    .select('id, cover_url').eq('source_url', book.source_url).is('external_id', null).limit(2);
  if (lookupError) throw lookupError;
  if (existing.length > 1) throw new Error('Multiple catalogue rows have the same Gutenberg source');

  const { data: category, error: categoryError } = await client.from('categories')
    .select('id').eq('slug', book.keywords[0]).maybeSingle();
  if (categoryError) throw categoryError;

  const { data, error } = await client.from('books').upsert({
    ...book,
    id: existing[0]?.id ?? book.id,
    category_id: category?.id ?? null,
    cover_url: existing[0]?.cover_url ?? null,
  }, { onConflict: 'id' }).select('id, chapter_count, word_count, is_readable').single();
  if (error) throw error;
  return data;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
  const ids = args.includes('--all') ? Object.keys(editions) : args.filter((arg) => !arg.startsWith('--'));
  if (!ids.length || ids.some((id) => !/^[1-9]\d{0,11}$/.test(id))) {
    throw new Error('Usage: node scripts/import-gutenberg.js <id ... | --all> [--dry-run] [--year=1813] [--genre=Classics]');
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!dryRun && (!url || !key)) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or use --dry-run.');
  const client = dryRun ? null : createClient(url, key, { auth: { persistSession: false } });
  const payloads = [];
  const report = [];
  for (const id of ids) {
    try {
      const local = option('text-dir');
      const text = local ? await readFile(join(local, `${id}.txt`), 'utf8') : await downloadText(id);
      if (!editions[id] && !dryRun) {
        const catalogue = await fetch(`https://www.gutenberg.org/ebooks/${id}`, { signal: AbortSignal.timeout(30_000) });
        if (!catalogue.ok || !/Public domain in the USA/i.test(await catalogue.text())) {
          throw new Error('Could not verify the edition is public domain on Project Gutenberg');
        }
      }
      const { header, chapters } = parseText(text, id);
      const field = (name) => header.match(new RegExp(`^${name}:\\s*([^\\n]+)`, 'im'))?.[1].trim();
      const [title, author, defaultYear, defaultGenre] = editions[id] ?? [field('Title'), field('Author')];
      const genre = option('genre') ?? defaultGenre ?? 'Classic Literature';
      const year = option('year') === undefined ? defaultYear ?? null : Number(option('year'));
      if (!title || !author || !chapters.length || (year !== null && !Number.isInteger(year))) {
        throw new Error('Missing title, author, chapter boundaries, or a valid publication year');
      }
      const category = { Strategy: 'strategy', Philosophy: 'philosophy', Gothic: 'science-fiction' }[genre] ?? 'classics';
      const book = {
        id: `67757465-6e62-4572-8000-${id.padStart(12, '0')}`,
        title, author, genre,
        publication_year: year,
        license: 'Public Domain',
        content_text: '',
        chapters,
        keywords: [category, genre],
        source_url: `https://www.gutenberg.org/ebooks/${id}`,
      };
      const words = chapters.reduce((total, chapter) => total + wordCount(chapter.content), 0);
      const result = {
        gutenbergId: id, title, chapters: chapters.length, words,
        first: chapters[0].title, last: chapters.at(-1).title,
        readable: chapters.length >= 5 && words >= 20_000,
        ...(client ? { saved: await importEdition(client, book) } : {}),
      };
      report.push(result);
      payloads.push(book);
    } catch (error) {
      report.push({ gutenbergId: id, error: error.message });
      process.exitCode = 1;
    }
  }
  if (option('output')) await writeFile(option('output'), JSON.stringify(payloads));
  console.table(report);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
