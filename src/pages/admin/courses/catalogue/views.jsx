import { ArrowRight } from 'lucide-react';
import { cx, num } from '../../analytics/kit';
import { LEVELS } from './useCatalogue';
import { EmptyCoursesArt } from '@/components/console/StateArt';
import { Actions, Cover, Live, None, Status, ink1, ink2, ink3 } from './parts';
import { CourseCard } from './CourseCard';

/**
 * The two views of the Courses page (CourseList.jsx), both built around the three levels a course
 * is made for (Beginner, Intermediate, Advanced):
 *
 *   List   one column per level, a row per course
 *   Grid   the levels as numbered steps, each a side-scrolling row of course cards
 *
 * Each view has its own loading placeholder in its own shape. An empty catalogue still shows the
 * three levels, each inviting its first course; a search or tab with no match says so instead.
 * `k` is useCatalogue().
 */

const card = 'ff-card rounded-2xl';
const tier = (k, key) => k.rows.filter((c) => c.level === key);
const sumOf = (list, f) => list.reduce((n, c) => n + f(c), 0);

/** The banner over an empty catalogue, shared by both views. */
function Empty({ k }) {
  return (
    <div className={cx(card, 'flex flex-wrap items-center justify-between gap-4 p-6')}>
      <div className="flex min-w-0 items-center gap-5">
      <EmptyCoursesArt className="hidden shrink-0 sm:block" />
      <div><h2 className={cx('text-[16px] font-semibold', ink1)}>No courses yet</h2><p className={cx('mt-0.5 text-[14px]', ink2)}>Courses are arranged in three levels. Add the first one and choose its level.</p></div>
      </div>
      <button type="button" onClick={k.act.create} className="rounded-full bg-[var(--ff-primary)] px-5 py-2.5 text-[14px] font-semibold text-white hover:opacity-90">New course</button>
    </div>
  );
}

const bone = 'animate-pulse rounded-full bg-[var(--ff-sunken)]';

/* ── List: one column per level. ─────────────────────────────────────────────────────────── */

