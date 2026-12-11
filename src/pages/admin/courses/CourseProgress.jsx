import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Loader2, Users, Trophy, TrendingUp, BookOpen } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import { formatNumber, formatShortDateTime } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import { panelBasePath } from '@/lib/panel';
import PageIcon from '@/components/console/PageIcon';

const PAGE_SIZE = 25;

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
  const showSkeleton = loading && !hasCached(`course-progress:${id}:users`);
  const isRefreshing = loading && !showSkeleton;
  // Stable functions; a slower response for an older learner page is dropped.
  const { begin, isLatest } = useLatestRequest();
  // The course the shown page belongs to, and the page restored on open.
  const pageCourseId = useRef(id);
  const restoredSkip = useRef(skip);

  const loadCourse = useCallback(async () => {
    try {
      const res = await api.get(`/courses/${id}`);
      setCourse(res.course || res);
    } catch {
      toast.error('Failed to load course');
    }
  }, [id, setCourse]);

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.get(`/courses/${id}/progress-summary`);
      setSummary(res);
    } catch (err) {
      if (err?.status !== 404) toast.error('Failed to load progress summary');
    }
  }, [id, setSummary]);

  const loadUsers = useCallback(
    async (nextSkip = 0) => {
      const reqId = begin();
      try {
        setLoading(true);
        const res = await api.get(`/courses/${id}/progress-users`, {
          params: { skip: nextSkip, limit: PAGE_SIZE },
        });
        if (!isLatest(reqId)) return;
        setUsers(res.users || []);
        setTotal(res.total || 0);
        setSkip(nextSkip);
      } catch {
        if (!isLatest(reqId)) return;
        toast.error('Failed to load learners');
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
        <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--ff-text-1)]"><PageIcon />
          {course?.title || 'Course progress'}
        </h1>
        {course && (
          <p className="text-sm text-[var(--ff-text-2)] mt-1">
            {course.moduleCount ?? 0} modules · {course.videoCount ?? 0} videos ·{' '}
            <span className="capitalize">{course.state}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Metric
          icon={Users}
          label="Learners with progress"
          value={summary ? formatNumber(summary.distinctUsers) : '—'}
          accent="bg-[var(--ff-primary-soft)] text-[var(--ff-link)]"
        />
        <Metric
          icon={Trophy}
          label="Finished the course"
          value={summary ? formatNumber(summary.usersFinished) : '—'}
          accent="bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]"
        />
        <Metric
          icon={TrendingUp}
          label="Average progress"
          value={summary ? `${summary.averageProgressPct}%` : '—'}
          accent="bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]"
        />
        <Metric
          icon={BookOpen}
          label="Total topics"
          value={summary ? formatNumber(summary.totalTopics) : '—'}
          accent="bg-[var(--ff-primary-soft)] text-[var(--ff-link)]"
        />
      </div>

      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)]">
              Learners <span className="text-xs text-[var(--ff-text-2)]">({total})</span>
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
                {showSkeleton && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--ff-text-2)] text-sm">
                      <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Loading…
                    </td>
                  </tr>
                )}
                {!showSkeleton && users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--ff-text-2)] text-sm">
                      No one has made progress yet.
                    </td>
                  </tr>
                )}
                {!showSkeleton &&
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
                        {row.completedTopics} / {row.totalTopics}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <ProgressBar pct={row.progressPct} />
                          <span className="text-xs text-[var(--ff-text-2)] w-10 text-right">
                            {row.progressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                        {row.averageVideoProgressPct}%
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
                className="text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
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
                className="text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
              >
                Next
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
