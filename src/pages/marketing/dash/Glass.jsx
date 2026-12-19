import { ArrowRight, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { DraftsArt, EmptyCoursesArt, NoVideosArt } from '@/components/console/StateArt';
import CoursesErrorArt from '@/pages/admin/courses/catalogue/CoursesErrorArt';
import { Change, changeOf, cx, num } from '../../admin/analytics/kit';
import { Card, Thumb } from './parts';
import { ShelfRow } from './CatalogueRow';

/**
 * The marketing dashboard's layout (MarketingDashboard.jsx). The glass look itself (canvas, sidebar,
 * top bar, cards) is the console's, in console.css.
 *
 * Props:
 *   x        the derived figures (derive.js)
 *   m        the dashboard model, for the catalogue row
 *   top      { greeting, firstName, meta, view, setView, views }
 *   act      { onOpen(id), onNew(), onCourses(), onLibrary() }
 *   library  the Video library view, shown instead of the overview when top.view === 'videos'
 */

const ink1 = 'text-[var(--ff-text-1)]';
const ink2 = 'text-[var(--ff-text-2)]';
const ink3 = 'text-[var(--ff-text-3)]';

/* ── Shared pieces ─────────────────────────────────────────────────────────────────────────── */

/** The uploads bar and its legend; `compact` puts the legend on one line. */
function UploadBar({ u, compact }) {
  if (!u.loaded) return <div className="h-16 animate-pulse rounded-xl bg-[var(--ff-sunken)]" />;
  return (
    <div>
      <div className="flex h-2 gap-px overflow-hidden rounded-full bg-[var(--ff-sunken)]">
        {u.rows.map((r) => (r.n ? <span key={r.label} style={{ width: `${(r.n / u.sum) * 100}%`, background: r.color }} /> : null))}
      </div>
      <dl className={cx('mt-3 text-[14px]', compact ? 'flex flex-wrap gap-x-5 gap-y-1' : 'space-y-2')}>
        {u.rows.map((r) => (
          <div key={r.label} className={cx('flex items-center', compact ? 'gap-2' : 'justify-between')}>
            <dt className={cx('flex items-center gap-2', ink2)}><span className="h-2 w-2 rounded-full" style={{ background: r.color }} />{r.label}</dt>
            <dd className={cx('font-semibold tabular-nums', r.label === 'Upload failed' && r.n ? 'text-[var(--ff-loss)]' : ink1)}>{num(r.n)}</dd>
          </div>
        ))}
        {u.streamFailed > 0 && (
          <div className={cx('flex items-center', compact ? 'gap-2' : 'justify-between border-t border-[var(--ff-divider)] pt-2')}>
            <dt className={ink2}>Streaming copy failed</dt><dd className="font-semibold tabular-nums text-[var(--ff-loss)]">{num(u.streamFailed)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

const primaryBtn = 'inline-flex items-center gap-1.5 rounded-xl bg-[var(--ff-primary)] px-4 py-2 text-[14px] font-semibold text-white hover:opacity-90';

/* ═══ Layout ══════════════════════════════════════════════════════════════════════════════ */

/**
 * How the catalogue splits: complete, live but needing a fix, and in draft, as one bar over every
 * course. Without `x` it draws the same frame dimmed, for the loading state.
 */
function CatalogueSplit({ x }) {
  const total = x ? x.totalCourses : 0;
  const parts = x ? [
    ['Complete', Math.max(0, x.live - x.fixCount), 'var(--ff-primary)'],
    ['To fix', x.fixCount, 'var(--ff-loss)'],
    ['In draft', x.drafts, 'var(--ff-border-strong)'],
  ].filter(([, n]) => n > 0) : [];
  const done = x ? Math.max(0, x.live - x.fixCount) : 0;
  return (
    <div>
      <div className={cx('flex items-baseline justify-between text-[12px]', ink2)}>
        <span>{x ? `${num(total)} course${total === 1 ? '' : 's'}` : 'All courses'}</span>
        {x && total > 0 && <span><span className={cx('font-semibold tabular-nums', ink1)}>{Math.round((done / total) * 100)}%</span> complete</span>}
      </div>
      <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[var(--ff-sunken)]" role="img" aria-label={parts.map(([l, n]) => `${l} ${n}`).join(', ') || 'Loading'}>
        {parts.map(([label, n, colour]) => <span key={label} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(n / total) * 100}%`, background: colour }} />)}
      </div>
    </div>
  );
}

export function Glass({ x, m, top, act, library, state = 'ready', onRetry }) {
  const fixes = Object.fromEntries((x?.attention || []).map((a) => [a.id, a.issues]));
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h1 className={cx('ff-h1-plain text-[24px] font-semibold leading-8 tracking-tight', ink1)}>{top.greeting}, <span className="bg-[linear-gradient(90deg,var(--mix-1),var(--mix-2))] bg-clip-text text-transparent">{top.firstName}</span></h1>
          <p className={cx('text-[14px]', ink2)}>
            {top.meta}
            {top.stale && <span className="ml-2 text-[var(--ff-loss)]">· Couldn&apos;t refresh, showing the last figures. <button type="button" onClick={top.onRetry} className="font-semibold underline-offset-2 hover:underline">Try again</button></span>}
          </p>
        </div>
        <div role="group" aria-label="View" className="ff-card inline-flex !rounded-full p-1">
          {top.views.map((v) => <button key={v.key} type="button" onClick={() => top.setView(v.key)} aria-pressed={top.view === v.key} className={cx('inline-flex h-8 items-center rounded-full px-4 text-[12px] font-medium transition-colors', top.view === v.key ? 'bg-[var(--ff-primary)] text-white' : cx('hover:text-[var(--ff-text-1)]', ink2))}>{v.label}</button>)}
        </div>
      </header>

      {top.view === 'videos' ? library : state === 'loading' ? <GlassSkeleton act={act} /> : state === 'error' ? (
        <Card role="alert" className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <CoursesErrorArt key={top.tries} />
          <p className={cx('mt-1 text-[16px] font-semibold', ink1)}>Couldn&apos;t load your dashboard</p>
          <p className={cx('max-w-[44ch] text-[14px]', ink2)}>Nothing was changed. Check your connection and try again.</p>
          <button type="button" onClick={onRetry} className={cx(primaryBtn, '!rounded-full mt-3')}><RefreshCw className="h-4 w-4" />Try again</button>
        </Card>
      ) : !x.totalCourses ? <FirstCourse act={act} /> : (
        <>
          {/* Courses exist but none is live: learners see nothing yet. */}
          {x.live === 0 && (
            <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="flex items-center gap-4">
                <DraftsArt className="hidden shrink-0 sm:block" />
                <div>
                  <h2 className={cx('text-[16px] font-semibold', ink1)}>Nothing is live yet</h2>
                  <p className={cx('text-[14px]', ink2)}>{num(x.drafts)} course{x.drafts === 1 ? ' is' : 's are'} in draft. Learners see a course in the app once it is published.</p>
                </div>
              </div>
              <button type="button" onClick={act.onDrafts} className={cx(primaryBtn, '!rounded-full !px-5 !py-2.5')}>Review drafts<ArrowRight className="h-4 w-4" /></button>
            </Card>
          )}
          <div className="catalogue-summary grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="flex flex-col justify-between gap-6 p-7 xl:col-span-5">
              <div>
                <h2 className={cx('text-[16px] font-semibold', ink1)}>Courses</h2>
                <p className={cx('text-[12px]', ink2)}>Where your catalogue stands</p>
                {/* Three figures, each opening the course list. */}
                <dl className="mt-5 grid grid-cols-3">
                  {[
                    ['Live', x.live, ink1],
                    ['To fix', x.fixCount, x.fixCount ? 'text-[var(--ff-loss)]' : ink1],
                    ['In draft', x.drafts, ink1],
                  ].map(([label, n, tone], i) => (
                    <button key={label} type="button" onClick={act.onCourses} className={cx('group text-left', i > 0 && 'border-l border-[var(--ff-divider)] pl-5')}>
                      <dd className={cx('text-[48px] font-bold leading-none tracking-tight tabular-nums', tone)}>{num(n)}</dd>
                      <dt className={cx('mt-2 text-[14px] group-hover:text-[var(--ff-text-1)]', ink2)}>{label}</dt>
                    </button>
                  ))}
                </dl>
              </div>
              <CatalogueSplit x={x} />
              <div className="flex items-center gap-4">
                <button type="button" onClick={act.onNew} className={cx(primaryBtn, 'flex-1 justify-center !rounded-full !py-2.5')}><Plus className="h-4 w-4" />New course</button>
                <button type="button" onClick={act.onCourses} className={cx('inline-flex h-10 shrink-0 items-center gap-1 rounded-full px-2 text-[14px] font-semibold hover:text-[var(--ff-link)]', ink1)}>All courses<ArrowRight className="h-3.5 w-3.5" /></button>
              </div>
            </Card>

            <Card className="p-6 xl:col-span-4">
              <h2 className={cx('text-[16px] font-semibold', ink1)}>Needs attention</h2>
              <p className={cx('mb-3 text-[12px]', ink2)}>Open a course to fix it</p>
              {x.attention.length ? (
                <ul className="space-y-2">
                  {x.attention.slice(0, 3).map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => act.onOpen(a.id)} className="group flex w-full items-center gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--ff-surface)_55%,transparent)] px-3 py-2.5 text-left hover:bg-[var(--ff-surface)]">
                        <Thumb src={x.courses.find((c) => c.id === a.id)?.photo} className="h-10 w-10 rounded-full" />
                        <span className="min-w-0 flex-1"><span className={cx('block truncate text-[14px] font-medium', ink1)}>{a.title}</span><span className={cx('block truncate text-[12px]', ink2)}>{a.issues[0]}{a.issues.length > 1 ? ` · ${a.issues.length - 1} more` : ''}</span></span>
                        <ChevronRight className={cx('h-4 w-4', ink3)} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className={cx('py-6 text-[14px]', ink2)}>Nothing to fix.</p>}
              {x.attention.length > 3 && <button type="button" onClick={act.onCourses} className={cx('mt-1 inline-flex h-8 items-center rounded-md text-[12px] font-medium hover:text-[var(--ff-text-1)]', ink2)}>and {x.attention.length - 3} more</button>}
            </Card>

            <Card className="p-6 xl:col-span-3">
              <div className="flex items-start justify-between gap-2"><h2 className={cx('text-[16px] font-semibold', ink1)}>Uploads</h2><button type="button" onClick={act.onLibrary} aria-label="Video library" className={cx('flex h-8 w-8 items-center justify-center rounded-full border border-[var(--ff-border)] hover:bg-[var(--ff-primary)] hover:text-white', ink2)}><ArrowRight className="h-4 w-4" /></button></div>
              {x.uploads.error ? (
                <div className="flex flex-col items-start gap-2 py-4">
                  <p className={cx('text-[14px]', ink1)}>Couldn&apos;t load the uploads.</p>
                  <p className={cx('text-[12px]', ink2)}>The rest of the page is up to date.</p>
                  <button type="button" onClick={act.onRetryUploads} className={cx('mt-1 inline-flex items-center gap-1.5 rounded-full border border-[var(--ff-border)] px-3.5 py-1.5 text-[12px] font-semibold hover:bg-[var(--ff-hover)]', ink1)}><RefreshCw className="h-3.5 w-3.5" />Try again</button>
                </div>
              ) : x.uploads.loaded && x.uploads.total === 0 ? (
                <div className="flex flex-col items-start gap-2 py-4">
                  <NoVideosArt />
                  <p className={cx('text-[14px] font-medium', ink1)}>No videos yet</p>
                  <p className={cx('text-[12px]', ink2)}>Add lessons to a course to upload their videos.</p>
                  <button type="button" onClick={act.onCourses} className={cx('mt-1 inline-flex items-center gap-1 text-[14px] font-semibold hover:text-[var(--ff-link)]', ink1)}>Open a course<ArrowRight className="h-3.5 w-3.5" /></button>
                </div>
              ) : (
                <>
                  <p className={cx('mt-1 text-[30px] font-bold leading-none tabular-nums', ink1)}>{num(x.uploads.total)}</p>
                  <p className={cx('mb-4 text-[12px]', ink2)}>lesson videos · {x.uploads.streaming}% stream adaptively</p>
                  <UploadBar u={x.uploads} />
                </>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {/* The two enrolment figures carry their change: the window against the one before it, and
                the all-time total against where it stood before this window. */}
            {[
              ['Complete courses', num(x.doneCount)],
              ['Lesson rating', x.rating],
              ['Enrolled · 30 days', num(x.enrolNow), { ...changeOf(x.enrolNow, x.enrolWas), vs: `the ${x.enrolDays} days before` }],
              ['Enrolled · all time', num(x.enrolAll), { ...changeOf(x.enrolAll, x.enrolAll - x.enrolNow), vs: `${x.enrolDays} days ago` }],
            ].map(([k, v, ch]) => (
              <Card key={k} className="flex items-center justify-between gap-3 !rounded-full px-6 py-3">
                <span className={cx('truncate text-[14px]', ink2)}>{k}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {ch && <Change {...ch} />}
                  <span className={cx('text-[16px] font-semibold tabular-nums', ink1)}>{v}</span>
                </span>
              </Card>
            ))}
          </div>

          <ShelfRow m={m} onOpen={act.onOpen} sortable fixes={fixes} detailed />
        </>
      )}
    </div>
  );
}

const bone = 'animate-pulse rounded-full bg-[var(--ff-sunken)]';

/**
 * Loading: the page as it will be. Everything that needs no data (titles, labels, buttons, the
 * sort switch) shows at once; only the numbers and the course rows wait, as placeholders.
 */
function GlassSkeleton({ act }) {
  const num = (w = 'w-14', h = 'h-12') => <span className={cx('block animate-pulse rounded-xl bg-[var(--ff-sunken)]', w, h)} />;
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading the dashboard">
      <div className="catalogue-summary grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="flex flex-col justify-between gap-6 p-7 xl:col-span-5">
          <div>
            <h2 className={cx('text-[16px] font-semibold', ink1)}>Courses</h2>
            <p className={cx('text-[12px]', ink2)}>Where your catalogue stands</p>
            <dl className="mt-5 grid grid-cols-3">
              {['Live', 'To fix', 'In draft'].map((label, i) => (
                <div key={label} className={cx(i > 0 && 'border-l border-[var(--ff-divider)] pl-5')}>
                  <dd>{num()}</dd>
                  <dt className={cx('mt-2 text-[14px]', ink2)}>{label}</dt>
                </div>
              ))}
            </dl>
          </div>
          <CatalogueSplit />
          <div className="flex items-center gap-4">
            <button type="button" onClick={act.onNew} className={cx(primaryBtn, 'flex-1 justify-center !rounded-full !py-2.5')}><Plus className="h-4 w-4" />New course</button>
            <button type="button" onClick={act.onCourses} className={cx('inline-flex h-10 shrink-0 items-center gap-1 rounded-full px-2 text-[14px] font-semibold hover:text-[var(--ff-link)]', ink1)}>All courses<ArrowRight className="h-3.5 w-3.5" /></button>
          </div>
        </Card>

        <Card className="p-6 xl:col-span-4">
          <h2 className={cx('text-[16px] font-semibold', ink1)}>Needs attention</h2>
          <p className={cx('mb-3 text-[12px]', ink2)}>Open a course to fix it</p>
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
                <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--ff-sunken)]" style={{ animationDelay: `${i * 120}ms` }} />
                <span className="flex-1 space-y-2"><span className={cx(bone, 'block h-3.5 w-3/4')} /><span className={cx(bone, 'block h-3 w-1/2')} /></span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 xl:col-span-3">
          <div className="flex items-start justify-between gap-2"><h2 className={cx('text-[16px] font-semibold', ink1)}>Uploads</h2><button type="button" onClick={act.onLibrary} aria-label="Video library" className={cx('flex h-8 w-8 items-center justify-center rounded-full border border-[var(--ff-border)] hover:bg-[var(--ff-primary)] hover:text-white', ink2)}><ArrowRight className="h-4 w-4" /></button></div>
          <div className="mt-1">{num('w-16', 'h-8')}</div>
          <p className={cx('mb-4 mt-1 text-[12px]', ink2)}>lesson videos</p>
          <span className={cx(bone, 'block h-2 w-full')} />
          <dl className="mt-3 space-y-2 text-[14px]">
            {['Ready', 'Served as uploaded', 'Processing', 'Upload failed'].map((label) => (
              <div key={label} className="flex items-center justify-between">
                <dt className={cx('flex items-center gap-2', ink2)}><span className="h-2 w-2 rounded-full bg-[var(--ff-border-strong)]" />{label}</dt>
                <dd><span className={cx(bone, 'block h-3 w-6')} /></dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {['Complete courses', 'Lesson rating', 'Enrolled · 30 days', 'Enrolled · all time'].map((label) => (
          <Card key={label} className="flex items-center justify-between gap-3 !rounded-full px-6 py-3"><span className={cx('truncate text-[14px]', ink2)}>{label}</span><span className={cx(bone, 'block h-4 w-10')} /></Card>
        ))}
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className={cx('text-[16px] font-semibold', ink1)}>Your catalogue</h2><p className={cx('mt-0.5 text-[12px]', ink2)}>Open a course to edit it</p></div>
          <div className="inline-flex rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] p-0.5 opacity-60">
            {['Most enrolled', 'Newest sign-ups', 'Best rated'].map((label, i) => <span key={label} className={cx('rounded-md px-2.5 py-1 text-[12px] font-medium', i === 0 ? 'bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]' : ink2)}>{label}</span>)}
          </div>
        </div>
        <div className="mt-4 flex gap-3 overflow-hidden">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="w-[250px] shrink-0 overflow-hidden rounded-xl border border-[var(--ff-border)]">
              <div className="h-36 animate-pulse bg-[var(--ff-sunken)]" style={{ animationDelay: `${i * 90}ms` }} />
              <div className="space-y-2 p-3"><span className={cx(bone, 'block h-3.5 w-4/5')} /><span className={cx(bone, 'block h-3 w-1/2')} /><span className={cx(bone, 'block h-3 w-2/3')} /></div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/** Empty: no course yet, so the page is one invitation to put the first one up. */
function FirstCourse({ act }) {
  const steps = [['1', 'Create the course', 'Title, level, price and cover'], ['2', 'Add lessons', 'Upload each recorded video'], ['3', 'Publish', 'Learners see it in the app']];
  return (
    <Card className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          <EmptyCoursesArt className="hidden shrink-0 sm:block" />
          <div><h2 className={cx('text-[16px] font-semibold', ink1)}>No courses yet</h2><p className={cx('text-[14px]', ink2)}>Put your first recorded course up. Figures, uploads and fixes show here once it is in.</p></div>
        </div>
        <button type="button" onClick={act.onNew} className={cx(primaryBtn, '!rounded-full !px-5 !py-2.5')}><Plus className="h-4 w-4" />New course</button>
      </div>
      <ol className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {steps.map(([n, title, note]) => (
          <li key={n} className="flex items-start gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--ff-sunken)_70%,transparent)] p-4">
            <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ff-surface)] text-[12px] font-bold', ink1)}>{n}</span>
            <span><span className={cx('block text-[14px] font-semibold', ink1)}>{title}</span><span className={cx('block text-[12px]', ink2)}>{note}</span></span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
