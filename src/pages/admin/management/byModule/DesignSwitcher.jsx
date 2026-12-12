import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import { cx } from '../../analytics/kit';

/**
 * TRIAL ONLY: a floating bar to flip between the By module designs (← and → keys work too).
 * Delete with the designs that are not picked.
 */
// `zero`: number the designs from 0 (the page as it was) instead of 1.
export default function DesignSwitcher({ designs, index, onPick, zero = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const n = designs.length;
  const go = (i) => onPick(((i % n) + n) % n);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const d = designs[index];
  return (
    <div ref={ref} className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-[460px] -translate-x-1/2">
      {open && (
        <div className="ff-card mb-2 max-h-[60vh] overflow-y-auto rounded-2xl p-2">
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {designs.map((x, i) => (
              <li key={x.name}>
                <button
                  type="button"
                  onClick={() => { go(i); setOpen(false); }}
                  className={cx('flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left transition-colors', i === index ? 'bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]' : 'hover:bg-[var(--ff-hover)]')}
                >
                  <span className="w-5 shrink-0 pt-px text-[12px] font-bold tabular-nums text-[var(--ff-text-3)]">{zero ? i : i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-[var(--ff-text-1)]">{x.name}</span>
                    <span className="block text-[11.5px] leading-4 text-[var(--ff-text-2)]">{x.note}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="ff-card flex items-center gap-1 rounded-full p-1.5 shadow-[0_12px_32px_-8px_rgba(0,84,148,0.35)]">
        <button type="button" onClick={() => go(index - 1)} aria-label="Previous design" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-2 py-1.5 hover:bg-[var(--ff-hover)]">
          <LayoutGrid className="h-4 w-4 shrink-0 text-[var(--ff-link)]" />
          <span className="truncate text-[13px] font-semibold text-[var(--ff-text-1)]">{zero ? `Design ${index} of ${n - 1}` : `Design ${index + 1} of ${n}`} · {d.name}</span>
        </button>
        <button type="button" onClick={() => go(index + 1)} aria-label="Next design" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
