// Keep retained quotes at their original indices for existing localStorage entries.
export const FOOTER_QUOTES = [
  {
    text: 'A reader lives a thousand lives before he dies.',
    author: 'George R. R. Martin', // A Dance with Dragons
  },
  {
    text: 'Books are a uniquely portable magic.',
    author: 'Stephen King', // On Writing
  },
  {
    text: 'I have always imagined that Paradise will be a kind of library.',
    author: 'Jorge Luis Borges', // “Poem about Gifts,” translated by Harold Morland
  },
  {
    text: 'Reading is to the mind what exercise is to the body.',
    author: 'Joseph Addison', // The Tatler, No. 147
  },
  {
    text: 'A book must be the axe for the frozen sea inside us.',
    author: 'Franz Kafka', // Letter to Oskar Pollak, 1904, translated by Richard and Clara Winston
  },
  {
    text: 'There is no Frigate like a Book to take us Lands away',
    author: 'Emily Dickinson', // “There is no Frigate like a Book”
  },
  {
    text: 'I declare, after all, there is no enjoyment like reading!',
    author: 'Jane Austen', // Pride and Prejudice
  },
  {
    text: 'A good book is the precious life-blood of a master spirit.',
    author: 'John Milton', // Areopagitica
  },
  {
    text: 'She is too fond of books, and it has turned her brain.',
    author: 'Louisa May Alcott', // Work: A Story of Experience
  },
  {
    text: 'I cannot live without books.',
    author: 'Thomas Jefferson', // Letter to John Adams, June 10, 1815
  },
  {
    text: 'Some books are to be tasted, others to be swallowed, and some few to be chewed and digested.',
    author: 'Francis Bacon', // “Of Studies”
  },
  {
    text: 'Reading maketh a full man.',
    author: 'Francis Bacon', // “Of Studies”
  },
  {
    text: 'How many a man has dated a new era in his life from the reading of a book.',
    author: 'Henry David Thoreau', // Walden, “Reading”
  },
  {
    text: 'Books are the treasured wealth of the world.',
    author: 'Henry David Thoreau', // Walden, “Reading”
  },
  {
    text: 'One must be an inventor to read well.',
    author: 'Ralph Waldo Emerson', // “The American Scholar”
  },
  {
    text: 'Books are the best of things, well used; abused, among the worst.',
    author: 'Ralph Waldo Emerson', // “The American Scholar”
  },
  {
    text: 'The words of my book nothing, the life of it everything;',
    author: 'Walt Whitman', // “Shut Not Your Doors to Me Proud Libraries”
  },
  {
    text: 'My library was dukedom large enough.',
    author: 'William Shakespeare', // The Tempest, Act 1, Scene 2
  },
  {
    text: 'There is no such thing as a moral or an immoral book.',
    author: 'Oscar Wilde', // The Picture of Dorian Gray, preface
  },
  {
    text: 'Much have I traveled in the realms of gold, and many goodly states and kingdoms seen.',
    author: 'John Keats', // “On First Looking into Chapman’s Homer”
  },
  {
    text: 'There are good books for the hour, and good ones for all time.',
    author: 'John Ruskin', // Sesame and Lilies
  },
  {
    text: 'There are twenty or thirty volumes that I have read over and over again.',
    author: 'William Hazlitt', // “On Reading Old Books”
  },
  {
    text: 'Do not dictate to your author; try to become him.',
    author: 'Virginia Woolf', // “How Should One Read a Book?”
  },
  {
    text: 'They kept alive my fancy, and my hope of something beyond that place and time.',
    author: 'Charles Dickens', // David Copperfield, Chapter IV
  },
  {
    text: 'With Bewick on my knee, I was then happy: happy at least in my way.',
    author: 'Charlotte Brontë', // Jane Eyre, Chapter I
  },
  {
    text: 'What is the use of a book … without pictures or conversations?',
    author: 'Lewis Carroll', // Alice’s Adventures in Wonderland, Chapter I
  },
  {
    text: 'I never travel without books, either in peace or war.',
    author: 'Michel de Montaigne', // “Of Three Commerces,” translated by Charles Cotton
  },
  {
    text: 'I read them over and over again with unabated interest.',
    author: 'Frederick Douglass', // Narrative of the Life of Frederick Douglass, Chapter VII
  },
  {
    text: 'A library is a growing organism.',
    author: 'S. R. Ranganathan', // The Five Laws of Library Science
  },
  {
    text: 'Dreams, books, are each a world; and books, we know, are a substantial world, both pure and good.',
    author: 'William Wordsworth', // “Personal Talk”
  },
];

const LAST_QUOTE_KEY = 'lamplit_last_quote_idx';
let lastQuoteIndex;
let pageQuote;

/**
 * Picks one random quote on each page load while avoiding repeating the previous quote.
 */
export function pickRandomQuote() {
  if (typeof window === 'undefined') {
    return FOOTER_QUOTES[0];
  }
  let previousIndex = lastQuoteIndex;
  try {
    const storedIndex = window.localStorage.getItem(LAST_QUOTE_KEY);
    if (previousIndex === undefined && storedIndex !== null) previousIndex = Number(storedIndex);
  } catch {
    // Storage can be blocked even for reads. Use the last in-memory choice if available.
  }

  const candidates = FOOTER_QUOTES.filter((_, index) => index !== previousIndex);
  const quote = candidates[Math.floor(Math.random() * candidates.length)];
  lastQuoteIndex = FOOTER_QUOTES.indexOf(quote);

  try {
    window.localStorage.setItem(LAST_QUOTE_KEY, String(lastQuoteIndex));
  } catch {
    // The quote can still be displayed without a persisted index.
  }

  return quote;
}

export function getPageQuote() {
  // The module lives for the page load, including StrictMode checks and footer remounts.
  return pageQuote ??= pickRandomQuote();
}
