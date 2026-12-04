// Scrolls to the passage behind a full-text ("In text") search result.
//
// Pagefind reports which page matched and an excerpt, but not where on the page
// the excerpt is. We look for the stretch of page text that shares the most words
// with the excerpt, which tolerates the places (math, mostly) where the indexed
// text and the rendered text differ.

export interface JumpTarget {
  path: string;
  /** Normalized words of the search excerpt */
  words: string[];
  /** The subset of `words` that matched the query */
  terms: string[];
}

const STORAGE_KEY = 'text-jump';
const HIGHLIGHT_NAME = 'search-match';
const HIGHLIGHT_MS = 5000;

const normalize = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const tokenize = (text: string) => text.split(/\s+/).map(normalize).filter(Boolean);
const pagePath = (url: string) =>
  new URL(url, window.location.href).pathname.replace(/(\/index)?(\.html)?\/?$/, '');

export function makeJumpTarget(url: string, excerptHTML: string): JumpTarget {
  const doc = new DOMParser().parseFromString(excerptHTML, 'text/html');
  return {
    path: pagePath(url),
    words: tokenize(doc.body.textContent ?? ''),
    terms: [...doc.querySelectorAll('mark')].flatMap(m => tokenize(m.textContent ?? '')),
  };
}

/** Navigates to a search result, or just scrolls if it is on the current page. */
export function goToText(url: string, target: JumpTarget) {
  if (target.path === pagePath(window.location.href)) {
    requestAnimationFrame(() => scrollToPassage(target));
    return;
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(target));
  window.location.href = url;
}

/** Call on page load to finish a jump started on another page. */
export async function resumeTextJump() {
  const stored = sessionStorage.getItem(STORAGE_KEY);
  if (!stored) return;
  sessionStorage.removeItem(STORAGE_KEY);
  const target = JSON.parse(stored) as JumpTarget;
  if (target.path !== pagePath(window.location.href)) return;
  // Wait for images and fonts so the layout doesn't shift after scrolling.
  if (document.readyState !== 'complete') {
    await new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
  }
  await document.fonts.ready;
  scrollToPassage(target);
}

/** The visible words of the chapter, each with its position in the DOM. */
function pageWords() {
  const words: Array<{ word: string; node: Text; start: number; end: number }> = [];
  const root = document.querySelector('.content');
  if (!root) return words;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (!parent || parent.closest('script, style, .katex-mathml, [data-pagefind-ignore]')) continue;
    if (parent.checkVisibility && !parent.checkVisibility({ visibilityProperty: true })) continue;
    for (const match of node.data.matchAll(/\S+/g)) {
      const word = normalize(match[0]);
      if (word) words.push({ word, node, start: match.index, end: match.index + match[0].length });
    }
  }
  return words;
}

function scrollToPassage({ words, terms }: JumpTarget) {
  const page = pageWords();
  const wanted = new Set(words);
  const termSet = new Set(terms);
  const size = Math.max(words.length, 1);

  // Slide an excerpt-sized window over the page; score by distinct shared words.
  const counts = new Map<string, number>();
  let score = 0, termCount = 0, bestScore = 0, bestEnd = -1;
  const update = (word: string, delta: 1 | -1) => {
    if (termSet.has(word)) termCount += delta;
    if (!wanted.has(word)) return;
    const before = counts.get(word) ?? 0;
    counts.set(word, before + delta);
    if (before === 0) score++;
    else if (before + delta === 0) score--;
  };
  page.forEach(({ word }, i) => {
    update(word, 1);
    if (i >= size) update(page[i - size].word, -1);
    if (termCount > 0 && score > bestScore) { bestScore = score; bestEnd = i; }
  });
  if (bestEnd < 0) return;

  const ranges = page
    .slice(Math.max(0, bestEnd - size + 1), bestEnd + 1)
    .filter(w => termSet.has(w.word))
    .map(({ node, start, end }) => {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      return range;
    });
  if (!ranges.length) return;

  const { top } = ranges[0].getBoundingClientRect();
  window.scrollTo({ top: window.scrollY + top - window.innerHeight / 3, behavior: 'instant' });

  // CSS Custom Highlight API: marks the words without modifying the DOM.
  if (!window.CSS?.highlights) return;
  const highlight = new Highlight(...ranges);
  CSS.highlights.set(HIGHLIGHT_NAME, highlight);
  setTimeout(() => {
    if (CSS.highlights.get(HIGHLIGHT_NAME) === highlight) CSS.highlights.delete(HIGHLIGHT_NAME);
  }, HIGHLIGHT_MS);
}
