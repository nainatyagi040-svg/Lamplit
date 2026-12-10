import { getSupabaseAdmin } from '../lib/supabaseAdmin.js';
import { splitIntoChapters } from '../routes/admin.js';

interface ImportCandidate {
  title: string;
  author: string;
  description: string;
  categorySlug: string;
  sourceUrl: string;
  license: string;
  keywords: string[];
  contentText: string;
}

const PUBLIC_DOMAIN_CANDIDATES: ImportCandidate[] = [
  {
    title: 'The Republic (Book I Excerpt)',
    author: 'Plato',
    description: 'Socratic dialogue concerning justice, order, and the examined life.',
    categorySlug: 'philosophy',
    sourceUrl: 'https://www.gutenberg.org/ebooks/1497',
    license: 'Public Domain',
    keywords: ['philosophy', 'ethics', 'justice', 'plato'],
    contentText: `Chapter 1 — Descent to the Piraeus
I went down yesterday to the Piraeus with Glaucon the son of Ariston, that I might offer up my prayers to the goddess; and also because I wanted to see in what manner they would celebrate the festival, which was a new thing.

Chapter 2 — Cephalus on Age and Justice
When we arrived at the house of Polemarchus, we found Lysias and Euthydemus, the brothers of Polemarchus, and Thrasymachus the Chalcedonian, Charmantides the Paeanian, and Cleitophon the son of Aristonymus. There too was Cephalus the father of Polemarchus, whom I had not seen for a long time, and I thought him very much aged.`,
  },
];

async function main() {
  const gutenbergIdArg = process.argv[2];
  const supabase = getSupabaseAdmin();

  if (gutenbergIdArg) {
    console.log(`[import:books] Fetching Gutendex metadata for Gutenberg ID ${gutenbergIdArg}...`);
    const res = await fetch(`https://gutendex.com/books/${encodeURIComponent(gutenbergIdArg)}`);
    if (!res.ok) {
      throw new Error(`Gutendex fetch failed with status ${res.status}`);
    }
    const bookMeta = (await res.json()) as {
      title: string;
      authors?: Array<{ name: string }>;
      formats?: Record<string, string>;
      subjects?: string[];
    };
    const textUrl =
      bookMeta.formats?.['text/plain; charset=utf-8'] ||
      bookMeta.formats?.['text/plain; charset=us-ascii'] ||
      bookMeta.formats?.['text/plain'];

    if (!textUrl) {
      throw new Error('No plain-text format available for this Gutenberg book.');
    }

    const textRes = await fetch(textUrl);
    const rawText = (await textRes.text()).slice(0, 30000);
    const chapters = splitIntoChapters(rawText);

    if (!supabase) {
      console.log('[import:books] Mock mode active. Preview of parsed book:', {
        title: bookMeta.title,
        author: bookMeta.authors?.[0]?.name ?? 'Unknown',
        chapterCount: chapters.length,
      });
      return;
    }

    const { error } = await supabase.from('books').insert({
      title: bookMeta.title,
      author: bookMeta.authors?.[0]?.name ?? 'Unknown',
      description: (bookMeta.subjects ?? []).slice(0, 3).join(', '),
      content_text: rawText,
      chapters,
      page_count: Math.max(1, Math.ceil(rawText.length / 1500)),
      keywords: (bookMeta.subjects ?? []).slice(0, 5),
      source_url: `https://www.gutenberg.org/ebooks/${gutenbergIdArg}`,
      license: 'Public Domain',
      is_student_resource: false,
    });

    if (error) throw error;
    console.log(`[import:books] Imported "${bookMeta.title}" into Supabase.`);
    return;
  }

  // Offline-safe built-in public-domain candidate import
  for (const item of PUBLIC_DOMAIN_CANDIDATES) {
    const chapters = splitIntoChapters(item.contentText);
    if (!supabase) {
      console.log(`[import:books] (mock mode) Validated candidate "${item.title}" (${chapters.length} chapters).`);
    } else {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', item.categorySlug)
        .maybeSingle();

      const { error } = await supabase.from('books').insert({
        title: item.title,
        author: item.author,
        description: item.description,
        category_id: cat?.id ?? null,
        content_text: item.contentText,
        chapters,
        page_count: Math.max(1, Math.ceil(item.contentText.length / 1500)),
        keywords: item.keywords,
        source_url: item.sourceUrl,
        license: item.license,
        is_student_resource: false,
      });
      if (error) throw error;
      console.log(`[import:books] Inserted "${item.title}" into Supabase.`);
    }
  }
}

main().catch((err) => {
  console.error('[import:books] Error:', err);
  process.exit(1);
});
