import { useState, useRef, useEffect } from 'react';
import { Filter, ChevronDown, Check } from 'lucide-react';

const STATUS_OPTIONS = ['All', 'Active', 'Suspend', 'Pending', 'Published', 'Pause', 'Upcoming'];

export function FilterDropdown({ options = STATUS_OPTIONS, value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selected = value || 'All';

  return (
    <div className="relative" ref={ref} onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        setOpen(false);
        ref.current.querySelector('button').focus();
      }
    }}>
      <button
        type="button" aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 px-3 py-2 text-[13px] font-medium text-[var(--ff-text-1)] bg-[var(--ff-surface)] border border-[var(--ff-border)] rounded-lg hover:bg-[var(--ff-hover)] transition-colors"
      >
        <Filter className="w-4 h-4 text-[var(--ff-text-3)]" />
        {selected === 'All' ? 'Filter' : selected}
        <ChevronDown className={`w-3.5 h-3.5 text-[var(--ff-text-3)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-2 w-44 ff-card rounded-xl py-1.5 overflow-hidden">
          {options.map(opt => (
            <button
              key={opt}
              onClick={() => { onChange(opt === 'All' ? '' : opt); setOpen(false); }}
              className="w-full flex items-center justify-between px-3.5 py-2 text-[13px] text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)] transition-colors"
            >
              {opt}
              {selected === opt && <Check className="w-3.5 h-3.5 text-[var(--ff-link)]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
