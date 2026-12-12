import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertTriangle, Archive, BookOpen, CheckCircle2, Clock, Coins, CreditCard, GraduationCap,
  ShieldAlert, ShieldCheck, Star, TrendingUp, Users, Wallet,
} from 'lucide-react';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { C, ShareList, money, num } from '../../analytics/kit';
import { Donut, FillCircle, Gauge, RankBars, SegmentBar, TrendChart } from '../../analytics/charts';
import { ErrorState, StatePanel } from '@/components/console/StatePanel';

/**
 * By module's content, apart from how it is drawn: for each team tab, its figures (grouped) and its
 * report panels. Every trial design renders this same model, so the designs differ in layout only
 * and never in what they claim.
 *
 * A figure: { id, icon, label, value, format, sub, tone, delta, deltaBy, deltaVs, series, seriesKind, pct, share, lead }.
 *   series: daily values for a sparkline; pct: 0–100 for a ring; share: 0–1 of its group's total
 *   (same unit only); lead: the tab's headline figure.
 * A panel: { id, group, title, sub, action, size: 'wide' | 'narrow' | 'full', center, minHeight, node }.
 */

export const DAYS = 30;
export const TABS = [
  { key: 'superadmin', label: 'Super admin' },
  { key: 'admin', label: 'Admin' },
  { key: 'it', label: 'IT' },
  { key: 'marketing', label: 'Marketing' },
];
// Links saved before the page was grouped by team still open the right one.
export const OLD_TABS = { learning: 'admin', community: 'admin', money: 'superadmin', markets: 'it' };
export const TEAM_NOTE = {
  superadmin: 'Money coming in, staff accounts and learner accounts.',
  admin: 'Courses, learners and the community queue.',
  it: 'The markets lab: practice trading on live prices.',
  marketing: 'The catalogue, enrolments and what to fix before promoting a course.',
};
const METHOD_LABELS = { apple: 'App Store', google: 'Google Play', google_play: 'Google Play', stripe: 'Stripe (web)', card: 'Card', razorpay: 'Razorpay', admin: 'Admin grant', unknown: 'Other' };
// Payment channels are categories: brand series only, never green/red or gold (DESIGN.md §7–8).
const methodColors = () => [C.sapphire, C.teal, C.violet, C.slate];

const SOURCES = ['summary', 'series', 'courses', 'moderation', 'simulation', 'methods', 'people'];

/** The read each tab cannot do without; when it fails with nothing older, the tab says so whole. */
export const MAIN_SOURCE = { superadmin: 'summary', admin: 'courses', it: 'simulation', marketing: 'courses' };

/**
 * One batch of reads for every tab. A read that fails keeps its last answer (if any) and is listed
 * in `failed`, so a panel can say it couldn't load instead of drawing zeros.
 */
export function useModuleData() {
  const [data, setData] = useCachedState('by-module:data', null);
  const [failed, setFailed] = useState({});
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    const get = (path, params) => api.get(path, { params }).then((d) => ({ ok: true, d }), () => ({ ok: false }));
    Promise.all([
      get('/dashboard/summary', { windowDays: DAYS }),
      get('/dashboard/timeseries', { days: DAYS }),
      get('/course-dashboard', { days: DAYS }),
      get('/moderation/summary'),
      get('/admin/simulation/stats'),
      get('/dashboard/payment-methods', { windowDays: DAYS }),
      get('/management/by-role'),
    ]).then((results) => {
      if (!alive) return;
      const miss = {};
      results.forEach((r, i) => { if (!r.ok) miss[SOURCES[i]] = true; });
      setData((prev) => {
        const out = { ...(prev || {}) };
        results.forEach((r, i) => {
          const k = SOURCES[i];
          if (r.ok) out[k] = r.d;
          else if (!(k in out)) out[k] = null;
        });
        return out;
      });
      setFailed(miss);
      setLoading(false);
    });
    return () => { alive = false; };
  }, [tick, setData]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  // `missing(k)`: that read failed and there is nothing older to show.
  const missing = useCallback((k) => Boolean(failed[k]) && data?.[k] == null, [failed, data]);
  const stale = SOURCES.some((k) => failed[k] && data?.[k] != null);
  return { data, failed, missing, stale, loading, reload, tries: tick };
}

const linkCls = 'text-[12px] font-medium text-[var(--ff-link)] hover:underline';
const fun = (v) => `${Math.round(v).toLocaleString()} FUN`;
const signedFun = (v) => `${Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString()} FUN`;
const noActivity = <StatePanel compact art="data" title="No activity in this period" text="Try a longer period." />;
const ratio = (part, whole) => (whole > 0 && part != null ? Math.max(0, Math.min(1, part / whole)) : null);

