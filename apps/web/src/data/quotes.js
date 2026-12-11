export const FOOTER_QUOTES = [
  {
    text: 'A reader lives a thousand lives before he dies.',
    author: 'George R.R. Martin',
  },
  {
    text: 'Books are a uniquely portable magic.',
    author: 'Stephen King',
  },
  {
    text: 'I have always imagined that Paradise will be a kind of library.',
    author: 'Jorge Luis Borges',
  },
  {
    text: 'Reading is to the mind what exercise is to the body.',
    author: 'Joseph Addison',
  },
  {
    text: 'A book must be the axe for the frozen sea within us.',
    author: 'Franz Kafka',
  },
  {
    text: 'Whenever you read a good book, somewhere in the world a door opens to allow in more light.',
    author: 'Vera Nazarian',
  },
  {
    text: 'Reading gives us someplace to go when we have to stay where we are.',
    author: 'Mason Cooley',
  },
  {
    text: 'Think before you speak. Read before you think.',
    author: 'Fran Lebowitz',
  },
  {
    text: 'Today a reader, tomorrow a leader.',
    author: 'Margaret Fuller',
  },
  {
    text: 'So many books, so little time.',
    author: 'Frank Zappa',
  },
];

const LAST_QUOTE_KEY = 'lamplit_last_quote_idx';

/**
 * Picks one random quote on each page load while avoiding repeating the previous quote.
 */
export function pickRandomQuote() {
  if (typeof window === 'undefined') {
    return FOOTER_QUOTES[0];
  }
  const prevRaw = window.localStorage.getItem(LAST_QUOTE_KEY);
  const prevIdx = prevRaw !== null ? Number(prevRaw) : -1;

  const candidates = FOOTER_QUOTES.map((_, idx) => idx).filter((idx) => idx !== prevIdx);
  const chosenIdx = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;

  try {
    window.localStorage.setItem(LAST_QUOTE_KEY, String(chosenIdx));
  } catch {
    // ignore storage errors
  }

  return FOOTER_QUOTES[chosenIdx];
}
