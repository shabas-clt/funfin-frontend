import { AlertTriangle, BarChart3, CheckCircle2, CircleDashed, LayoutGrid, List, Pencil, Search, Send, Trash2, Undo2 } from 'lucide-react';
import { cx } from '../../analytics/kit';
import { SORTS, TABS } from './useCatalogue';
import { EmptyCoursesArt, NoMatchArt } from '@/components/console/StateArt';

export const VIEWS = [
  { key: 'list', label: 'List view', icon: List },
  { key: 'grid', label: 'Grid view', icon: LayoutGrid },
];

/** Pieces shared by the Courses page's two views. */

export const ink1 = 'text-[var(--ff-text-1)]';
export const ink2 = 'text-[var(--ff-text-2)]';
export const ink3 = 'text-[var(--ff-text-3)]';

export const STATUS = {
  draft: { label: 'Draft', icon: CircleDashed, tone: 'text-[var(--ff-text-2)]', soft: 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]', color: 'var(--ff-border-strong)' },
  fix: { label: 'Needs a fix', icon: AlertTriangle, tone: 'text-[var(--ff-loss)]', soft: 'bg-[color-mix(in_srgb,var(--ff-loss)_12%,transparent)] text-[var(--ff-loss)]', color: 'var(--ff-loss)' },
  done: { label: 'Complete', icon: CheckCircle2, tone: 'text-[var(--ff-profit)]', soft: 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]', color: 'var(--ff-profit)' },
};

export function Cover({ c, className }) {
  return c.photo
    ? <img src={c.photo} alt="" className={cx('shrink-0 object-cover', className)} />
    : <span aria-hidden className={cx('flex shrink-0 items-center justify-center bg-[var(--ff-primary-soft)] font-bold text-[var(--ff-on-primary-soft)]', className)}>{c.initials}</span>;
}

/** "Live" on a published course. A draft shows nothing here: its status already reads "Draft". */
export function Live({ c }) {
  if (!c.live) return null;
  return <span className="rounded-full bg-[var(--ff-profit-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--ff-profit)]">Live</span>;
}

/** "3 to fix", "Complete" or "Draft", with its icon. */
export function Status({ c, className }) {
  const s = STATUS[c.status];
  return <span className={cx('inline-flex items-center gap-1.5 text-[12px] font-medium', s.tone, className)}><s.icon className="h-3.5 w-3.5" />{c.status === 'fix' ? `${c.issues.length} to fix` : s.label}</span>;
}

const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ff-border)] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]';

/**
 * What you can do with a course: Edit (labelled), publish or unpublish, and for roles that may,
 * learner progress and delete. `quiet` drops the Edit label for tight rows.
 */
