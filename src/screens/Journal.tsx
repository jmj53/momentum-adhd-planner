import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type TouchEvent } from 'react';
import { Icon } from '../components/Icon';
import { bookmarks, newPage, normalize, reflow, spreadStart, withBlank, type Fits } from '../lib/journal';
import type { JournalPage } from '../lib/types';
import { useStore } from '../store';

const SPREAD_QUERY = '(min-width: 900px)';
// Research: transitions of 200 to 400 ms; anything longer starts to feel like waiting.
const FLIP_MS = 380;
const POS_KEY = 'momentum.journalPage';

function useMedia(query: string): boolean {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false);
  const [m, setM] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}

/** True when animation should be skipped: the in-app Motion setting wins, otherwise the device setting. */
export const reducedMotion = () => {
  const pref = document.documentElement.dataset.motion;
  if (pref === 'reduce') return true;
  if (pref === 'full') return false;
  return !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

function savedPosition(): number | null {
  try {
    const v = Number(localStorage.getItem(POS_KEY));
    return Number.isInteger(v) && v >= 0 && localStorage.getItem(POS_KEY) !== null ? v : null;
  } catch {
    return null;
  }
}

/** Last page with writing on it, so the journal opens where you left off. */
function lastWritten(pages: JournalPage[]): number {
  for (let i = pages.length - 1; i >= 0; i--) if (pages[i].text.trim()) return i;
  return 0;
}

type Flip = { dir: 'next' | 'prev'; from: number; to: number };

/**
 * A private journal that looks and behaves like a paper notebook: lined,
 * fixed-size pages; writing that doesn't fit continues on the next page; pages
 * turn with a curl; bookmarks with a label. Nothing here is ever sent to the
 * assistant. Dates are written by hand, like a real journal.
 */
export function Journal() {
  const { state, dispatch } = useStore();
  const spread = useMedia(SPREAD_QUERY);
  const per = spread ? 2 : 1;
  const pages = withBlank(state.journal);
  const [index, setIndexState] = useState(() => savedPosition() ?? lastWritten(state.journal));
  const start = spreadStart(Math.min(index, pages.length - 1), spread);
  const [flip, setFlip] = useState<Flip | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const measureRef = useRef<HTMLTextAreaElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const textRefs = useRef(new Map<number, HTMLTextAreaElement>());
  const caretRef = useRef<{ page: number; pos: number } | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const journalRef = useRef(state.journal);
  journalRef.current = state.journal;

  const setIndex = (i: number) => {
    setIndexState(i);
    try { localStorage.setItem(POS_KEY, String(i)); } catch { /* private mode */ }
  };

  /** Does this text fit on one page? Measured with a hidden page-sized textarea. */
  const fits: Fits = useCallback((text: string) => {
    const m = measureRef.current;
    if (!m) return true;
    const ref = [...textRefs.current.values()].find((t) => t.isConnected);
    if (ref) m.style.width = `${ref.offsetWidth}px`;
    m.value = text;
    return m.scrollHeight <= m.clientHeight + 1;
  }, []);

  // Re-fit pages when the page width changes (phone vs. desktop), so no
  // writing is ever hidden past the bottom of a page.
  useLayoutEffect(() => {
    const run = () => {
      const fixed = normalize(journalRef.current, fits);
      if (fixed !== journalRef.current) dispatch({ type: 'setJournal', pages: fixed });
    };
    run();
    if (typeof ResizeObserver === 'undefined' || !bookRef.current) return;
    let w = bookRef.current.offsetWidth;
    const ro = new ResizeObserver(() => {
      const nw = bookRef.current?.offsetWidth ?? w;
      if (nw !== w) { w = nw; run(); }
    });
    ro.observe(bookRef.current);
    return () => ro.disconnect();
  }, [fits, dispatch, spread]);

  // Put the caret back after text moved between pages.
  useLayoutEffect(() => {
    const c = caretRef.current;
    if (!c || flip) return;
    const el = textRefs.current.get(c.page);
    if (!el) return;
    caretRef.current = null;
    el.focus();
    el.setSelectionRange(c.pos, c.pos);
  });

  const pagesUpTo = (i: number): JournalPage[] => {
    const base = state.journal.slice();
    while (base.length <= i) base.push(newPage());
    return base;
  };

  const write = (i: number, text: string, caret: number) => {
    const base = pagesUpTo(i);
    base[i] = { ...base[i], text };
    const r = reflow(base, i, fits, { page: i, pos: caret });
    dispatch({ type: 'setJournal', pages: r.pages });
    if (r.pages[i].text !== text && r.caret) {
      caretRef.current = r.caret;
      // Kept writing past the bottom of the right-hand page: turn to the next spread.
      if (r.caret.page >= start + per) setIndex(spreadStart(r.caret.page, spread));
    }
  };

  const setBookmark = (i: number, label: string | undefined) => {
    const base = pagesUpTo(i);
    base[i] = { ...base[i], bookmark: label?.trim() || undefined };
    dispatch({ type: 'setJournal', pages: base });
    setEditing(null);
  };

  const go = (to: number) => {
    const target = spreadStart(Math.max(0, Math.min(to, pages.length - 1)), spread);
    if (target === start || flip) return;
    setEditing(null);
    if (reducedMotion()) return setIndex(target);
    setFlip({ dir: target > start ? 'next' : 'prev', from: start, to: target });
    window.setTimeout(() => {
      setIndex(target);
      setFlip(null);
    }, FLIP_MS);
  };

  const canPrev = start > 0;
  const canNext = start + per < pages.length;

  const onKeyDown = (e: KeyboardEvent) => {
    const typing = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
    if (e.key === 'PageDown' || (!typing && e.key === 'ArrowRight')) { e.preventDefault(); if (canNext) go(start + per); }
    else if (e.key === 'PageUp' || (!typing && e.key === 'ArrowLeft')) { e.preventDefault(); if (canPrev) go(start - per); }
  };
  const onTouchStart = (e: TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e: TouchEvent) => {
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x;
    const dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) < 60 || Math.abs(dy) > 50) return;
    if (dx < 0 && canNext) go(start + per);
    if (dx > 0 && canPrev) go(start - per);
  };

  const pageAt = (i: number): JournalPage => pages[i] ?? { id: `pad_${i}`, text: '' };
  const marks = bookmarks(state.journal);

  // What each half of the book shows, and what the turning leaf carries.
  let base: number[] = Array.from({ length: per }, (_, k) => start + k);
  let leaf: { front: number | null; back: number | null; side: 'left' | 'right' | 'single'; dir: Flip['dir'] } | null = null;
  if (flip) {
    const { from, to, dir } = flip;
    if (spread) {
      base = dir === 'next' ? [from, to + 1] : [to, from + 1];
      leaf = dir === 'next' ? { front: from + 1, back: to, side: 'right', dir } : { front: from, back: to + 1, side: 'left', dir };
    } else {
      base = [dir === 'next' ? to : from];
      leaf = { front: dir === 'next' ? from : to, back: null, side: 'single', dir };
    }
  }

  const label = per === 2 ? `Pages ${start + 1}–${start + 2}` : `Page ${start + 1}`;

  return (
    <section aria-labelledby="journal-h" className="journal">
      <div className="row spread">
        <h1 id="journal-h">Journal</h1>
        <button aria-expanded={listOpen} onClick={() => setListOpen((x) => !x)} data-tour="journal-bookmarks">
          <Icon name="bookmark" size={18} /> Bookmarks{marks.length ? ` (${marks.length})` : ''}
        </button>
      </div>
      <p className="muted small">Just for you. It stays on this device and is never sent to the assistant.</p>

      {listOpen && (
        <div className="card jmarks">
          {marks.length === 0 ? (
            <p className="muted small">No bookmarks yet. Tap the ribbon at the top of a page to add one.</p>
          ) : (
            <ul className="list">
              {marks.map((m) => (
                <li key={m.index}>
                  <button className="link" onClick={() => { setListOpen(false); go(m.index); }}>
                    <span className="jmark-dot" aria-hidden="true" /> {m.label}
                  </button>
                  <span className="muted small">page {m.index + 1}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="row spread jnav">
        <button onClick={() => go(start - per)} disabled={!canPrev || !!flip} aria-label="Previous page">‹ Back</button>
        <span className="muted small" aria-live="polite">{label} of {Math.max(pages.length, start + per)}</span>
        <button onClick={() => go(start + per)} disabled={!canNext || !!flip} aria-label="Next page">Next ›</button>
      </div>
      <div
        ref={bookRef}
        className={`jbook ${spread ? 'spread' : 'single'} ${flip ? 'flipping' : ''}`}
        data-tour="journal-book"
        onKeyDown={onKeyDown}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {base.map((i, k) => (
          <PageView
            key={i}
            index={i}
            page={pageAt(i)}
            side={spread ? (k === 0 ? 'left' : 'right') : 'single'}
            live={!flip}
            textRef={(el) => { if (el) textRefs.current.set(i, el); else textRefs.current.delete(i); }}
            onWrite={(text, caret) => write(i, text, caret)}
            editing={editing === i}
            onEditBookmark={() => setEditing(i)}
            onSaveBookmark={(l) => setBookmark(i, l)}
            onCancelBookmark={() => setEditing(null)}
          />
        ))}
        {leaf && (
          <div className={`jleaf ${leaf.side} ${leaf.dir}`} style={{ animationDuration: `${FLIP_MS}ms` }} aria-hidden="true">
            <div className="jleaf-face front">{leaf.front !== null && <StaticPage index={leaf.front} page={pageAt(leaf.front)} />}</div>
            <div className="jleaf-face back">{leaf.back !== null && <StaticPage index={leaf.back} page={pageAt(leaf.back)} />}</div>
          </div>
        )}
        {/* Hidden page-sized textarea used to measure whether text fits. */}
        <div className="jpage jmeasure" aria-hidden="true"><textarea ref={measureRef} className="jpage-text" tabIndex={-1} readOnly /></div>
      </div>

      {lastWritten(state.journal) > start + per - 1 && (
        <p className="center"><button className="link" onClick={() => go(lastWritten(state.journal))}>Go to my latest page</button></p>
      )}
    </section>
  );
}

function StaticPage({ index, page }: { index: number; page: JournalPage }) {
  return (
    <div className="jpage">
      {page.bookmark && <span className="jribbon on static" aria-hidden="true" />}
      <div className="jpage-text static">{page.text}</div>
      <span className="jpage-num">{index + 1}</span>
    </div>
  );
}

function PageView(props: {
  index: number;
  page: JournalPage;
  side: 'left' | 'right' | 'single';
  live: boolean;
  textRef: (el: HTMLTextAreaElement | null) => void;
  onWrite: (text: string, caret: number) => void;
  editing: boolean;
  onEditBookmark: () => void;
  onSaveBookmark: (label: string | undefined) => void;
  onCancelBookmark: () => void;
}) {
  const { index, page, side, live } = props;
  const [draft, setDraft] = useState(page.bookmark ?? '');
  useEffect(() => { if (props.editing) setDraft(page.bookmark ?? ''); }, [props.editing, page.bookmark]);

  if (!live) return <div className={`jpage-wrap ${side}`}><StaticPage index={index} page={page} /></div>;

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim()) props.onSaveBookmark(draft);
  };

  return (
    <div className={`jpage-wrap ${side}`}>
      <div className="jpage" data-testid="journal-page">
        <button
          className={`jribbon ${page.bookmark ? 'on' : ''}`}
          aria-label={page.bookmark ? `Bookmark: ${page.bookmark}. Edit` : `Bookmark page ${index + 1}`}
          title={page.bookmark ?? 'Bookmark this page'}
          onClick={props.onEditBookmark}
        />
        {props.editing && (
          <form className="jmark-edit card" onSubmit={save}>
            <label>
              What is this page about?
              <input autoFocus value={draft} maxLength={60} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. Thoughts on changing majors" />
            </label>
            <div className="row">
              <button type="submit" className="primary" disabled={!draft.trim()}>Save bookmark</button>
              {page.bookmark && <button type="button" onClick={() => props.onSaveBookmark(undefined)}>Remove</button>}
              <button type="button" className="link" onClick={props.onCancelBookmark}>Cancel</button>
            </div>
          </form>
        )}
        <textarea
          ref={props.textRef}
          className="jpage-text"
          aria-label={`Journal page ${index + 1}`}
          value={page.text}
          spellCheck
          onChange={(e) => props.onWrite(e.target.value, e.target.selectionStart ?? e.target.value.length)}
        />
        <span className="jpage-num" aria-hidden="true">{index + 1}</span>
      </div>
    </div>
  );
}
