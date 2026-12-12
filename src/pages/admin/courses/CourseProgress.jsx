import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Users, Trophy, TrendingUp, BookOpen } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { formatNumber, formatShortDateTime } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import { panelBasePath } from '@/lib/panel';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState, StaleNote, StatePanel, TableState } from '@/components/console/StatePanel';

const PAGE_SIZE = 25;

// "42%" or "—": a missing figure never shows as NaN or undefined.
const pct = (v) => (v == null || !Number.isFinite(Number(v)) ? '—' : `${Math.round(Number(v) * 10) / 10}%`);
const count = (v) => (v == null || !Number.isFinite(Number(v)) ? '—' : formatNumber(v));

function Metric({ icon: Icon, label, value, accent }) {
  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4 flex items-center gap-3">
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center ${accent}`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <div className="text-xs text-[var(--ff-text-2)]">{label}</div>
          <div className="text-lg font-semibold text-[var(--ff-text-1)]">
            {value}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ProgressBar({ pct }) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  return (
    <div className="w-full h-2 rounded-full bg-[var(--ff-sunken)] overflow-hidden">
      <div
        className="h-2 rounded-full bg-[var(--ff-primary)]"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export default function CourseProgress() {
  const { id } = useParams();
  const location = useLocation();
  const basePath = panelBasePath(location.pathname);
  // Cached per course so reopening this page shows the last numbers and
  // learner page at once while they refresh in the background.
  const [course, setCourse] = useCachedState(`course-progress:${id}:course`, null);
  const [summary, setSummary] = useCachedState(`course-progress:${id}:summary`, null);
  const [users, setUsers] = useCachedState(`course-progress:${id}:users`, []);
  const [total, setTotal] = useCachedState(`course-progress:${id}:total`, 0);
  const [skip, setSkip] = useCachedState(`course-progress:${id}:skip`, 0);
  const [loading, setLoading] = useState(true);
  const [courseError, setCourseError] = useState(false);
  const [summaryError, setSummaryError] = useState(false);
  const [usersError, setUsersError] = useState(false);
  const showSkeleton = loading && !hasCached(`course-progress:${id}:users`);
  const isRefreshing = loading && !showSkeleton;
  // Stable functions; a slower response for an older learner page is dropped.
  const { begin, isLatest } = useLatestRequest();
  // The course the shown page belongs to, and the page restored on open.
  const pageCourseId = useRef(id);
  const restoredSkip = useRef(skip);

  const loadCourse = useCallback(async () => {
    setCourseError(false);
    try {
      const res = await api.get(`/courses/${id}`);
      setCourse(res.course || res);
    } catch {
      setCourseError(true);
    }
  }, [id, setCourse]);

  const loadSummary = useCallback(async () => {
    setSummaryError(false);
    try {
      const res = await api.get(`/courses/${id}/progress-summary`);
      setSummary(res);
    } catch {
      // The API client rejects with the message only, so a missing summary and a failed read
      // look alike; the figures show dashes with Try again.
      setSummaryError(true);
    }
  }, [id, setSummary]);

  const loadUsers = useCallback(
    async (nextSkip = 0) => {
      const reqId = begin();
      try {
        setLoading(true);
        setUsersError(false);
        const res = await api.get(`/courses/${id}/progress-users`, {
          params: { skip: nextSkip, limit: PAGE_SIZE },
        });
        if (!isLatest(reqId)) return;
        setUsers(res.users || []);
        setTotal(res.total || 0);
        setSkip(nextSkip);
      } catch {
        if (!isLatest(reqId)) return;
        setUsersError(true);
      } finally {
        if (isLatest(reqId)) setLoading(false);
      }
    },
    [id, begin, isLatest, setUsers, setTotal, setSkip],
  );

  useEffect(() => {
    loadCourse();
    loadSummary();
    // On open, refresh the learner page the admin was on; another course
    // starts on the first page.
    const keepPage = pageCourseId.current === id;
    pageCourseId.current = id;
    loadUsers(keepPage ? restoredSkip.current : 0);
  }, [loadCourse, loadSummary, loadUsers, id]);

  // States, in order: loading (skeleton rows), couldn't load with nothing cached, no learners yet.
  const usersMissing = usersError && !hasCached(`course-progress:${id}:users`);
  const nothing = usersMissing && courseError && !course;
  const stale = usersError && !usersMissing;
  const retryAll = () => {
    loadCourse();
    loadSummary();
    loadUsers(skip);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Link
          to={`${basePath}/courses`}
          className="inline-flex items-center gap-1 text-sm text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to courses
        </Link>
      </div>

      <div>
        <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
          {course?.title || 'Course progress'}
        </h1>
        {course && (
          <p className="text-sm text-[var(--ff-text-2)] mt-1">
            {course.moduleCount ?? 0} modules · {course.videoCount ?? 0} videos ·{' '}
            <span className="capitalize">{course.state}</span>
          </p>
        )}
      </div>

      {stale && <StaleNote onRetry={() => loadUsers(skip)} what="the last learners" />}

      {nothing ? (
        <ErrorState card what="the course progress" onRetry={retryAll} retrying={loading} />
      ) : (
      <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Metric
          icon={Users}
          label="Learners with progress"
          value={count(summary?.distinctUsers)}
          accent="bg-[var(--ff-primary-soft)] text-[var(--ff-link)]"
        />
        <Metric
          icon={Trophy}
          label="Finished the course"
          value={count(summary?.usersFinished)}
          accent="bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]"
        />
        <Metric
          icon={TrendingUp}
          label="Average progress"
          value={pct(summary?.averageProgressPct)}
          accent="bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]"
        />
        <Metric
          icon={BookOpen}
          label="Total topics"
          value={count(summary?.totalTopics)}
          accent="bg-[var(--ff-primary-soft)] text-[var(--ff-link)]"
        />
      </div>
      {summaryError && !summary && (
        <p role="status" className="text-[12px] text-[var(--ff-text-2)]">
          Couldn’t load the summary figures.{' '}
          <button type="button" onClick={loadSummary} className="font-semibold text-[var(--ff-link)] hover:underline">Try again</button>
        </p>
      )}

      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)]">
              Learners {!usersMissing && <span className="text-xs text-[var(--ff-text-2)]">({count(total)})</span>}
            </h3>
          </div>

          <div className="overflow-x-auto -mx-4">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
                <tr>
                  <th className="px-4 py-2.5 font-medium text-xs">User</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Topics</th>
                  <th className="px-4 py-2.5 font-medium w-1/3 text-xs">Progress</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Avg video %</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Last activity</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton && Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} aria-busy="true">
                    <td className="px-4 py-2.5"><div className="h-4 w-36 animate-pulse rounded bg-[var(--ff-sunken)]" /><div className="mt-1.5 h-3 w-44 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-2.5"><div className="h-4 w-12 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-2.5"><div className="h-2 w-full animate-pulse rounded-full bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-2.5"><div className="h-4 w-10 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-2.5"><div className="h-3 w-24 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                  </tr>
                ))}
                {!showSkeleton && usersMissing && (
                  <TableState colSpan={5}><ErrorState compact what="the learners" onRetry={() => loadUsers(skip)} retrying={loading} /></TableState>
                )}
                {!showSkeleton && !usersMissing && users.length === 0 && (
                  <TableState colSpan={5}><StatePanel compact art="people" title="No learners yet" text="Learners show here once they start a lesson in this course." /></TableState>
                )}
                {!showSkeleton && !usersMissing &&
                  users.map((row) => (
                    <tr key={row.userId} className="hover:bg-[var(--ff-hover)]">
                      <td className="px-4 py-2.5">
                        <div className="text-[var(--ff-text-1)]">
                          {row.userName || '—'}
                        </div>
                        <div className="text-[11px] text-[var(--ff-text-2)]">
                          {row.userEmail || row.userId}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-1)] whitespace-nowrap">
                        {count(row.completedTopics)} / {count(row.totalTopics)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <ProgressBar pct={row.progressPct} />
                          <span className="text-xs text-[var(--ff-text-2)] w-10 text-right">
                            {pct(row.progressPct)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                        {pct(row.averageVideoProgressPct)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] whitespace-nowrap">
                        {formatShortDateTime(row.lastActivityAt)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={skip === 0 || loading}
                onClick={() => loadUsers(Math.max(0, skip - PAGE_SIZE))}
                className="h-8 rounded-lg px-3 text-xs text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
              >
                Previous
              </button>
              <div className="text-xs text-[var(--ff-text-2)]">
                {skip + 1}–{Math.min(skip + PAGE_SIZE, total)} of {total}
              </div>
              <button
                type="button"
                disabled={skip + PAGE_SIZE >= total || loading}
                onClick={() => loadUsers(skip + PAGE_SIZE)}
                className="h-8 rounded-lg px-3 text-xs text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
              >
                Next
              </button>
            </div>
          )}
        </CardContent>
      </Card>
      </>
      )}
    </div>
  );
}
