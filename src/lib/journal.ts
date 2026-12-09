// Journal page logic: fixed-size pages where text that doesn't fit flows onto
// the next page, like writing in a real notebook. Measuring "does it fit" needs
// the DOM, so it is passed in as `fits`; everything here stays pure and testable.

import type { JournalPage } from './types';

export type Fits = (text: string) => boolean;

/**
 * Split text into the longest head that fits on a page and the rest. Breaks at
 * the last space or line break when there is one, like word wrap; a single
 * word too long for a page is broken mid-word. `tailStart` is where the tail
 * begins in the original text (the space at the break is dropped).
 */
export function splitToFit(text: string, fits: Fits): { head: string; tail: string; tailStart: number } {
  if (fits(text)) return { head: text, tail: '', tailStart: text.length };
  let lo = 0; // longest prefix known to fit
  let hi = text.length; // known not to fit
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (fits(text.slice(0, mid))) lo = mid;
    else hi = mid;
  }
  const isBreak = (i: number) => text[i] === ' ' || text[i] === '\n';
  let cut = Math.max(1, lo); // always make progress
  if (!isBreak(cut)) {
    // Mid-word: go back to the last space or line break, if there is one.
    const lastBreak = Math.max(text.lastIndexOf(' ', cut - 1), text.lastIndexOf('\n', cut - 1));
    if (lastBreak > 0) cut = lastBreak;
  }
  const dropped = isBreak(cut) ? 1 : 0;
  return { head: text.slice(0, cut), tail: text.slice(cut + dropped), tailStart: cut + dropped };
}

let n = 0;
export const newPage = (text = ''): JournalPage => ({ id: `page_${Date.now().toString(36)}_${(n++).toString(36)}`, text });

/**
 * Push overflow forward from `from`, page by page, creating pages as needed.
 * Text carried onto a page that already has writing goes before it, on its own
 * line. Also tracks where the caret ends up. Text never moves backwards: like
 * a notebook, deleting on one page doesn't pull up the next page's writing.
 */
export function reflow(
  pages: JournalPage[],
  from: number,
  fits: Fits,
  caret?: { page: number; pos: number },
): { pages: JournalPage[]; caret?: { page: number; pos: number } } {
  const out = pages.map((p) => ({ ...p }));
  let c = caret ? { ...caret } : undefined;
  for (let i = from; i < out.length; i++) {
    if (fits(out[i].text)) break;
    const { head, tail, tailStart } = splitToFit(out[i].text, fits);
    out[i].text = head;
    if (i + 1 >= out.length) out.push(newPage());
    const next = out[i + 1];
    const added = next.text ? tail.length + 1 : tail.length;
    next.text = next.text ? `${tail}\n${next.text}` : tail;
    if (c && c.page === i && c.pos > head.length) c = { page: i + 1, pos: Math.max(0, c.pos - tailStart) };
    else if (c && c.page === i + 1) c = { page: i + 1, pos: c.pos + added };
  }
  return { pages: out, caret: c };
}

/** Re-fit every page (e.g. on a narrower screen), keeping all the text. */
export function normalize(pages: JournalPage[], fits: Fits): JournalPage[] {
  let out = pages;
  for (let i = 0; i < out.length; i++) if (!fits(out[i].text)) out = reflow(out, i, fits).pages;
  return out;
}

/** Bookmarked pages in book order, for the bookmark list. */
export function bookmarks(pages: JournalPage[]): { index: number; label: string }[] {
  return pages.flatMap((p, index) => (p.bookmark ? [{ index, label: p.bookmark }] : []));
}

/** Pages shown: the saved ones plus one blank page to write on next. */
export function withBlank(pages: JournalPage[], blankId = 'page_blank'): JournalPage[] {
  if (pages.length > 0 && !pages[pages.length - 1].text.trim() && !pages[pages.length - 1].bookmark) return pages;
  return [...pages, { id: blankId, text: '' }];
}

/** First page of the spread (or the single page) that contains `index`. */
export function spreadStart(index: number, spread: boolean): number {
  return spread ? index - (index % 2) : index;
}
