import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { num } from '../../admin/analytics/kit';
import { Card, Empty, Head, StateTag, Stars, Thumb } from './parts';

/**
 * The marketing dashboard's catalogue: one row of course cards that scrolls sideways (drag, trackpad,
 * wheel or the arrows).
 */

// Stand-in for a missing cover: the course's initials ("QA Free Starter" -> "QF").
const initials = (title = '') => title.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

/**
 * Options: `sortable` (a sort switch over the row), `fixes` (course id -> its issues, shown on the
 * card) and `detailed` (lessons and finish rate on each card).
 */
const SORTS = [
  { key: 'enrolments', label: 'Most enrolled', by: (c) => c.enrolments },
  { key: 'new', label: 'Newest sign-ups', by: (c) => c.newEnrolments },
  { key: 'rating', label: 'Best rated', by: (c) => c.averageRating ?? -1 },
];

export function ShelfRow({ m, onOpen, sortable = false, fixes = null, detailed = false, title = 'Your catalogue' }) {
  const [sort, setSort] = useState('enrolments');
  const by = (SORTS.find((x) => x.key === sort) || SORTS[0]).by;
  const courses = sortable ? [...m.courses].sort((a, b) => by(b) - by(a)) : m.courses;
  const row = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, courses.length]);
  // Back to the start when the order changes.
  useEffect(() => { row.current?.scrollTo({ left: 0 }); }, [sort]);
  // One step is most of the visible width, so the next cards slide fully into view.
  const step = (dir) => row.current?.scrollBy({ left: dir * Math.max(280, row.current.clientWidth * 0.8), behavior: 'smooth' });
  const arrow = (dir, off, Icon, label) => (
    <button type="button" onClick={() => step(dir)} disabled={off} aria-label={label} className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-1)] transition-opacity hover:bg-[var(--ff-hover)] disabled:cursor-default disabled:opacity-35">
      <Icon className="h-4 w-4" />
    </button>
  );
  return (
    <Card className="p-6">
      <Head
        title={title}
        note={(m.catalogue.total ?? 0) > courses.length ? `Top ${num(courses.length)} of ${num(m.catalogue.total)} by enrolments · open one to edit it` : `${num(courses.length)} course${courses.length === 1 ? '' : 's'} · open one to edit it`}
        aside={(
          <div className="flex flex-wrap items-center gap-2">
            {sortable && courses.length > 1 && (
              <div role="group" aria-label="Sort courses" className="inline-flex rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] p-0.5">
                {SORTS.map((x) => <button key={x.key} type="button" onClick={() => setSort(x.key)} aria-pressed={sort === x.key} className={`inline-flex h-8 items-center rounded-md px-2.5 text-[12px] font-medium ${sort === x.key ? 'bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]' : 'text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]'}`}>{x.label}</button>)}
              </div>
            )}
            {!(edge.start && edge.end) && <div className="flex gap-1.5">{arrow(-1, edge.start, ChevronLeft, 'Earlier courses')}{arrow(1, edge.end, ChevronRight, 'More courses')}</div>}
          </div>
        )}
      />
      {courses.length ? (
        <div className="relative">
          <div ref={row} onScroll={measure} className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 pb-3 [scrollbar-width:thin]">
            {courses.map((c) => (
              <button key={c.id} type="button" onClick={() => onOpen(c.id)} className="group w-[250px] shrink-0 snap-start overflow-hidden rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] text-left transition-shadow hover:shadow-md sm:w-[270px]">
                {c.photo ? <Thumb src={c.photo} className="h-36 w-full rounded-none" /> : (
                  <span aria-hidden className="flex h-36 w-full items-center justify-center bg-[var(--ff-primary-soft)] text-[28px] font-bold tracking-tight text-[var(--ff-on-primary-soft)]">{initials(c.title)}</span>
                )}
                <div className="space-y-1.5 p-3">
                  <div className="flex items-start justify-between gap-2"><span className="line-clamp-2 min-h-[40px] text-[14px] font-medium text-[var(--ff-text-1)] group-hover:text-[var(--ff-link)]">{c.title}</span><StateTag state={c.state} /></div>
                  <div className="flex items-center justify-between text-[12px] text-[var(--ff-text-2)]"><span><b className="text-[var(--ff-text-1)]">{num(c.enrolments)}</b> enrolled</span>{c.newEnrolments > 0 && <span className="text-[var(--ff-profit)]">+{num(c.newEnrolments)} in 30 days</span>}</div>
                  {c.reviewCount ? <div className="flex items-center gap-2"><Stars value={c.averageRating} size="h-3 w-3" /><span className="text-[12px] text-[var(--ff-text-3)]">{c.reviewCount} review{c.reviewCount === 1 ? '' : 's'}</span></div> : <p className="text-[11.5px] text-[var(--ff-text-3)]">No reviews yet</p>}
                  {detailed && (
                    <div className="flex items-center justify-between border-t border-[var(--ff-divider)] pt-1.5 text-[12px] text-[var(--ff-text-2)]">
                      <span>{num(c.lessons)} lessons</span>
                      <span>{c.enrolments ? `${Math.round((c.completed / c.enrolments) * 100)}% finished` : 'No learners yet'}</span>
                    </div>
                  )}
                  {fixes?.[c.id] && (
                    <p className="flex items-start gap-1.5 text-[12px] leading-4 text-[var(--ff-loss)]" title={fixes[c.id].join(' · ')}>
                      <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" /><span className="line-clamp-1">{fixes[c.id][0]}{fixes[c.id].length > 1 ? ` +${fixes[c.id].length - 1} more` : ''}</span>
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
          {/* Fades hint that more cards sit off the edge. */}
          {!edge.start && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[var(--ff-surface)] to-transparent" />}
          {!edge.end && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[var(--ff-surface)] to-transparent" />}
        </div>
      ) : <Empty>No courses yet.</Empty>}
    </Card>
  );
}
