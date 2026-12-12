import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity, BookOpen, Coins, CreditCard, GraduationCap, ShieldAlert, Star, TrendingUp, UserPlus, Users, Wallet,
} from 'lucide-react';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { parseServerDate } from '@/lib/format';
import { Rise, stagger } from '@/components/console/motion';
import {
  C, Kpi, LivePill, changeOf, PageHeader, MetricTile, Panel, PillToggle, ShareList, Stat, money, num,
} from './kit';
import {
  ColumnChart, Donut, FillCircle, Gauge, HeatStrip, MiniBars, PairedBars, RankBars, SegmentBar, TrendChart,
} from './charts';
import Revenue from './Revenue';
import { CURRENCIES, PERIODS, periodText, useCurrency, usePeriod } from '../growth/useGrowth';
import { ErrorState, StaleNote, StatePanel } from '@/components/console/StatePanel';

/**
 * Analytics: the whole of FunFin on one page, laid out as a mosaic rather than rows. A tall gauge
 * beside six figures, each with its own kind of graph; then averages, a platform-health circle,
 * trends, mixes, rankings and the latest activity.
 *
 * Every figure comes from an endpoint that already exists (dashboard summary, timeseries, recent
 * transactions and payment methods, the course dashboard, moderation and simulation stats). It is
 * fetched as one batch, refreshed quietly every 30 s, and a figure the API does not return shows a
 * dash. Graphs draw in when they scroll into view; the ambient motion is CSS (console.css).
 */

const RANGES = [
  { key: 7, label: '7 days' },
  { key: 30, label: '30 days' },
  { key: 90, label: '90 days' },
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const REFRESH_MS = 30000;

const METHOD_LABELS = { apple: 'App Store', google: 'Google Play', stripe: 'Stripe (web)', razorpay: 'Razorpay', admin: 'Admin grant', unknown: 'Other' };
// Payment channels are categories: brand series only, never green/red or gold (DESIGN.md §7–8).
const methodColors = () => [C.sapphire, C.teal, C.violet, C.slate];

const dayOf = (iso) => {
  const p = String(iso || '').split('-');
  return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null;
};

const total = (xs) => xs.reduce((a, b) => a + (b || 0), 0);

// A review's stars, 0 to 5 (repeat() throws on a negative count).
const stars = (v) => Math.max(0, Math.min(5, Math.round(Number(v) || 0)));

const ago = (value) => {
  const d = parseServerDate(value);
  if (!d) return '';
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

const SOURCES = ['summary', 'series', 'courses', 'moderation', 'simulation', 'methods', 'recent'];

/**
 * The batch behind All activity. A read that fails keeps its last answer (if any) and is listed in
 * `failed`, so each panel can tell "couldn't load" apart from "nothing yet".
 */
function useAnalytics(days) {
  // The cache slot is versioned: the series now covers twice the period.
  const [data, setData] = useCachedState(`analytics2:${days}`, null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [failed, setFailed] = useState({});
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    const get = (path, params) => api.get(path, { params }).then((d) => ({ ok: true, d }), () => ({ ok: false }));
    Promise.all([
      get('/dashboard/summary', { windowDays: days }),
      // Twice the period: the older half is the period before, for the changes on the figures.
      get('/dashboard/timeseries', { days: days * 2 }),
      get('/course-dashboard', { days }),
      get('/moderation/summary'),
      get('/admin/simulation/stats'),
      get('/dashboard/payment-methods', { windowDays: days }),
      get('/dashboard/recent-transactions', { limit: 8 }),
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
      if (Object.keys(miss).length < SOURCES.length) setUpdatedAt(Date.now());
      setLoading(false);
    });
    return () => { alive = false; };
  }, [days, tick, setData]);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), REFRESH_MS);
    return () => clearInterval(id);
  }, []);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data, updatedAt, failed, loading, reload, tries: tick };
}

// The page's tabs, listed under Analytics in the sidebar (`?tab=`).
const VIEWS = [
  { key: 'revenue', label: 'Revenue' },
  { key: 'activity', label: 'All activity' },
];

/**
 * Management → Analytics: Revenue (Revenue.jsx), where the money comes from by app and product, and
 * All activity, the whole of FunFin on one page. Both use the period chosen on Overview.
 */
