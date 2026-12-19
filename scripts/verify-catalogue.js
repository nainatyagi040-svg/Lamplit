require('dotenv/config');
const { createClient } = require('@supabase/supabase-js');

const minimumReadableBooks = 12;
const pageSize = 500;
const reportColumns = 'id, title, author, chapter_count, word_count, page_count';

async function readRows(client, relation, columns) {
  const rows = [];
  for (;;) {
    const { data, error } = await client.from(relation)
      .select(columns)
      .order('id')
      .range(rows.length, rows.length + pageSize - 1);
    if (error) throw new Error(`${relation}: ${error.message}`);
    if (data.length === 0) return rows;
    rows.push(...data);
  }
}

async function main() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.');

  const client = createClient(url, key, { auth: { persistSession: false } });
  const [books, nonReadable] = await Promise.all([
    readRows(client, 'books', `${reportColumns}, is_readable`),
    readRows(client, 'catalogue_readability_report', `${reportColumns}, source_url`),
  ]);

  console.log('Catalogue books');
  console.table(books);
  console.log('Non-readable books from catalogue_readability_report');
  if (nonReadable.length > 0) console.table(nonReadable);
  else console.log('None');

  const readableCount = books.filter(({ is_readable }) => is_readable).length;
  console.log(`${readableCount} of ${books.length} books are readable.`);
  if (readableCount < minimumReadableBooks) {
    throw new Error(`Expected at least ${minimumReadableBooks} readable books.`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