export function Actions({ c, act, quiet = false, className }) {
  const stop = (fn) => (e) => { e.stopPropagation(); fn(c); };
  return (
    <span className={cx('inline-flex shrink-0 items-center gap-1.5', className)}>
      <button type="button" onClick={stop(act.open)} title="Edit" aria-label={`Edit ${c.title}`} className={quiet ? iconBtn : 'inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--ff-primary)] px-3 text-[12px] font-semibold text-white hover:opacity-90'}>
        <Pencil className="h-3.5 w-3.5" />{!quiet && 'Edit'}
      </button>
      <button type="button" onClick={stop(act.toggle)} title={c.live ? 'Unpublish' : 'Publish'} aria-label={`${c.live ? 'Unpublish' : 'Publish'} ${c.title}`} className={iconBtn}>
        {c.live ? <Undo2 className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
      </button>
      {act.progress && <button type="button" onClick={stop(act.progress)} title="Learner progress" aria-label={`Progress of ${c.title}`} className={iconBtn}><BarChart3 className="h-3.5 w-3.5" /></button>}
      {act.remove && <button type="button" onClick={stop(act.remove)} title="Delete" aria-label={`Delete ${c.title}`} className={cx(iconBtn, 'hover:!text-[var(--ff-loss)]')}><Trash2 className="h-3.5 w-3.5" /></button>}
    </span>
  );
}

/** Tabs with counts, search, sort and the list / grid switch: the page's controls. */
export function Toolbar({ k, view, setView, disabled = false, className }) {
  const noCounts = k.loading || disabled;
  return (
    <div inert={disabled || undefined} aria-disabled={disabled || undefined} className={cx('flex flex-wrap items-center gap-3', disabled && 'opacity-50', className)}>
      {(
        <div role="tablist" aria-label="Status" className="inline-flex flex-wrap gap-1 rounded-full border border-[var(--ff-border)] p-1">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={k.tab === t.key} onClick={() => k.setTab(t.key)} className={cx('inline-flex h-8 items-center rounded-full px-3.5 text-[12px] font-medium transition-colors', k.tab === t.key ? 'bg-[var(--ff-primary)] text-white' : cx('hover:text-[var(--ff-text-1)]', ink2))}>
              {t.label}{!noCounts && <span className={cx('ml-1.5 tabular-nums', k.tab === t.key ? 'text-white/75' : ink3)}>{k.counts[t.key]}</span>}
            </button>
          ))}
        </div>
      )}
      <label className="flex h-10 min-w-[200px] flex-1 items-center gap-2 rounded-full border border-[var(--ff-border)] px-4 focus-within:border-[var(--ff-primary)] md:max-w-[320px]">
        <Search className={cx('h-4 w-4 shrink-0', ink3)} />
        <input value={k.q} onChange={(e) => k.setQ(e.target.value)} placeholder="Search courses" aria-label="Search courses" className={cx('min-w-0 flex-1 bg-transparent text-[14px] font-medium !shadow-none !outline-none placeholder:text-[var(--ff-text-3)]', ink1)} />
      </label>
      {(
        <select value={k.sort} onChange={(e) => k.setSort(e.target.value)} aria-label="Sort" className={cx('ml-auto h-10 rounded-full border border-[var(--ff-border)] bg-transparent px-4 text-[14px] font-medium', ink1)}>
          {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
      )}
      {/* List or grid: two small icons. */}
      <div role="group" aria-label="View" className="inline-flex rounded-full border border-[var(--ff-border)] p-1">
        {VIEWS.map((v) => (
          <button key={v.key} type="button" onClick={() => setView(v.key)} aria-pressed={view === v.key} aria-label={v.label} title={v.label} className={cx('flex h-8 w-9 items-center justify-center rounded-full transition-colors', view === v.key ? 'bg-[var(--ff-primary)] text-white' : cx('hover:text-[var(--ff-text-1)]', ink2))}>
            <v.icon className="h-4 w-4" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function None({ k }) {
  return (
    <div className="ff-card flex flex-col items-center rounded-2xl px-6 py-12 text-center">
      {k.all.length ? <NoMatchArt /> : <EmptyCoursesArt />}
      <p className={cx('mt-2 text-[16px] font-semibold', ink1)}>{k.all.length ? 'No course matches' : 'No courses yet'}</p>
      <p className={cx('mt-1 text-[14px]', ink2)}>{k.all.length ? (k.q.trim() ? `Nothing is called “${k.q.trim()}”${k.tab !== 'all' ? ' in this tab' : ''}. Try another word or tab.` : 'Nothing in this tab yet. Try another tab.') : 'Create the first one to get started.'}</p>
      {k.all.length > 0 && (k.q || k.tab !== 'all') && <button type="button" onClick={() => { k.setQ(''); k.setTab('all'); }} className="mt-4 rounded-full border border-[var(--ff-border)] px-5 py-2 text-[14px] font-semibold text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]">Show all courses</button>}
      {!k.all.length && <button type="button" onClick={k.act.create} className="mt-4 rounded-full bg-[var(--ff-primary)] px-5 py-2 text-[14px] font-semibold text-white">New course</button>}
    </div>
  );
}