export default function Analytics() {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some((v) => v.key === params.get('tab')) ? params.get('tab') : 'revenue';
  const setView = (k) => setParams((p) => { p.set('tab', k); return p; }, { replace: true });
  const [period, setPeriod] = usePeriod();
  const [currency, setCurrency] = useCurrency();
  if (view === 'activity') return <AllActivity view={view} setView={setView} />;
  const t = periodText(period);
  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader title="Analytics" icon={Activity} description={`Where FunFin's money comes from, by app and product. ${t.span}${t.against ? `, ${t.against}` : ''}.`}>
        <PillToggle label="View" options={VIEWS} value={view} onChange={setView} />
        <PillToggle label="Currency" options={CURRENCIES} value={currency} onChange={setCurrency} />
        <PillToggle label="Period" options={PERIODS} value={period} onChange={setPeriod} />
      </PageHeader>
      <Revenue period={period} currency={currency} />
    </div>
  );
}

function AllActivity({ view, setView }) {
  const navigate = useNavigate();
  const [days, setDays] = useCachedState('analytics:days', 30);
  const [measure, setMeasure] = useState('completion');
  const { data, updatedAt, failed, loading: fetching, reload, tries } = useAnalytics(days);
  // A source that failed and has nothing older to show: its panels say so instead of zeros.
  const missing = (k) => Boolean(failed[k]) && data?.[k] == null;
  // Older figures stay on screen when a refresh failed.
  const stale = SOURCES.some((k) => failed[k] && data?.[k] != null);
  const panelError = (what) => <ErrorState compact what={what} onRetry={reload} retrying={fetching} />;
  const noActivity = <StatePanel compact art="data" title="No activity in this period" text="Try a longer period." />;

  const d = useMemo(() => {
    const s = data?.summary;
    const all = data?.series?.points || [];
    // Only a full previous period counts; a short answer has no period before to compare with.
    const hasPrev = all.length >= days * 2;
    const points = all.slice(-days);
    const before = hasPrev ? all.slice(0, all.length - days) : [];
    const cd = data?.courses;
    const usd = (s?.revenueUsd?.total ?? 0) > 0;
    const rev = usd ? s?.revenueUsd : s?.revenueInr;
    const signups = points.map((p) => p.signups || 0);
    const revenueSeries = points.map((p) => (usd ? p.totalRevenueUsd : p.totalRevenueInr) || 0);
    const enrolByDate = Object.fromEntries((cd?.timeseries || []).map((p) => [p.date, p.enrolments]));
    const daily = points.map((p) => ({ date: p.date, signups: p.signups || 0, enrolments: enrolByDate[p.date] || 0 }));
    const weekday = WEEKDAYS.map((label) => ({ label, v: 0 }));
    daily.forEach((p) => { const dt = dayOf(p.date); if (dt) weekday[dt.getDay()].v += p.signups; });
    const top = daily.reduce((best, p) => (p.signups > (best?.signups ?? -1) ? p : best), null);
    // A period with no sign-ups has no busiest day.
    const busiest = top?.signups ? top : null;
    const enrol = cd?.enrolments;
    const mod = data?.moderation;
    const modTotal = mod ? (mod.pending || 0) + (mod.reviewing || 0) + (mod.actioned || 0) + (mod.dismissed || 0) : 0;
    const open = mod ? (mod.pending || 0) + (mod.reviewing || 0) : undefined;
    const methods = (data?.methods?.breakdown || [])
      .filter((m) => m.totalInr > 0)
      .map((m, i) => ({ name: METHOD_LABELS[m.method] || m.method, value: m.totalInr, color: methodColors()[Math.min(i, 3)] }));
    return {
      usd,
      fmtMoney: (v) => money(v, usd),
      revenue: rev?.total,
      revenueMix: rev ? [
        { name: 'Courses', value: rev.course || 0, color: C.sapphire },
        { name: 'FunCoin packs', value: rev.funcoin || 0, color: C.teal },
        { name: 'Pro signals', value: rev.signal || 0, color: C.violet },
      ] : [],
      revenueSeries,
      // Changes against the same number of days just before: { by, pct } (kit changeOf).
      revenueChange: hasPrev && rev?.total != null ? changeOf(rev.total, total(before.map((p) => (usd ? p.totalRevenueUsd : p.totalRevenueInr)))) : null,
      learners: s?.users?.total,
      newLearners: s?.users?.newInWindow,
      signups,
      signupChange: hasPrev && s?.users ? changeOf(s.users.newInWindow, total(before.map((p) => p.signups))) : null,
      learnerChange: s?.users ? changeOf(s.users.total, (s.users.total ?? 0) - (s.users.newInWindow ?? 0)) : null,
      daily,
      weekday,
      busiest,
      perDay: daily.length ? signups.reduce((a, b) => a + b, 0) / daily.length : undefined,
      enrol,
      enrolChange: enrol ? changeOf(enrol.inWindow, enrol.previousWindow) : null,
      completion: enrol?.total ? (enrol.completed / enrol.total) * 100 : null,
      catalogue: cd?.catalogue,
      ratings: cd?.ratings,
      topCourses: cd?.topCourses || [],
      reviews: cd?.recentReviews || [],
      attention: cd?.attention?.length,
      mod,
      modTotal,
      open,
      methods,
      sim: data?.simulation,
      recent: data?.recent?.transactions || [],
    };
  }, [data, days]);

  const health = {
    completion: {
      percent: d.completion,
      big: num(d.enrol?.completed),
      small: 'courses completed',
      caption: d.enrol?.total ? `${num(d.enrol.completed)} of ${num(d.enrol.total)} enrolments finished` : 'No enrolments yet',
    },
    catalogue: {
      percent: d.catalogue?.total ? (d.catalogue.published / d.catalogue.total) * 100 : null,
      big: num(d.catalogue?.published),
      small: 'courses live in the app',
      caption: d.catalogue ? `${num(d.catalogue.draft)} still in draft · ${num(d.attention)} need attention` : 'No courses yet',
    },
    moderation: {
      percent: d.modTotal ? (((d.mod?.actioned || 0) + (d.mod?.dismissed || 0)) / d.modTotal) * 100 : null,
      big: num(d.open),
      small: 'reports waiting',
      caption: d.mod?.breachingSlaCount ? `${d.mod.breachingSlaCount} past the 24-hour window` : 'Every report inside the 24-hour window',
    },
  }[measure];

  const loading = !data;
  const quiet = d.daily.every((p) => !p.signups && !p.enrolments);
  const healthSource = measure === 'moderation' ? 'moderation' : 'courses';

  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader title="Analytics" icon={Activity} description={<>Learners, learning, money and community across FunFin, live.</>}>
        <LivePill updatedAt={updatedAt} />
        <PillToggle label="View" options={VIEWS} value={view} onChange={setView} />
        <PillToggle label="Time range" options={RANGES} value={days} onChange={setDays} />
      </PageHeader>
      {stale && !missing('summary') && <StaleNote onRetry={reload} what="the last figures" />}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
          <div className="ff-card h-[330px] animate-pulse rounded-2xl xl:col-span-4" />
          <div className="ff-card h-[330px] animate-pulse rounded-2xl xl:col-span-8" />
          <div className="ff-card h-[260px] animate-pulse rounded-2xl xl:col-span-7" />
          <div className="ff-card h-[260px] animate-pulse rounded-2xl xl:col-span-5" />
        </div>
      ) : missing('summary') ? (
        <ErrorState card what="the figures" onRetry={reload} retrying={fetching} tries={tries} />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
          {/* Mosaic: a tall gauge beside six figures of uneven widths. */}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
            <Rise className="xl:col-span-4">
              <Panel className="h-full" title="Course completion" sub="Enrolments that reached the end of their course" bodyClass="flex items-center justify-center">
                {missing('courses') ? panelError('course completion') : <Gauge value={d.completion} label="Course completion" caption={d.enrol?.total ? `${num(d.enrol.completed)} of ${num(d.enrol.total)} enrolments completed` : 'No enrolments yet'} />}
              </Panel>
            </Rise>
            <div className="grid grid-cols-12 gap-3 xl:col-span-8">
              <Rise className="col-span-12 md:col-span-5">
                <Kpi id="learners" icon={Users} label="Learners" value={d.learners} delta={d.learnerChange?.pct} deltaBy={d.learnerChange?.by} deltaVs={`${days} days ago`} sub={`${num(d.newLearners)} joined in ${days} days`} kind="ring" pct={d.learners ? (d.newLearners / d.learners) * 100 : 0} layout="split" artH={92} color={C.sapphire} className="h-full" />
              </Rise>
              <Rise className="col-span-6 md:col-span-4">
                <Kpi id="signups" icon={UserPlus} label="Sign-ups" value={d.newLearners} delta={d.signupChange?.pct} deltaBy={d.signupChange?.by} deltaVs={`the ${days} days before`} sub={`${d.perDay != null ? d.perDay.toFixed(1) : '—'} a day`} kind="area" series={d.signups} color={C.teal} artH={64} className="h-full" />
              </Rise>
              <Rise className="col-span-6 md:col-span-3">
                <Kpi id="reports" icon={ShieldAlert} label="Open reports" value={d.open} sub={missing('moderation') ? 'Couldn’t load reports' : d.open ? 'Waiting for review' : 'All clear'} kind="none" color={d.open ? C.loss : C.profit} tone={d.open ? 'text-[var(--ff-reward-ink)]' : undefined} className="h-full" />
              </Rise>
              <Rise className="col-span-6 md:col-span-3">
                <Kpi id="rating" icon={Star} label="Rating" value={d.ratings?.average} format={(v) => v.toFixed(1)} sub={missing('courses') ? 'Couldn’t load ratings' : `${num(d.ratings?.count)} reviews · ${num(d.ratings?.inWindow)} new`} kind="ring" pct={d.ratings?.average ? (d.ratings.average / 5) * 100 : 0} artH={72} color={C.sapphire} className="h-full" />
              </Rise>
              <Rise className="col-span-6 md:col-span-4">
                <Kpi id="enrol" icon={GraduationCap} label="Enrolments" value={d.enrol?.inWindow} delta={d.enrolChange?.pct} deltaBy={d.enrolChange?.by} deltaVs={`the ${days} days before`} sub={missing('courses') ? 'Couldn’t load enrolments' : `${num(d.enrol?.total)} all time`} kind="bars" series={d.daily.map((p) => p.enrolments)} color={C.sapphire} artH={64} className="h-full" />
              </Rise>
              <Rise className="col-span-12 md:col-span-5">
                <Kpi id="revenue" icon={Wallet} label="Revenue" value={d.revenue} format={d.fmtMoney} delta={d.revenueChange?.pct} deltaBy={d.revenueChange?.by} deltaVs={`the ${days} days before`} sub={`Paid purchases in ${days} days`} kind="step" series={d.revenueSeries} layout="split" artH={92} color={C.sapphire} className="h-full" />
              </Rise>
            </div>
          </div>

          {/* Averages and small tiles beside the platform-health circle. */}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:col-span-7">
              <Rise><Stat label="Sign-ups a day" value={d.perDay} format={(v) => v.toFixed(1)} sub="Average over the period" /></Rise>
              <Rise><Stat label="Busiest day" value={d.busiest?.signups} sub={d.busiest ? dayOf(d.busiest.date)?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'No sign-ups yet'} /></Rise>
              <Rise><Stat label="Courses live" value={d.catalogue?.published} sub={missing('courses') ? 'Couldn’t load courses' : `${num(d.catalogue?.lessons)} lessons`} /></Rise>
              <Rise><Stat label="Lesson hours" value={d.catalogue?.hours} format={(v) => `${v.toFixed(1)} h`} sub={missing('courses') ? 'Couldn’t load courses' : 'Across all courses'} /></Rise>
              <Rise className="col-span-2">
                <MetricTile title="Last 7 days" value={d.signups.slice(-7).reduce((a, b) => a + b, 0)} sub="Sign-ups, day by day">
                  <MiniBars data={d.daily.slice(-7).map((p) => ({ label: WEEKDAYS[dayOf(p.date)?.getDay() ?? 0], v: p.signups }))} color={C.teal} />
                </MetricTile>
              </Rise>
              <Rise className="col-span-2">
                <MetricTile title="Revenue mix" value={d.revenue} format={d.fmtMoney} sub="Where the money came from">
                  <SegmentBar rows={d.revenueMix} fmt={d.fmtMoney} />
                </MetricTile>
              </Rise>
            </div>
            <Rise className="xl:col-span-5">
              <Panel className="h-full" title="Platform health" sub={missing(healthSource) ? 'Couldn’t load this measure' : health.caption}>
                <div className="mb-4 flex justify-center">
                  <PillToggle label="Measure" value={measure} onChange={setMeasure} options={[{ key: 'completion', label: 'Completion' }, { key: 'catalogue', label: 'Catalogue' }, { key: 'moderation', label: 'Moderation' }]} />
                </div>
                {missing(healthSource) ? panelError(measure === 'moderation' ? 'the reports' : 'the courses') : <FillCircle key={measure} percent={health.percent} big={health.big} small={health.small} color={C.primary} />}
              </Panel>
            </Rise>
          </div>

          {/* Trends. */}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
            <Rise className="xl:col-span-8">
              <Panel title="Growth" sub="New learners and new enrolments, day by day" minHeight={280}>
                {missing('series') ? panelError('the daily figures') : d.daily.length && quiet ? noActivity : <TrendChart data={d.daily} series={[{ key: 'signups', name: 'Sign-ups', color: C.sapphire }, { key: 'enrolments', name: 'Enrolments', color: C.teal }]} />}
              </Panel>
            </Rise>
            <Rise className="xl:col-span-4">
              <Panel className="h-full" title="How learners pay" sub={`Paid purchases by channel, ${days} days`}>
                {missing('methods') ? panelError('payment channels') : <Donut rows={d.methods} centre={[money(data?.methods?.totalInr, false), 'paid']} fmt={(v) => money(v, false)} />}
              </Panel>
            </Rise>
          </div>

          <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
            <Rise className="xl:col-span-7">
              <Panel title="Sign-ups against enrolments" sub="Side by side for each day">
                {missing('series') ? panelError('the daily figures') : d.daily.length && quiet ? noActivity : <PairedBars data={d.daily.map((p) => ({ date: p.date, a: p.signups, b: p.enrolments }))} nameA="Sign-ups" nameB="Enrolments" colorA={C.sapphire} colorB={C.teal} />}
              </Panel>
            </Rise>
            <Rise className="xl:col-span-5">
              <Panel className="h-full" title="Busiest weekdays" sub="Sign-ups by day of the week">
                {missing('series') ? panelError('the daily figures') : d.daily.length && !d.busiest ? noActivity : <ColumnChart data={d.weekday} color={C.teal} unit="sign-ups" />}
              </Panel>
            </Rise>
          </div>

          <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
            <Rise className="xl:col-span-5">
              <Panel className="h-full" title="Top courses" sub="By total enrolments" action={<Link to="/admin/course-insights" className="text-[12px] font-semibold text-[#3B8CFF] hover:underline">Course insights</Link>}>
                {missing('courses') ? panelError('the top courses') : (
                  <RankBars
                    rows={d.topCourses.slice(0, 6).map((c) => ({ id: c.id, name: c.title, value: c.enrolments, extra: c.averageRating != null ? `★ ${Number(c.averageRating).toFixed(1)}` : `${num(c.newEnrolments)} new` }))}
                    onPick={(r) => navigate(`/admin/courses/${r.id}/edit`)}
                  />
                )}
              </Panel>
            </Rise>
            <Rise className="xl:col-span-3">
              <Panel className="h-full" title="Daily heat" sub="Sign-ups, darker means busier">
                {missing('series') ? panelError('the daily figures') : <HeatStrip data={d.daily.map((p) => ({ date: p.date, v: p.signups }))} unit="sign-ups" />}
              </Panel>
            </Rise>
            <Rise className="xl:col-span-4">
              <Panel className="h-full" title="Moderation" sub={d.mod?.oldestPendingHours != null ? `Oldest waiting ${Math.round(d.mod.oldestPendingHours)} h` : 'Reports by status'} action={<Link to="/admin/moderation" className="text-[12px] font-semibold text-[#3B8CFF] hover:underline">Queue</Link>}>
                {missing('moderation') ? panelError('the reports') : d.modTotal ? (
                  <ShareList rows={[
                    { name: 'Waiting', value: d.mod.pending || 0, color: C.gold },
                    { name: 'In review', value: d.mod.reviewing || 0, color: C.sapphire },
                    { name: 'Actioned', value: d.mod.actioned || 0, color: C.profit },
                    { name: 'Dismissed', value: d.mod.dismissed || 0, color: C.slate },
                  ]} total={d.modTotal} />
                ) : <StatePanel compact art="clear" title="No reports yet" text="Reports from learners show here." />}
              </Panel>
            </Rise>
          </div>

          {/* Markets lab: the practice-trading simulator. */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Rise><Kpi id="sim-open" icon={Activity} label="Open practice trades" value={d.sim?.totalActiveTrades} sub={missing('simulation') ? 'Couldn’t load the markets lab' : d.sim?.mostTradedStock ? `Most traded: ${d.sim.mostTradedStock}` : 'Markets lab'} kind="none" color={C.sapphire} className="h-full" /></Rise>
            <Rise><Kpi id="sim-users" icon={TrendingUp} label="Traders" value={d.sim?.totalUsers} sub={missing('simulation') ? 'Couldn’t load the markets lab' : 'Learners who have practised'} kind="none" color={C.sapphire} className="h-full" /></Rise>
            <Rise><Kpi id="sim-pnl" icon={Coins} label="Practice P&L" value={d.sim?.totalProfitLoss} format={(v) => `${Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '\u2212' : ''}${Math.abs(Math.round(v)).toLocaleString()} FUN`} tone={(d.sim?.totalProfitLoss ?? 0) < 0 ? 'text-[var(--ff-loss)]' : (d.sim?.totalProfitLoss ?? 0) > 0 ? 'text-[var(--ff-profit)]' : undefined} sub={missing('simulation') ? 'Couldn’t load the markets lab' : `${num(d.sim?.totalVolume)} FUN in open trades`} kind="none" color={(d.sim?.totalProfitLoss ?? 0) >= 0 ? C.profit : C.loss} className="h-full" /></Rise>
          </div>

          {/* The latest activity. */}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
            <Rise className="xl:col-span-7">
              <Panel title="Latest purchases" sub="Most recent first" action={<Link to="/admin/payments" className="text-[12px] font-semibold text-[#3B8CFF] hover:underline">Payments</Link>}>
                {missing('recent') ? panelError('the latest purchases') : d.recent.length ? (
                  <ul className="divide-y divide-[var(--ff-border)]">
                    {d.recent.map((t) => {
                      const Icon = t.type === 'funcoin' ? Coins : t.type === 'course' ? BookOpen : CreditCard;
                      return (
                        <li key={`${t.type}-${t.id}`} className="flex items-center gap-3 py-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--ff-border)] text-[var(--ff-text-2)]"><Icon className="h-4 w-4" strokeWidth={1.8} /></span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold capitalize text-[var(--ff-text-1)]">
                              {t.type === 'funcoin' ? 'FunCoin pack' : t.type === 'course' ? 'Course' : 'Pro signals'}
                              {t.testPurchase && <span className="ml-2 rounded-full bg-[var(--ff-warning-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--ff-on-warning-soft)]">Test</span>}
                            </p>
                            <p className="truncate text-[11.5px] text-[var(--ff-text-2)]">{METHOD_LABELS[t.channel] || t.channel || 'Unknown'} · {ago(t.createdAt)}</p>
                          </div>
                          <span className="shrink-0 text-[13px] font-bold tabular-nums text-[var(--ff-text-1)]">
                            {t.amountUsd != null ? money(t.amountUsd, true) : money(t.amountInr, false)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : <StatePanel compact art="payments" title="No purchases yet" text="Paid purchases show here as they come in." />}
              </Panel>
            </Rise>
            <Rise className="xl:col-span-5">
              <Panel className="h-full" title="Latest lesson reviews" sub="What learners are saying">
                {missing('courses') ? panelError('the reviews') : d.reviews.length ? (
                  <ul className="space-y-3">
                    {d.reviews.slice(0, 5).map((r, i) => (
                      <li key={`${r.courseId}-${i}`} className="rounded-2xl border border-[var(--ff-border)] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] tracking-wider text-[var(--ff-star)]">{'★'.repeat(stars(r.rating))}<span className="text-[var(--ff-border-strong)]">{'★'.repeat(5 - stars(r.rating))}</span></span>
                          <span className="text-[11px] text-[var(--ff-text-3)]">{ago(r.createdAt)}</span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[13px] text-[var(--ff-text-1)]">{r.comment || 'No comment'}</p>
                        <p className="mt-1 truncate text-[11px] text-[var(--ff-text-2)]">{r.courseTitle || 'Deleted course'}{r.lessonTitle ? ` · ${r.lessonTitle}` : ''}</p>
                      </li>
                    ))}
                  </ul>
                ) : <StatePanel compact art="messages" title="No reviews yet" text="Lesson reviews from learners show here." />}
              </Panel>
            </Rise>
          </div>
        </motion.div>
      )}
    </div>
  );
}
