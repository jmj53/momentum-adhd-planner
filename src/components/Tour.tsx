import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FINDINGS, findingUrl, placePopup, TOUR_STEPS, type Rect } from '../lib/tour';

const PAD = 6;

function sameRect(a: Rect | null, b: Rect | null) {
  if (!a || !b) return a === b;
  return Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
}

/**
 * Scroll so the target and the popup are both on screen: if they fit together,
 * center the pair; otherwise put the target's top near the top of the screen.
 */
function scrollToFit(el: HTMLElement, popupHeight: number) {
  const GAP = 12;
  el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); // inner scrollers (week grid)
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const pair = r.height + PAD * 2 + GAP + popupHeight;
  const desiredTop = pair + GAP * 2 <= vh ? (vh - pair) / 2 + PAD : GAP + PAD;
  const dy = r.top - desiredTop;
  if (Math.abs(dy) <= 1 || navigator.userAgent.includes('jsdom')) return;
  // Scroll whatever holds the target: a pop-up panel, or the page itself.
  let box = el.parentElement;
  while (box && box !== document.body) {
    const oy = getComputedStyle(box).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && box.scrollHeight > box.clientHeight) break;
    box = box.parentElement;
  }
  if (box && box !== document.body) box.scrollBy({ top: dy, behavior: 'instant' });
  else window.scrollBy({ top: dy, behavior: 'instant' });
}

/**
 * Guided walkthrough overlay. The app behind it is made inert by App while the
 * tour runs; this dims everything except the highlighted element and shows a
 * popup explaining it. App switches screens to match `TOUR_STEPS[index].view`.
 */
export function Tour({ index, onIndex, onEnd }: { index: number; onIndex: (i: number) => void; onEnd: () => void }) {
  const step = TOUR_STEPS[index];
  const last = index === TOUR_STEPS.length - 1;
  const [rect, setRect] = useState<Rect | null>(null);
  const [popupSize, setPopupSize] = useState({ width: 360, height: 220 });
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const popupRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Follow the target every frame: it may render late, scroll, or animate in.
  useLayoutEffect(() => {
    let raf = 0;
    let scrolled = false;
    let prev: Rect | null = null;
    setRect(null);
    const tick = () => {
      const el = step.target ? document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`) : null;
      if (el && !scrolled) {
        scrolled = true;
        scrollToFit(el, popupRef.current?.offsetHeight ?? 260);
      }
      const r = el?.getBoundingClientRect();
      const next = r && r.width > 0 && r.height > 0 ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null;
      if (!sameRect(prev, next)) {
        prev = next;
        setRect(next);
      }
      const p = popupRef.current;
      if (p) setPopupSize((s) => (s.width === p.offsetWidth && s.height === p.offsetHeight ? s : { width: p.offsetWidth, height: p.offsetHeight }));
      setViewport((v) => (v.width === window.innerWidth && v.height === window.innerHeight ? v : { width: window.innerWidth, height: window.innerHeight }));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [step.target, index]);

  useEffect(() => {
    nextRef.current?.focus();
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEnd();
      else if (e.key === 'ArrowRight' && !last) onIndex(index + 1);
      else if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, last, onEnd, onIndex]);

  const pos = placePopup(rect, popupSize, viewport);

  return (
    <div className="tour" data-testid="tour">
      {/* Catches clicks so nothing behind the tour changes by accident. */}
      <div className={`tour-blocker ${rect ? '' : 'dim'}`} />
      {rect && <div className="tour-spot" data-testid="tour-spot" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />}
      <div
        ref={popupRef}
        className={`tour-pop card side-${pos.side}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        style={{ top: pos.top, left: pos.left }}
        key={step.id}
      >
        <div className="row spread">
          <span className="eyebrow">Tutorial · {index + 1} of {TOUR_STEPS.length}</span>
          <button className="link small" onClick={onEnd}>Skip tour</button>
        </div>
        <div className="tour-progress" aria-hidden="true"><span style={{ width: `${((index + 1) / TOUR_STEPS.length) * 100}%` }} /></div>
        <h2 id="tour-title">{step.title}</h2>
        <p id="tour-body">{step.body}</p>
        {step.why && <p className="tour-why"><strong>Why:</strong> {step.why}</p>}
        {step.research && step.research.length > 0 && (
          <p className="tour-research small">
            {step.research.map((n) => (
              <a key={n} href={findingUrl(n)} target="_blank" rel="noreferrer">
                Research finding {n}: {FINDINGS[n].heading} <span className="muted">({FINDINGS[n].evidence.toLowerCase()} evidence)</span>
              </a>
            ))}
          </p>
        )}
        <div className="row spread">
          <button onClick={() => onIndex(index - 1)} disabled={index === 0}>Back</button>
          <button ref={nextRef} className="primary" onClick={() => (last ? onEnd() : onIndex(index + 1))}>{last ? 'Finish' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}

/** First-launch prompt. Small and skippable, so it never blocks anything. */
export function TourOffer({ onStart, onDismiss }: { onStart: () => void; onDismiss: () => void }) {
  return (
    <div className="card tour-offer" role="region" aria-label="Tour offer">
      <div>
        <strong>New here?</strong>
        <p className="muted small">Take a 3-minute tour of the app with sample data. Your own data is untouched.</p>
      </div>
      <div className="row">
        <button className="primary" onClick={onStart}>Take the tour</button>
        <button onClick={onDismiss}>No thanks</button>
      </div>
    </div>
  );
}
