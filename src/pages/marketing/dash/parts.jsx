import { ImageOff, Star } from 'lucide-react';
import { cx } from '../../admin/analytics/kit';

/** Small pieces for the marketing dashboard. */

export function Card({ className, children, ...rest }) {
  return <section className={cx('ff-card min-w-0 rounded-2xl', className)} {...rest}>{children}</section>;
}

export function Head({ title, note, aside }) {
  return (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">{title}</h2>
        {note && <p className="mt-0.5 text-[12px] text-[var(--ff-text-2)]">{note}</p>}
      </div>
      {aside}
    </header>
  );
}

export function Thumb({ src, className = 'h-10 w-14' }) {
  return src
    ? <img src={src} alt="" className={cx('shrink-0 rounded-lg object-cover', className)} />
    : <span className={cx('flex shrink-0 items-center justify-center rounded-lg bg-[var(--ff-sunken)] text-[var(--ff-text-3)]', className)}><ImageOff className="h-4 w-4" /></span>;
}

export function StateTag({ state }) {
  const on = state === 'published';
  return <span className={cx('rounded-full px-2 py-0.5 text-[10px] font-medium', on ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]' : 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]')}>{on ? 'Live' : 'Draft'}</span>;
}

export function Stars({ value, size = 'h-3.5 w-3.5' }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={value == null ? 'No rating' : `${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cx(size, value != null && i <= Math.round(value) ? 'fill-[var(--ff-star)] text-[var(--ff-star)]' : 'text-[var(--ff-text-3)]')} />)}
    </span>
  );
}

export function Empty({ children = 'Nothing yet.' }) {
  return <p className="py-6 text-center text-[13px] text-[var(--ff-text-3)]">{children}</p>;
}
