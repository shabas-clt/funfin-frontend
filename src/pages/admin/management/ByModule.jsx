import { useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity, AlertTriangle, Archive, BookOpen, CheckCircle2, Clock, Coins, CreditCard, GraduationCap, KeyRound, ShieldAlert, ShieldCheck, Star, TrendingUp, Users, Wallet, Layers } from 'lucide-react';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { departmentById } from '@/constants/departments';
import { Rise, stagger } from '@/components/console/motion';
import { PageHeader, C, Empty, Kpi, Panel, PillToggle, ShareList, money, num } from '../analytics/kit';
import { Donut, FillCircle, Gauge, RankBars, SegmentBar, TrendChart } from '../analytics/charts';

/**
 * Management → By module: each team on its own tab (Super admin, Admin, IT, Marketing), with the
 * handful of figures and graphs that say how that team's work is going. The tab is `?tab=` in the
 * address, so the sidebar lists the teams. All from endpoints that already exist, fetched once.
 */

// One tab per team, in the launcher's order. Each shows the figures for the work that team does.
const TABS = [
  { key: 'superadmin', label: 'Super admin' },
  { key: 'admin', label: 'Admin' },
  { key: 'it', label: 'IT' },
  { key: 'marketing', label: 'Marketing' },
];
// Links saved before the page was grouped by team still open the right one.
const OLD_TABS = { learning: 'admin', community: 'admin', money: 'superadmin', markets: 'it' };
const TEAM_NOTE = {
  superadmin: 'Money coming in, staff accounts and how they sign in.',
  admin: 'Courses, learners and the community queue.',
  it: 'The markets lab: practice trading on live prices.',
  marketing: 'The catalogue, enrolments and what to fix before promoting a course.',
};
const DAYS = 30;
const METHOD_LABELS = { apple: 'App Store', google: 'Google Play', stripe: 'Stripe (web)', razorpay: 'Razorpay', admin: 'Admin grant', unknown: 'Other' };
// Payment channels are categories: brand series only, never green/red or gold (DESIGN.md §7–8).
const methodColors = () => [C.sapphire, C.teal, C.violet, C.slate];

function useModuleData() {
  const [data, setData] = useCachedState('by-module:data', null);
  useEffect(() => {
    let alive = true;
    const get = (path, params) => api.get(path, { params }).catch(() => null);
    Promise.all([
      get('/dashboard/summary', { windowDays: DAYS }),
      get('/dashboard/timeseries', { days: DAYS }),
      get('/course-dashboard', { days: DAYS }),
      get('/moderation/summary'),
      get('/admin/simulation/stats'),
      get('/dashboard/payment-methods', { windowDays: DAYS }),
      get('/management/by-role'),
    ]).then(([summary, series, courses, moderation, simulation, methods, people]) => {
      if (alive) setData({ summary, series, courses, moderation, simulation, methods, people });
    });
    return () => { alive = false; };
  }, [setData]);
  return data;
}

const Grid = ({ children }) => (
  <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
    {children}
  </motion.div>
);