/** Loading: the three columns with their headings, and placeholder rows. */
export function ListSkeleton() {
  return (
    <div className="course-levels grid grid-cols-1 gap-4 lg:grid-cols-3" aria-busy="true" aria-label="Loading courses">
      {LEVELS.map((l, i) => (
        <section key={l.key} className={cx(card, 'overflow-hidden')}>
          <header className="border-b border-[var(--ff-divider)] p-5" style={{ boxShadow: `inset 0 3px 0 ${l.color}` }}>
            <h2 className={cx('text-[16px] font-semibold', ink1)}>{l.label}</h2>
            <span className={cx(bone, 'mt-2 block h-3 w-40')} />
          </header>
          <ul className="divide-y divide-[var(--ff-divider)]">
            {[0, 1, 2, 3, 4].map((n) => (
              <li key={n} className="flex items-center gap-3 px-4 py-3">
                <span className="h-10 w-14 shrink-0 animate-pulse rounded-lg bg-[var(--ff-sunken)]" style={{ animationDelay: `${(i * 5 + n) * 80}ms` }} />
                <span className="flex-1 space-y-2"><span className={cx(bone, 'block h-3.5 w-4/5')} /><span className={cx(bone, 'block h-3 w-2/5')} /></span>
                <span className="h-8 w-8 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function ListView({ k }) {
  if (!k.rows.length && k.all.length) return <None k={k} />;
  const empty = !k.all.length;
  // A level can be empty because nothing is in it yet, or because the tab or search leaves it out.
  const filtered = k.tab !== 'all' || k.q.trim() !== '';
  return (
    <div className="space-y-4">
      {empty && <Empty k={k} />}
      <div className="course-levels grid grid-cols-1 gap-4 lg:grid-cols-3">
      {LEVELS.map((l) => {
        const list = tier(k, l.key);
        return (
          <section key={l.key} className={cx(card, 'overflow-hidden')}>
            <header className="border-b border-[var(--ff-divider)] p-5" style={{ boxShadow: `inset 0 3px 0 ${l.color}` }}>
              <div className="flex items-center justify-between"><h2 className={cx('text-[16px] font-semibold', ink1)}>{l.label}</h2><span className={cx('text-[20px] font-semibold tabular-nums', ink1)}>{list.length}</span></div>
              <p className={cx('mt-0.5 text-[12px]', ink2)}>{num(sumOf(list, (c) => c.lessons))} lessons · {num(sumOf(list, (c) => c.enrolments))} enrolled · {list.filter((c) => c.status === 'fix').length} to fix</p>
            </header>
            <ul className="divide-y divide-[var(--ff-divider)]">
              {list.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                  <button type="button" onClick={() => k.act.open(c)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <Cover c={c} className="h-10 w-14 rounded-lg text-[12px]" />
                    <span className="min-w-0"><span className={cx('block truncate text-[14px] font-medium', ink1)}>{c.title}</span><span className="flex items-center gap-2"><Live c={c} /><Status c={c} /></span></span>
                  </button>
                  <Actions c={c} act={k.act} quiet />
                </li>
              ))}
              {!list.length && (
                <li className={cx('px-4 py-10 text-center text-[12px]', ink3)}>
                  {!filtered ? <>No {l.label.toLowerCase()} course yet. <button type="button" onClick={k.act.create} className="font-semibold text-[var(--ff-link)] hover:underline">Add one</button></> : `No ${l.label.toLowerCase()} course matches`}
                </li>
              )}
            </ul>
          </section>
        );
      })}
      </div>
    </div>
  );
}

/* ── Grid: the three levels as steps, each a side-scrolling row of cards. ────────────────── */

/** Loading: the three steps in outline, with placeholder cards where the courses will be. */
export function GridSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading courses">
      {LEVELS.map((l, i) => (
        <section key={l.key} className={cx(card, 'grid grid-cols-1 gap-4 p-5 lg:grid-cols-[200px_minmax(0,1fr)]')}>
          <header className="flex gap-3 lg:flex-col">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[16px] font-bold text-white opacity-60" style={{ background: l.color }}>{i + 1}</span>
            <div><h2 className={cx('text-[16px] font-semibold', ink1)}>{l.label}</h2><span className="mt-1.5 block h-3 w-28 animate-pulse rounded-full bg-[var(--ff-sunken)]" /></div>
          </header>
          <div className="flex gap-3 overflow-hidden">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="w-[300px] shrink-0 overflow-hidden rounded-2xl border border-[var(--ff-border)]">
                <div className="aspect-video animate-pulse bg-[var(--ff-sunken)]" style={{ animationDelay: `${(i * 4 + n) * 90}ms` }} />
                <div className="space-y-2.5 p-4"><span className="block h-4 w-4/5 animate-pulse rounded-full bg-[var(--ff-sunken)]" /><span className="block h-4 w-2/5 animate-pulse rounded-full bg-[var(--ff-sunken)]" /><span className="block h-3 w-3/5 animate-pulse rounded-full bg-[var(--ff-sunken)]" /><span className="block h-4 w-full animate-pulse rounded-full bg-[var(--ff-sunken)]" /><span className="mt-1 block h-8 w-full animate-pulse rounded-lg bg-[var(--ff-sunken)]" /></div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function GridView({ k }) {
  // A search or tab with no match says so; an empty catalogue still shows the three steps below,
  // each inviting its first course, so the structure is clear before anything is uploaded.
  if (!k.rows.length && k.all.length) return <None k={k} />;
  return (
    <div className="space-y-4">
      {!k.all.length && <Empty k={k} />}
      {LEVELS.map((l, i) => {
        const list = tier(k, l.key);
        return (
          <section key={l.key} className={cx(card, 'grid grid-cols-1 gap-4 p-5 lg:grid-cols-[200px_minmax(0,1fr)]')}>
            <header className="flex gap-3 lg:flex-col">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[16px] font-bold text-white" style={{ background: l.color }}>{i + 1}</span>
              <div>
                <h2 className={cx('text-[16px] font-semibold', ink1)}>{l.label}</h2>
                <p className={cx('text-[12px]', ink2)}>{list.length} course{list.length === 1 ? '' : 's'} · {num(sumOf(list, (c) => c.enrolments))} enrolled</p>
                {i < LEVELS.length - 1 && <p className={cx('mt-2 hidden items-center gap-1 text-[12px] lg:flex', ink3)}>then {LEVELS[i + 1].label}<ArrowRight className="h-3 w-3" /></p>}
              </div>
            </header>
            {list.length ? (
              <div className="-mx-1 -mt-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3 pt-1 [scrollbar-width:thin]">
                {list.map((c) => (
                  <CourseCard key={c.id} c={c} act={k.act} />
                ))}
              </div>
            ) : (
              <p className={cx('flex items-center rounded-2xl border border-dashed border-[var(--ff-border-strong)] px-5 py-8 text-[14px]', ink3)}>
                {k.tab !== 'all' || k.q.trim() !== ''
                  ? `No ${l.label.toLowerCase()} course matches`
                  : <>No {l.label.toLowerCase()} course yet. <button type="button" onClick={k.act.create} className="ml-1.5 font-semibold text-[var(--ff-link)] hover:underline">Add one</button></>}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
