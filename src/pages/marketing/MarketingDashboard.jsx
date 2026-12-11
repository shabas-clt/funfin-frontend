import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen, UserPlus, Users, Star, AlertTriangle, CheckCircle2,
  TrendingUp, TrendingDown, Minus, RefreshCw, ImageOff, Plus,
} from 'lucide-react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  Tooltip, Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useCachedState } from '@/lib/pageCache';
import { api } from '@/api/axios';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { formatNumber, formatChartDay, parseServerDate, formatShortDate } from '@/lib/format';
import { panelBasePath } from '@/lib/panel';
import PageIcon from '@/components/console/PageIcon';
import VideoLibrary from './VideoLibrary';
import { roleColors, withAlpha } from '@/lib/roleColors';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

// Course catalogue and learner response for the marketing panel. One request,
// GET /course-dashboard: no revenue and no learner names, by design.

const WINDOW_OPTIONS = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
];

const CARD = 'rounded-2xl';

const stateBadge = (state) => (state === 'published'
  ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
  : 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]');

/** "+40% vs previous 30 days", or a plain note when there is nothing to compare. */
function trendOf(current, previous, days) {
  if (!previous) {
    return current > 0
      ? { dir: 'up', text: `${formatNumber(current)} in the last ${days} days` }
      : { dir: 'flat', text: `None in the last ${days} days` };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { dir: 'flat', text: `Same as the previous ${days} days` };
  return {
    dir: pct > 0 ? 'up' : 'down',
    text: `${pct > 0 ? '+' : ''}${pct}% vs previous ${days} days`,
  };
}

function Stars({ value, className = 'w-3.5 h-3.5' }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`${className} ${i <= Math.round(value) ? 'fill-[var(--ff-star)] text-[var(--ff-star)]' : 'text-[var(--ff-text-3)]'}`}
        />
      ))}
    </span>
  );
}

function StatCard({ title, value, hint, icon: Icon, tone, trend }) {
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;
  const trendColor = trend === 'up' ? 'text-[var(--ff-profit)]' : trend === 'down' ? 'text-[var(--ff-loss)]' : 'text-[var(--ff-text-3)]';
  return (
    <Card className={CARD}>
      <CardContent className="p-5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">{title}</span>
        <div className="flex items-center gap-4 mt-3">
          <div className={`w-12 h-12 shrink-0 rounded-full flex items-center justify-center ${tone.bg}`}>
            <Icon className={`w-6 h-6 ${tone.fg}`} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[28px] font-bold leading-tight tracking-tight tabular-nums truncate text-[var(--ff-text-1)]">{value}</h3>
            <div className={`flex items-center gap-1 text-[11px] mt-1 font-medium ${trendColor}`}>
              {trend && <TrendIcon className="w-3 h-3 shrink-0" />}
              <span className="truncate">{hint}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SectionTitle({ children, aside }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="text-[16px] font-bold text-[var(--ff-text-1)]">{children}</h2>
      {aside}
    </div>
  );
}

function EmptyNote({ icon: Icon = BookOpen, children }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 text-sm text-[var(--ff-text-2)] gap-2">
      <Icon className="w-6 h-6 text-[var(--ff-text-3)]" />
      <p className="max-w-xs">{children}</p>
    </div>
  );
}

