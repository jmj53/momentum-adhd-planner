import { useState, type FormEvent } from 'react';
import { uid } from '../lib/time';
import { useStore } from '../store';
import { Icon } from './Icon';

/**
 * Quick capture: get a thought out of your head in two taps, sort it later.
 * Offloading to an external list frees working memory (docs/RESEARCH.md, finding 5).
 */
export function CaptureForm({ onSaved, placeholder = 'Anything on your mind…', label = 'Capture a thought', autoFocus = false }: { onSaved?: () => void; placeholder?: string; label?: string; autoFocus?: boolean }) {
  const { dispatch, now } = useStore();
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    dispatch({ type: 'addInbox', item: { id: uid('inbox'), text: t, at: now().toISOString() } });
    setText('');
    setSaved(true);
    onSaved?.();
  };
  return (
    <form className="capture-form" onSubmit={submit}>
      <input aria-label={label} autoFocus={autoFocus} value={text} onChange={(e) => { setText(e.target.value); setSaved(false); }} placeholder={placeholder} />
      <button type="submit" className="primary" disabled={!text.trim()}>Save</button>
      {saved && <span className="muted small" role="status">Saved to inbox.</span>}
    </form>
  );
}

export function CaptureButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="fab" data-tour="capture" aria-label="Quick capture" aria-expanded={open} onClick={() => setOpen((x) => !x)}>
        <Icon name={open ? 'close' : 'plus'} size={26} />
      </button>
      {open && (
        <div className="capture-sheet card" role="dialog" aria-label="Quick capture">
          <p className="eyebrow">Quick capture</p>
          <CaptureForm autoFocus onSaved={() => setTimeout(() => setOpen(false), 600)} />
          <p className="muted small">It goes to your inbox on the Tasks tab. No need to sort it now.</p>
        </div>
      )}
    </>
  );
}
