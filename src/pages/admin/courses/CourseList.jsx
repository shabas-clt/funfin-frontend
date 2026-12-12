import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Plus, RefreshCw } from 'lucide-react';
import { useCatalogue } from './catalogue/useCatalogue';
import { Toolbar } from './catalogue/parts';
import { GridSkeleton, GridView, ListSkeleton, ListView } from './catalogue/views';
import CoursesErrorArt from './catalogue/CoursesErrorArt';

/**
 * Courses: the catalogue, arranged by the three levels a course is made for (Beginner,
 * Intermediate, Advanced). Shared by the admin, mentor and marketing panels.
 *
 * Two views, switched by the two icons in the toolbar and remembered on this device:
 *   List   one column per level, a row per course
 *   Grid   the levels as numbered steps, each a side-scrolling row of course cards
 *
 * States:
 *   loading   the title, New course and the controls show at once (they need no data); the view
 *             shows placeholders in its own shape, and tabs carry no counts yet
 *   empty     a banner and the three levels, each inviting its first course
 *   no match  a search or tab that matches nothing says so
 *   error     an animated picture, what happened and Try again; the controls stay, dimmed.
 *             Shown only when there is no list at all: a failed background refresh keeps the list.
 *
 * `?state=loading|empty|error` pins a state so it can be looked at.
 */

const VIEW_KEY = 'ff-courses-view';
const readView = () => {
  try { return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list'; } catch { return 'list'; }
};

export default function CourseList() {
  const [params] = useSearchParams();
  const force = ['loading', 'empty', 'error'].includes(params.get('state')) ? params.get('state') : null;
  const k = useCatalogue(force);
  // A mentor sees only the courses they created, so their page is "My courses".
  const mine = useLocation().pathname.startsWith('/mentor');
  // `?view=list|grid` opens that view (and remembers it), so a link can point at either.
  const linked = ['list', 'grid'].includes(params.get('view')) ? params.get('view') : null;
  const [view, setView] = useState(() => linked || readView());
  useEffect(() => { if (linked) setView(linked); }, [linked]);
  useEffect(() => {
    try { localStorage.setItem(VIEW_KEY, view); } catch { /* private mode */ }
  }, [view]);
  const grid = view === 'grid';
  // `?tab=all|fix|done|draft` opens that tab (the dashboard's "Review drafts" links here).
  const linkedTab = ['all', 'fix', 'done', 'draft'].includes(params.get('tab')) ? params.get('tab') : null;
  const { setTab, setQ } = k;
  useEffect(() => { if (linkedTab) setTab(linkedTab); }, [linkedTab, setTab]);
  // `?q=` sets the search (an empty value clears it).
  const linkedQ = params.get('q');
  useEffect(() => { if (linkedQ != null) setQ(linkedQ); }, [linkedQ, setQ]);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="ff-h1-plain text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]">{mine ? 'My courses' : 'Courses'}</h1>
          <p className="mt-0.5 text-[14px] text-[var(--ff-text-2)]">
            {k.loading ? 'Loading the catalogue…' : k.error ? 'Not loaded' : `${k.counts.all} course${k.counts.all === 1 ? '' : 's'} · ${k.counts.fix} need a fix · ${k.counts.draft} in draft`}
            {k.stale && <span className="ml-2 text-[var(--ff-loss)]">· Couldn&apos;t refresh, showing the last list. <button type="button" onClick={k.reload} className="font-semibold underline-offset-2 hover:underline">Try again</button></span>}
          </p>
        </div>
        <button type="button" onClick={k.act.create} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ff-primary)] px-5 py-2.5 text-[14px] font-semibold text-white hover:opacity-90"><Plus className="h-4 w-4" />New course</button>
      </header>

      <Toolbar k={k} view={view} setView={setView} disabled={k.error} />

      {k.loading ? (
        grid ? <GridSkeleton /> : <ListSkeleton />
      ) : k.error ? (
        <div role="alert" className="ff-card flex flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center">
          <CoursesErrorArt key={k.tries} />
          <p className="mt-1 text-[16px] font-semibold text-[var(--ff-text-1)]">Couldn&apos;t load your courses</p>
          <p className="max-w-[44ch] text-[14px] text-[var(--ff-text-2)]">Nothing was changed. Check your connection and try again.</p>
          <button type="button" onClick={k.reload} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--ff-primary)] px-5 py-2.5 text-[14px] font-semibold text-white hover:opacity-90"><RefreshCw className="h-4 w-4" />Try again</button>
        </div>
      ) : grid ? <GridView k={k} /> : <ListView k={k} />}
    </div>
  );
}