export default function MarketingDashboard() {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { admin } = useAuth();
  const isDark = theme === 'dark';

  // Cached so coming back shows the last numbers at once while they refresh.
  const [days, setDays] = useCachedState('marketing-dashboard:days', 30);
  const [data, setData] = useCachedState('marketing-dashboard:data', null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    api
      .get('/course-dashboard', { params: { days } })
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [days, reloadKey, setData]);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);
  // Shown to marketing at /marketing/dashboard and to admins at /admin/course-insights;
  // course links stay inside whichever panel it is open in.
  const base = panelBasePath(useLocation().pathname);
  const openCourse = useCallback((id) => navigate(`${base}/courses/${id}/edit`), [navigate, base]);

  // The cached copy may be for another window; only show it while it matches.
  const current = data && data.windowDays === days ? data : null;
  const showSkeleton = loading && !current;

  const palette = useMemo(() => ({
    line: roleColors(isDark).series1,
    fill: withAlpha(roleColors(isDark).series1, 0.22),
    grid: roleColors(isDark).divider,
    ticks: roleColors(isDark).text3,
    pointBg: roleColors(isDark).surface,
  }), [isDark]);

  const chartData = useMemo(() => {
    const points = current?.timeseries || [];
    return {
      labels: points.map((p) => formatChartDay(p.date)),
      datasets: [{
        fill: true,
        data: points.map((p) => p.enrolments),
        borderColor: palette.line,
        backgroundColor: palette.fill,
        tension: 0.35,
        pointBackgroundColor: palette.pointBg,
        pointBorderColor: palette.line,
        pointBorderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 5,
      }],
    };
  }, [current, palette]);

  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: palette.ticks, maxTicksLimit: 10 } },
      y: {
        beginAtZero: true,
        border: { display: false },
        grid: { borderDash: [4, 4], color: palette.grid },
        ticks: { color: palette.ticks, precision: 0 },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `${formatNumber(ctx.parsed.y)} enrolment${ctx.parsed.y === 1 ? '' : 's'}`,
        },
      },
    },
  }), [palette]);

  const cards = useMemo(() => {
    if (!current) return [];
    const { catalogue, enrolments, ratings } = current;
    const trend = trendOf(enrolments.inWindow, enrolments.previousWindow, days);
    return [
      {
        title: 'Published courses',
        value: formatNumber(catalogue.published),
        hint: [
          `${formatNumber(catalogue.draft)} draft`,
          `${formatNumber(catalogue.lessons)} lessons`,
          catalogue.hours > 0 ? `${catalogue.hours} h` : null,
        ].filter(Boolean).join(' • '),
        icon: BookOpen,
        tone: { bg: 'bg-[var(--ff-primary-soft)]', fg: 'text-[var(--ff-link)]' },
      },
      {
        title: 'New enrolments',
        value: formatNumber(enrolments.inWindow),
        hint: trend.text,
        trend: trend.dir,
        icon: UserPlus,
        tone: { bg: 'bg-[var(--ff-primary-soft)]', fg: 'text-[var(--ff-link)]' },
      },
      {
        title: 'Total enrolments',
        value: formatNumber(enrolments.total),
        hint: `${formatNumber(enrolments.completed)} completed`,
        icon: Users,
        tone: { bg: 'bg-[var(--ff-primary-soft)]', fg: 'text-[var(--ff-link)]' },
      },
      {
        title: 'Average lesson rating',
        value: ratings.average != null ? `${ratings.average.toFixed(1)} / 5` : 'No reviews',
        hint: `${formatNumber(ratings.count)} reviews • ${formatNumber(ratings.inWindow)} new`,
        icon: Star,
        tone: { bg: 'bg-[var(--ff-warning-soft)]', fg: 'text-[var(--ff-star)]' },
      },
    ];
  }, [current, days]);

  const attention = current?.attention || [];
  const topCourses = current?.topCourses || [];
  const reviews = current?.recentReviews || [];
  const noEnrolmentsInWindow = current && current.enrolments.inWindow === 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--ff-text-1)]"><PageIcon />
            Welcome back, <span className="text-[var(--ff-link)] font-bold">{admin?.fullName || 'there'}</span>!
          </h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">How your courses are doing</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] p-1">
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setDays(opt.value)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  opt.value === days
                    ? 'bg-[var(--ff-primary)] text-white shadow-sm'
                    : 'text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Button
            onClick={() => navigate(`${base}/courses/new`)}
            className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white h-9"
          >
            <Plus className="w-4 h-4 mr-1" /> New course
          </Button>
        </div>
      </div>

      {failed && !current && (
        <Card className={CARD}>
          <CardContent className="p-8 flex flex-col items-center text-center gap-3">
            <AlertTriangle className="w-7 h-7 text-[var(--ff-star)]" />
            <p className="text-sm text-[var(--ff-text-2)]">The dashboard couldn&apos;t load.</p>
            <Button variant="outline" onClick={retry}>
              <RefreshCw className="w-4 h-4 mr-1" /> Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {(showSkeleton || current) && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {showSkeleton
              ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[118px] rounded-2xl" />)
              : cards.map((c) => <StatCard key={c.title} {...c} />)}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <Card className={`lg:col-span-3 ${CARD}`}>
              <CardContent className="p-5">
                <SectionTitle>Enrolments by day</SectionTitle>
                <div className="h-[260px] w-full relative">
                  {showSkeleton ? (
                    <Skeleton className="w-full h-full rounded-lg" />
                  ) : (
                    <>
                      <Line data={chartData} options={chartOptions} />
                      {noEnrolmentsInWindow && (
                        <p className="absolute inset-0 flex items-center justify-center text-sm text-[var(--ff-text-2)] pointer-events-none">
                          No enrolments in this period
                        </p>
                      )}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className={`lg:col-span-2 ${CARD}`}>
              <CardContent className="p-5">
                <SectionTitle
                  aside={!showSkeleton && attention.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]">
                      {attention.length}
                    </span>
                  )}
                >
                  Needs attention
                </SectionTitle>
                {showSkeleton ? (
                  <div className="space-y-3">
                    {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
                  </div>
                ) : attention.length === 0 ? (
                  <EmptyNote icon={CheckCircle2}>Every course has lessons, a cover, a description and working videos.</EmptyNote>
                ) : (
                  <ul className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {attention.map((a) => (
                      <li key={a.id}>
                        <button
                          onClick={() => openCourse(a.id)}
                          className="w-full text-left rounded-xl border border-[var(--ff-border)] hover:border-[var(--ff-border)] hover:bg-[var(--ff-hover)] transition-colors p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[var(--ff-text-1)] truncate">{a.title}</span>
                            <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold ${stateBadge(a.state)}`}>{a.state}</span>
                          </div>
                          <ul className="mt-1.5 space-y-0.5">
                            {a.issues.map((issue) => (
                              <li key={issue} className="flex items-start gap-1.5 text-xs text-[var(--ff-text-2)]">
                                <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0 text-[var(--ff-star)]" />
                                <span>{issue}</span>
                              </li>
                            ))}
                          </ul>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className={CARD}>
            <CardContent className="p-0">
              <div className="p-5 pb-0">
                <SectionTitle aside={<span className="text-xs text-[var(--ff-text-2)]">By total enrolments</span>}>
                  Top courses
                </SectionTitle>
              </div>
              {showSkeleton ? (
                <div className="p-5 pt-0 space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}
                </div>
              ) : topCourses.length === 0 ? (
                <EmptyNote>No courses yet. Create one to see it here.</EmptyNote>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead>
                      <tr className="text-left text-xs text-[var(--ff-text-2)] border-b border-[var(--ff-border)]">
                        <th className="px-4 py-2.5 font-medium text-xs">Course</th>
                        <th className="px-3 py-2.5 font-medium text-xs">Status</th>
                        <th className="px-3 py-2.5 font-medium text-right text-xs">Lessons</th>
                        <th className="px-3 py-2.5 font-medium text-right text-xs">Enrolments</th>
                        <th className="px-3 py-2.5 font-medium text-right text-xs">New ({days}d)</th>
                        <th className="px-3 py-2.5 font-medium text-right text-xs">Completed</th>
                        <th className="px-4 py-2.5 font-medium text-xs">Rating</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topCourses.map((c) => (
                        <tr
                          key={c.id}
                          onClick={() => openCourse(c.id)}
                          className="border-b last:border-0 border-[var(--ff-border)] hover:bg-[var(--ff-hover)] cursor-pointer"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {c.photo ? (
                                <img src={c.photo} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" loading="lazy" />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-[var(--ff-sunken)] flex items-center justify-center shrink-0">
                                  <ImageOff className="w-4 h-4 text-[var(--ff-text-3)]" />
                                </div>
                              )}
                              <span className="font-medium text-[var(--ff-text-1)] truncate max-w-[260px]">{c.title}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${stateBadge(c.state)}`}>{c.state}</span>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">{formatNumber(c.lessons)}</td>
                          <td className="px-3 py-3 text-right tabular-nums font-semibold text-[var(--ff-text-1)]">{formatNumber(c.enrolments)}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{formatNumber(c.newEnrolments)}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{formatNumber(c.completed)}</td>
                          <td className="px-4 py-3">
                            {c.averageRating != null ? (
                              <span className="inline-flex items-center gap-1.5">
                                <Stars value={c.averageRating} />
                                <span className="text-xs text-[var(--ff-text-2)] tabular-nums">
                                  {c.averageRating.toFixed(1)} ({formatNumber(c.reviewCount)})
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-[var(--ff-text-3)]">No reviews</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <VideoLibrary onOpenCourse={openCourse} />

          <Card className={CARD}>
            <CardContent className="p-5">
              <SectionTitle>Latest lesson reviews</SectionTitle>
              {showSkeleton ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
                </div>
              ) : reviews.length === 0 ? (
                <EmptyNote icon={Star}>No reviews yet. Learners can rate each lesson in the app.</EmptyNote>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {reviews.map((r, i) => (
                    <div key={`${r.courseId}-${r.createdAt}-${i}`} className="rounded-xl border border-[var(--ff-border)] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <Stars value={r.rating} />
                        <span className="text-[11px] text-[var(--ff-text-3)]">{formatShortDate(parseServerDate(r.createdAt))}</span>
                      </div>
                      <p className="mt-2 text-sm text-[var(--ff-text-1)] line-clamp-3 break-words">
                        {r.comment || <span className="italic text-[var(--ff-text-3)]">No comment</span>}
                      </p>
                      <p className="mt-2 text-[11px] text-[var(--ff-text-2)] truncate">
                        {r.courseTitle || 'Deleted course'}{r.lessonTitle ? ` • ${r.lessonTitle}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