export default function ByModule() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = OLD_TABS[params.get('tab')] || params.get('tab');
  const tab = TABS.some((t) => t.key === raw) ? raw : 'superadmin';
  const team = departmentById(tab);
  // Rewrite an old module link (?tab=money) to its team, so the sidebar marks the same tab.
  useEffect(() => {
    if (OLD_TABS[params.get('tab')]) setParams({ tab }, { replace: true });
  }, [params, setParams, tab]);
  const data = useModuleData();

  const d = useMemo(() => {
    const s = data?.summary;
    const cd = data?.courses;
    const points = data?.series?.points || [];
    const usd = (s?.revenueUsd?.total ?? 0) > 0;
    const rev = usd ? s?.revenueUsd : s?.revenueInr;
    const enrolByDate = Object.fromEntries((cd?.timeseries || []).map((p) => [p.date, p.enrolments]));
    return {
      usd,
      fm: (v) => money(v, usd),
      rev,
      revenueDaily: points.map((p) => ({ date: p.date, revenue: (usd ? p.totalRevenueUsd : p.totalRevenueInr) || 0 })),
      enrolDaily: points.map((p) => ({ date: p.date, enrolments: enrolByDate[p.date] || 0 })),
      cd,
      mod: data?.moderation,
      sim: data?.simulation,
      methods: (data?.methods?.breakdown || []).filter((m) => m.totalInr > 0).map((m, i) => ({ name: METHOD_LABELS[m.method] || m.method, value: m.totalInr, color: methodColors()[Math.min(i, 3)] })),
      methodsTotal: data?.methods?.totalInr,
    };
  }, [data]);

  const enrol = d.cd?.enrolments;
  const completion = enrol?.total ? (enrol.completed / enrol.total) * 100 : null;
  const mod = d.mod;
  const modTotal = mod ? (mod.pending || 0) + (mod.reviewing || 0) + (mod.actioned || 0) + (mod.dismissed || 0) : 0;
  const staff = data?.people?.staff;
  const learners = data?.people?.learners;
  const twoFactor = staff?.accounts ? staff.accounts.filter((a) => a.twoFactor).length : undefined;

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-3 pb-6 pt-1">
      <PageHeader title="By module" icon={Layers} description={<>How each team's work is going, last {DAYS} days.</>}>
        <PillToggle label="Team" options={TABS} value={tab} onChange={(k) => setParams({ tab: k }, { replace: true })} />
      </PageHeader>

      {!data ? (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="ff-card h-[150px] animate-pulse rounded-2xl" />)}</div>
      ) : (
        <div key={tab} className="space-y-3">
          {team && (
            <div className="ff-card flex items-center gap-3 rounded-2xl px-4 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]"><team.icon className="h-[18px] w-[18px]" strokeWidth={1.8} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[var(--ff-text-1)]">{team.name}</p>
                <p className="truncate text-[12px] text-[var(--ff-text-2)]">{TEAM_NOTE[tab]}</p>
              </div>
              <Link to={team.items[0].path} state={{ department: team.id }} className="shrink-0 text-[12px] font-medium text-[var(--ff-link)] hover:underline">Open team</Link>
            </div>
          )}
          {tab === 'admin' && (
            <>
              <Grid>
                <Rise><Kpi id="m-live" icon={BookOpen} label="Courses live" value={d.cd?.catalogue?.published} sub={`${num(d.cd?.catalogue?.draft)} in draft`} kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-lessons" icon={GraduationCap} label="Lessons" value={d.cd?.catalogue?.lessons} sub={`${(d.cd?.catalogue?.hours ?? 0).toFixed(1)} hours of video`} kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-enrol" icon={TrendingUp} label="Enrolments" value={enrol?.inWindow} sub={`${num(enrol?.total)} all time`} kind="bars" series={d.enrolDaily.map((p) => p.enrolments)} color={C.sapphire} artH={48} className="h-full" /></Rise>
                <Rise><Kpi id="m-rating" icon={Star} label="Lesson rating" value={d.cd?.ratings?.average} format={(v) => v.toFixed(1)} sub={`${num(d.cd?.ratings?.count)} reviews`} kind="ring" pct={d.cd?.ratings?.average ? (d.cd.ratings.average / 5) * 100 : 0} artH={64} color={C.sapphire} className="h-full" /></Rise>
              </Grid>
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                <Rise className="xl:col-span-4"><Panel className="h-full" title="Completion" sub="Enrolments that reached the end" bodyClass="flex items-center justify-center"><Gauge value={completion} label="Completion" caption={enrol?.total ? `${num(enrol.completed)} of ${num(enrol.total)} completed` : 'No enrolments yet'} /></Panel></Rise>
                <Rise className="xl:col-span-8"><Panel className="h-full" title="Top courses" sub="By total enrolments"><RankBars rows={(d.cd?.topCourses || []).slice(0, 6).map((c) => ({ id: c.id, name: c.title, value: c.enrolments, extra: c.averageRating != null ? `★ ${c.averageRating.toFixed(1)}` : `${c.lessons} lessons` }))} onPick={(r) => navigate(`/admin/courses/${r.id}/edit`)} /></Panel></Rise>
              </div>
              <Grid>
                <Rise><Kpi id="m-wait" icon={ShieldAlert} label="Waiting" value={mod?.pending} sub="Reports not yet picked up" kind="none" tone={mod?.pending ? 'text-[var(--ff-reward-ink)]' : undefined} className="h-full" /></Rise>
                <Rise><Kpi id="m-rev2" icon={Activity} label="In review" value={mod?.reviewing} sub="Being looked at" kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-sla" icon={Clock} label="Past 24 hours" value={mod?.breachingSlaCount} sub="Outside the response window" kind="none" tone={mod?.breachingSlaCount ? 'text-[var(--ff-loss)]' : undefined} className="h-full" /></Rise>
                <Rise><Kpi id="m-done" icon={CheckCircle2} label="Resolved" value={mod ? (mod.actioned || 0) + (mod.dismissed || 0) : undefined} sub={`${num(mod?.actioned)} actioned · ${num(mod?.dismissed)} dismissed`} kind="none" className="h-full" /></Rise>
              </Grid>
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                <Rise className="xl:col-span-5"><Panel className="h-full" title="Resolved share" sub="Reports closed out of all received"><FillCircle percent={modTotal ? (((mod.actioned || 0) + (mod.dismissed || 0)) / modTotal) * 100 : null} big={num((mod?.actioned || 0) + (mod?.dismissed || 0))} small="reports resolved" color={C.primary} /></Panel></Rise>
                <Rise className="xl:col-span-7"><Panel className="h-full" title="Reports by status" action={<Link to="/admin/moderation" state={{ department: 'admin' }} className="text-[12px] font-medium text-[var(--ff-link)] hover:underline">Open queue</Link>}>{modTotal ? <ShareList rows={[{ name: 'Waiting', value: mod.pending || 0, color: C.gold }, { name: 'In review', value: mod.reviewing || 0, color: C.sapphire }, { name: 'Actioned', value: mod.actioned || 0, color: C.profit }, { name: 'Dismissed', value: mod.dismissed || 0, color: C.slate }]} total={modTotal} /> : <Empty>No reports yet.</Empty>}</Panel></Rise>
              </div>
            </>
          )}

          {tab === 'superadmin' && (
            <>
              <Grid>
                <Rise><Kpi id="m-staff" icon={ShieldCheck} label="Staff accounts" value={staff?.total} sub={staff ? `${num(staff.counts?.superadmin)} super admins · ${num(staff.counts?.admin)} admins` : 'Staff list unavailable'} kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-2fa" icon={KeyRound} label="Two-factor on" value={twoFactor} sub={staff?.total ? `${num(staff.total - (twoFactor || 0))} use a password only` : 'No staff yet'} kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-learners" icon={Users} label="Learner accounts" value={learners?.total} sub={`${num(learners?.newIn30Days)} new in 30 days`} kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-archived" icon={Archive} label="Archived learners" value={learners?.archived} sub="Closed or removed accounts" kind="none" className="h-full" /></Rise>
              </Grid>
              <Grid>
                <Rise><Kpi id="m-rev" icon={Wallet} label="Revenue" value={d.rev?.total} format={d.fm} sub={`Paid purchases, ${DAYS} days`} kind="step" series={d.revenueDaily.map((p) => p.revenue)} color={C.sapphire} artH={48} className="h-full" /></Rise>
                <Rise><Kpi id="m-course" icon={BookOpen} label="Courses" value={d.rev?.course} format={d.fm} sub="Course purchases" kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-coins" icon={Coins} label="FunCoin packs" value={d.rev?.funcoin} format={d.fm} sub="Coin pack purchases" kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-sig" icon={CreditCard} label="Pro signals" value={d.rev?.signal} format={d.fm} sub="Subscriptions" kind="none" className="h-full" /></Rise>
              </Grid>
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                <Rise className="xl:col-span-8"><Panel title="Revenue by day" minHeight={260}><TrendChart data={d.revenueDaily} series={[{ key: 'revenue', name: 'Revenue', color: C.sapphire }]} format={d.fm} /></Panel></Rise>
                <Rise className="xl:col-span-4"><Panel className="h-full" title="How learners pay" sub="By channel"><Donut rows={d.methods} centre={[money(d.methodsTotal, false), 'paid']} fmt={(v) => money(v, false)} /></Panel></Rise>
              </div>
              <Rise><Panel title="Revenue mix" sub="Where the money came from"><SegmentBar rows={[{ name: 'Courses', value: d.rev?.course || 0, color: C.sapphire }, { name: 'FunCoin packs', value: d.rev?.funcoin || 0, color: C.teal }, { name: 'Pro signals', value: d.rev?.signal || 0, color: C.violet }]} fmt={d.fm} /></Panel></Rise>
            </>
          )}

          {tab === 'it' && (
            <Grid>
              <Rise><Kpi id="m-open" icon={Activity} label="Open practice trades" value={d.sim?.totalActiveTrades} sub={d.sim?.mostTradedStock ? `Most traded: ${d.sim.mostTradedStock}` : 'None open'} kind="none" className="h-full" /></Rise>
              <Rise><Kpi id="m-traders" icon={TrendingUp} label="Traders" value={d.sim?.totalUsers} sub="Learners who have practised" kind="none" className="h-full" /></Rise>
              <Rise><Kpi id="m-vol" icon={Coins} label="In open trades" value={d.sim?.totalVolume} format={(v) => `${Math.round(v).toLocaleString()} FUN`} sub="Practice coins at stake" kind="none" className="h-full" /></Rise>
              <Rise><Kpi id="m-pnl" icon={Wallet} label="Practice P&L" value={d.sim?.totalProfitLoss} format={(v) => `${Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '\u2212' : ''}${Math.abs(Math.round(v)).toLocaleString()} FUN`} sub="Across closed trades" kind="none" tone={(d.sim?.totalProfitLoss ?? 0) < 0 ? 'text-[var(--ff-loss)]' : (d.sim?.totalProfitLoss ?? 0) > 0 ? 'text-[var(--ff-profit)]' : undefined} className="h-full" /></Rise>
            </Grid>
          )}

          {tab === 'marketing' && (
            <>
              <Grid>
                <Rise><Kpi id="m-new" icon={TrendingUp} label="Enrolments" value={enrol?.inWindow} delta={enrol?.previousWindow ? ((enrol.inWindow - enrol.previousWindow) / enrol.previousWindow) * 100 : null} sub={`Against ${num(enrol?.previousWindow)} the ${DAYS} days before`} kind="bars" series={d.enrolDaily.map((p) => p.enrolments)} color={C.sapphire} artH={48} className="h-full" /></Rise>
                <Rise><Kpi id="m-live2" icon={BookOpen} label="Courses live" value={d.cd?.catalogue?.published} sub={`${num(d.cd?.catalogue?.draft)} in draft`} kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="m-att" icon={AlertTriangle} label="Need attention" value={d.cd?.attention?.length} sub="Courses with something to fix" kind="none" tone={d.cd?.attention?.length ? 'text-[var(--ff-reward-ink)]' : undefined} className="h-full" /></Rise>
                <Rise><Kpi id="m-rat" icon={Star} label="Lesson rating" value={d.cd?.ratings?.average} format={(v) => v.toFixed(1)} sub={`${num(d.cd?.ratings?.inWindow)} new reviews`} kind="none" className="h-full" /></Rise>
              </Grid>
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                <Rise className="xl:col-span-7"><Panel title="Enrolments by day" minHeight={260}><TrendChart data={d.enrolDaily} series={[{ key: 'enrolments', name: 'Enrolments', color: C.sapphire }]} /></Panel></Rise>
                <Rise className="xl:col-span-5">
                  <Panel className="h-full" title="Needs attention" sub="Fix these before promoting a course" action={<Link to="/admin/course-insights" state={{ department: 'marketing' }} className="text-[12px] font-medium text-[var(--ff-link)] hover:underline">Marketing dashboard</Link>}>
                    {d.cd?.attention?.length ? (
                      <ul className="max-h-[260px] space-y-2 overflow-y-auto">
                        {d.cd.attention.map((a) => (
                          <li key={a.id}>
                            <button type="button" onClick={() => navigate(`/admin/courses/${a.id}/edit`)} className="w-full rounded-lg border border-[var(--ff-border)] p-3 text-left transition-colors hover:border-[var(--ff-primary)]">
                              <p className="truncate text-[13px] font-semibold text-[var(--ff-text-1)]">{a.title}</p>
                              <p className="mt-0.5 truncate text-[12px] text-[var(--ff-text-2)]">{a.issues.join(' · ')}</p>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : <Empty>Every course is ready.</Empty>}
                  </Panel>
                </Rise>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