/**
 * The figures and panels for one tab. `navigate` opens a course from a ranked list. `load` is
 * useModuleData's state: a panel whose read failed shows Couldn't load with Try again.
 */
export function buildModel(tab, data, navigate, load = {}) {
  const missing = load.missing || (() => false);
  const failedNode = (k, what) => (missing(k) ? <ErrorState compact what={what} onRetry={load.reload} retrying={load.loading} /> : null);
  const failedSub = (k, sub) => (missing(k) ? 'Couldn’t load' : sub);
  const s = data?.summary;
  const cd = data?.courses;
  const points = data?.series?.points || [];
  const usd = (s?.revenueUsd?.total ?? 0) > 0;
  const rev = usd ? s?.revenueUsd : s?.revenueInr;
  const fm = (v) => money(v, usd);
  const enrolByDate = Object.fromEntries((cd?.timeseries || []).map((p) => [p.date, p.enrolments]));
  const revenueDaily = points.map((p) => ({ date: p.date, revenue: (usd ? p.totalRevenueUsd : p.totalRevenueInr) || 0 }));
  const enrolDaily = points.map((p) => ({ date: p.date, enrolments: enrolByDate[p.date] || 0 }));
  const methods = (data?.methods?.breakdown || []).filter((m) => m.totalInr > 0).map((m, i) => ({ name: METHOD_LABELS[m.method] || m.method, value: m.totalInr, color: methodColors()[Math.min(i, 3)] }));
  const enrol = cd?.enrolments;
  const completion = enrol?.total ? (enrol.completed / enrol.total) * 100 : null;
  const mod = data?.moderation;
  const resolved = mod ? (mod.actioned || 0) + (mod.dismissed || 0) : undefined;
  const modTotal = mod ? (mod.pending || 0) + (mod.reviewing || 0) + resolved : 0;
  const staff = data?.people?.staff;
  const learners = data?.people?.learners;
  const sim = data?.simulation;

  if (tab === 'superadmin') {
    return {
      groups: [
        {
          key: 'people', title: 'People', kpis: [
            { id: 'staff', icon: ShieldCheck, label: 'Staff accounts', value: staff?.total, sub: staff ? `${num(staff.counts?.superadmin)} super admins · ${num(staff.counts?.admin)} admins` : missing('people') ? 'Couldn’t load staff' : 'Staff list unavailable' },
            { id: 'learners', icon: Users, label: 'Learner accounts', value: learners?.total, sub: failedSub('people', `${num(learners?.newIn30Days)} new in ${DAYS} days`), share: ratio(learners?.newIn30Days, learners?.total), shareLabel: 'new this month' },
            { id: 'archived', icon: Archive, label: 'Archived learners', value: learners?.archived, sub: failedSub('people', 'Closed or removed accounts') },
          ],
        },
        {
          key: 'money', title: 'Money', kpis: [
            { id: 'rev', icon: Wallet, label: 'Revenue', value: rev?.total, format: fm, sub: `Paid purchases, ${DAYS} days`, series: revenueDaily.map((p) => p.revenue), seriesKind: 'step', lead: true },
            { id: 'course', icon: BookOpen, label: 'Courses', value: rev?.course, format: fm, sub: 'Course purchases', share: ratio(rev?.course, rev?.total), shareLabel: 'of revenue' },
            { id: 'coins', icon: Coins, label: 'FunCoin packs', value: rev?.funcoin, format: fm, sub: 'Coin pack purchases', share: ratio(rev?.funcoin, rev?.total), shareLabel: 'of revenue', shareColor: C.teal },
            { id: 'sig', icon: CreditCard, label: 'Pro signals', value: rev?.signal, format: fm, sub: 'Subscriptions', share: ratio(rev?.signal, rev?.total), shareLabel: 'of revenue', shareColor: C.violet },
          ],
        },
      ],
      panels: [
        { id: 'rev-day', group: 'money', title: 'Revenue by day', sub: `Last ${DAYS} days`, size: 'wide', minHeight: 260, node: failedNode('series', 'revenue by day') || (revenueDaily.length && !revenueDaily.some((p) => p.revenue) ? noActivity : <TrendChart data={revenueDaily} series={[{ key: 'revenue', name: 'Revenue', color: C.sapphire }]} format={fm} />) },
        { id: 'pay', group: 'money', title: 'How learners pay', sub: 'By channel', size: 'narrow', center: true, node: failedNode('methods', 'payment channels') || <Donut rows={methods} centre={[money(data?.methods?.totalInr, false), 'paid']} fmt={(v) => money(v, false)} /> },
        { id: 'mix', group: 'money', title: 'Revenue mix', sub: 'Where the money came from', size: 'full', minHeight: 80, node: <SegmentBar rows={[{ name: 'Courses', value: rev?.course || 0, color: C.sapphire }, { name: 'FunCoin packs', value: rev?.funcoin || 0, color: C.teal }, { name: 'Pro signals', value: rev?.signal || 0, color: C.violet }]} fmt={fm} /> },
      ],
    };
  }

  if (tab === 'admin') {
    return {
      groups: [
        {
          key: 'learning', title: 'Learning', kpis: [
            { id: 'live', icon: BookOpen, label: 'Courses live', value: cd?.catalogue?.published, sub: `${num(cd?.catalogue?.draft)} in draft`, share: ratio(cd?.catalogue?.published, (cd?.catalogue?.published || 0) + (cd?.catalogue?.draft || 0)), shareLabel: 'of the catalogue' },
            { id: 'lessons', icon: GraduationCap, label: 'Lessons', value: cd?.catalogue?.lessons, sub: cd?.catalogue?.hours != null ? `${Number(cd.catalogue.hours).toFixed(1)} hours of video` : 'Hours of video' },
            { id: 'enrol', icon: TrendingUp, label: 'Enrolments', value: enrol?.inWindow, sub: `${num(enrol?.total)} all time`, series: enrolDaily.map((p) => p.enrolments), seriesKind: 'bars', lead: true },
            { id: 'rating', icon: Star, label: 'Lesson rating', value: cd?.ratings?.average, format: (v) => v.toFixed(1), sub: `${num(cd?.ratings?.count)} reviews`, pct: cd?.ratings?.average ? (cd.ratings.average / 5) * 100 : null },
          ],
        },
        {
          key: 'community', title: 'Community', kpis: [
            { id: 'wait', icon: ShieldAlert, label: 'Waiting', value: mod?.pending, sub: failedSub('moderation', 'Reports not yet picked up'), tone: mod?.pending ? 'text-[var(--ff-reward-ink)]' : undefined },
            { id: 'review', icon: Activity, label: 'In review', value: mod?.reviewing, sub: 'Being looked at' },
            { id: 'sla', icon: Clock, label: 'Past 24 hours', value: mod?.breachingSlaCount, sub: 'Outside the response window', tone: mod?.breachingSlaCount ? 'text-[var(--ff-loss)]' : undefined },
            { id: 'done', icon: CheckCircle2, label: 'Resolved', value: resolved, sub: failedSub('moderation', `${num(mod?.actioned)} actioned · ${num(mod?.dismissed)} dismissed`), share: ratio(resolved, modTotal), shareLabel: 'of all reports' },
          ],
        },
      ],
      panels: [
        { id: 'completion', group: 'learning', title: 'Completion', sub: 'Enrolments that reached the end', size: 'narrow', center: true, node: failedNode('courses', 'course completion') || <Gauge value={completion} label="Completion" caption={enrol?.total ? `${num(enrol.completed)} of ${num(enrol.total)} completed` : 'No enrolments yet'} /> },
        { id: 'top', group: 'learning', title: 'Top courses', sub: 'By total enrolments', size: 'wide', node: failedNode('courses', 'the top courses') || <RankBars rows={(cd?.topCourses || []).slice(0, 6).map((c) => ({ id: c.id, name: c.title, value: c.enrolments, extra: c.averageRating != null ? `★ ${Number(c.averageRating).toFixed(1)}` : `${num(c.lessons)} lessons` }))} onPick={(r) => navigate(`/admin/courses/${r.id}/edit`)} /> },
        { id: 'resolved', group: 'community', title: 'Resolved share', sub: 'Reports closed out of all received', size: 'narrow', center: true, node: failedNode('moderation', 'the reports') || <FillCircle percent={modTotal ? (resolved / modTotal) * 100 : null} big={num(resolved ?? 0)} small="reports resolved" color={C.primary} /> },
        { id: 'status', group: 'community', title: 'Reports by status', sub: 'The moderation queue', size: 'wide', action: <Link to="/admin/moderation" state={{ department: 'admin' }} className={linkCls}>Open queue</Link>, node: failedNode('moderation', 'the reports') || (modTotal ? <ShareList rows={[{ name: 'Waiting', value: mod.pending || 0, color: C.gold }, { name: 'In review', value: mod.reviewing || 0, color: C.sapphire }, { name: 'Actioned', value: mod.actioned || 0, color: C.profit }, { name: 'Dismissed', value: mod.dismissed || 0, color: C.slate }]} total={modTotal} /> : <StatePanel compact art="clear" title="No reports yet" text="Reports from learners show here." />) },
      ],
    };
  }

  if (tab === 'it') {
    return {
      groups: [
        {
          key: 'lab', title: 'Markets lab', kpis: [
            { id: 'open', icon: Activity, label: 'Open practice trades', value: sim?.totalActiveTrades, sub: failedSub('simulation', sim?.mostTradedStock ? `Most traded: ${sim.mostTradedStock}` : 'None open'), lead: true },
            { id: 'traders', icon: TrendingUp, label: 'Traders', value: sim?.totalUsers, sub: 'Learners who have practised' },
            { id: 'vol', icon: Coins, label: 'In open trades', value: sim?.totalVolume, format: fun, sub: 'Practice coins at stake' },
            { id: 'pnl', icon: Wallet, label: 'Practice P&L', value: sim?.totalProfitLoss, format: signedFun, sub: 'Across closed trades', tone: (sim?.totalProfitLoss ?? 0) < 0 ? 'text-[var(--ff-loss)]' : (sim?.totalProfitLoss ?? 0) > 0 ? 'text-[var(--ff-profit)]' : undefined },
          ],
        },
      ],
      panels: [],
    };
  }

  // marketing
  return {
    groups: [
      {
        key: 'catalogue', title: 'Catalogue', kpis: [
          { id: 'enrol2', icon: TrendingUp, label: 'Enrolments', value: enrol?.inWindow, delta: enrol?.previousWindow ? ((enrol.inWindow - enrol.previousWindow) / enrol.previousWindow) * 100 : null, deltaBy: enrol?.previousWindow != null ? enrol.inWindow - enrol.previousWindow : null, deltaVs: `the ${DAYS} days before`, sub: `Against ${num(enrol?.previousWindow)} the ${DAYS} days before`, series: enrolDaily.map((p) => p.enrolments), seriesKind: 'bars', lead: true },
          { id: 'live2', icon: BookOpen, label: 'Courses live', value: cd?.catalogue?.published, sub: `${num(cd?.catalogue?.draft)} in draft`, share: ratio(cd?.catalogue?.published, (cd?.catalogue?.published || 0) + (cd?.catalogue?.draft || 0)), shareLabel: 'of the catalogue' },
          { id: 'att', icon: AlertTriangle, label: 'Need attention', value: cd?.attention?.length, sub: 'Courses with something to fix', tone: cd?.attention?.length ? 'text-[var(--ff-reward-ink)]' : undefined },
          { id: 'rat', icon: Star, label: 'Lesson rating', value: cd?.ratings?.average, format: (v) => v.toFixed(1), sub: `${num(cd?.ratings?.inWindow)} new reviews`, pct: cd?.ratings?.average ? (cd.ratings.average / 5) * 100 : null },
        ],
      },
    ],
    panels: [
      { id: 'enrol-day', group: 'catalogue', title: 'Enrolments by day', sub: `Last ${DAYS} days`, size: 'wide', minHeight: 260, node: failedNode('courses', 'enrolments by day') || failedNode('series', 'enrolments by day') || (enrolDaily.length && !enrolDaily.some((p) => p.enrolments) ? noActivity : <TrendChart data={enrolDaily} series={[{ key: 'enrolments', name: 'Enrolments', color: C.sapphire }]} />) },
      {
        id: 'attention', group: 'catalogue', title: 'Needs attention', sub: 'Fix these before promoting a course', size: 'narrow',
        action: <Link to="/admin/course-insights" state={{ department: 'marketing' }} className={linkCls}>Marketing dashboard</Link>,
        node: failedNode('courses', 'the course checks') || (cd?.attention?.length ? (
          <ul className="max-h-[300px] space-y-2 overflow-y-auto">
            {cd.attention.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => navigate(`/admin/courses/${a.id}/edit`)} className="w-full rounded-lg border border-[var(--ff-border)] p-3 text-left transition-colors hover:border-[var(--ff-primary)]">
                  <p className="truncate text-[13px] font-semibold text-[var(--ff-text-1)]">{a.title}</p>
                  <p className="mt-0.5 truncate text-[12px] text-[var(--ff-text-2)]">{a.issues.join(' · ')}</p>
                </button>
              </li>
            ))}
          </ul>
        ) : <StatePanel compact art="clear" title="Every course is ready" text="Nothing to fix before promoting a course." />),
      },
    ],
  };
}

/** Every figure of a model, in order, and its headline one. */
export const allKpis = (model) => model.groups.flatMap((g) => g.kpis);
export const leadKpi = (model) => allKpis(model).find((k) => k.lead) || allKpis(model)[0];
