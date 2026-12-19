import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LayoutDashboard } from 'lucide-react';
import { useCachedState } from '@/lib/pageCache';
import { api } from '@/api/axios';
import { PaymentInstrument } from '@/components/shared/PaymentInstrument';
import { formatInr, formatUsd, formatShortDateTime, parseServerDate } from '@/lib/format';
import { CountUp, Rise, stagger } from '@/components/console/motion';
import { PageHeader, Panel, PillToggle, cx, num } from '../analytics/kit';
import { ErrorState, StaleNote, StatePanel } from '@/components/console/StatePanel';
import UserStats from './UserStats';
import { CURRENCIES, PERIODS, periodText, useCurrency, useGrowth, usePeriod } from '../growth/useGrowth';
import {
  Change, CompareCard, GrowthStale, GrowthState, Movers, PlatformCards, Record, SectionHead, TRACKED, TrackingNote,
} from '../growth/parts';
import { exploreTo } from '../growth/metrics';

/**
 * Management → Overview, in two tabs listed under it in the sidebar: Dashboard and Users
 * (UserStats.jsx).
 *
 * Dashboard is how FunFin is doing right now, laid out like the Google Play Console statistics:
 * today against yesterday, the headline figures with this period drawn over the previous one, what
 * moved most (falls first), each app platform on its own, all-time records, the catalogue and the
 * latest purchases. Growth figures come from GET /dashboard/growth (one read); the catalogue and the
 * purchases keep their own endpoints. Everything is cached, so coming back shows the last figures at
 * once while they refresh.
 */

// The page's two tabs, listed under Overview in the sidebar (`?tab=`).
const TABS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'users', label: 'Users' },
];

const initials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

const ago = (value) => {
  const d = parseServerDate(value);
  if (!d) return null;
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const days = Math.floor(s / 86400);
  return days === 1 ? 'yesterday' : `${days} days ago`;
};

/**
 * One cached read for a panel: [data, loading, error, reload]. A failed read keeps the last data
 * (if any) and sets `error`, so the panel can say it couldn't load instead of showing zeros.
 */
function useLoad(path, params, key) {
  const [data, setData] = useCachedState(key, null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    api.get(path, { params })
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // params identity changes every render; key carries what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, tick, setData]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return [data, loading, error, reload];
}

const platformSplit = (bucket) => TRACKED.map((p) => ({ key: p.key, value: bucket?.[p.key] || 0 })).concat([{ key: 'unknown', value: bucket?.unknown || 0 }]);

export default function Dashboard() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'dashboard';
  const setTab = (k) => setParams((p) => { p.set('tab', k); return p; }, { replace: true });
  const [period, setPeriod] = usePeriod();
  const [currency, setCurrency] = useCurrency();
  const t = periodText(period);
  const span = `${t.span}${t.against ? `, ${t.against}` : ''}.`;

  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader
        title="Overview"
        icon={LayoutDashboard}
        description={tab === 'users' ? `Who uses FunFin, on which app, and who comes back. ${span}` : `How FunFin is doing: money, users and each app. ${span}`}
      >
        <PillToggle label="View" options={TABS} value={tab} onChange={setTab} />
        {/* Users has no money figures, so the currency switch is hidden there, but it keeps its
            place: otherwise the View switch beside it jumps sideways on every change of tab. */}
        <div className={tab === 'users' ? 'invisible' : 'contents'} aria-hidden={tab === 'users' || undefined} inert={tab === 'users'}>
          <PillToggle label="Currency" options={CURRENCIES} value={currency} onChange={setCurrency} />
        </div>
        <PillToggle label="Period" options={PERIODS} value={period} onChange={setPeriod} />
      </PageHeader>
      {tab === 'users' ? <UserStats period={period} currency={currency} /> : <Pulse period={period} currency={currency} />}
    </div>
  );
}

// Days for the endpoints that still take a window (summary and catalogue).
const WINDOW_DAYS = { day: 1, week: 7, month: 30, all: 90 };

function Pulse({ period, currency }) {
  const { g, loading, error, stale, retrying, tries, reload } = useGrowth(period, currency);
  const days = WINDOW_DAYS[period];
  const [summary, summaryLoading, summaryError, reloadSummary] = useLoad('/dashboard/summary', { windowDays: days }, `dashboard:summary:${days}`);
  const [catalogue, catalogueLoading, catalogueError, reloadCatalogue] = useLoad('/course-dashboard', { days }, `dashboard:courses:${days}`);
  const [recent, recentLoading, recentError, reloadRecent] = useLoad('/dashboard/recent-transactions', { limit: 10 }, 'dashboard:recent');
  // The catalogue panel reads two endpoints; it is an error only when neither has anything to show.
  const catalogueFailed = (summaryError && !summary) && (catalogueError && !catalogue);
  const reloadCatalogueBoth = () => { reloadSummary(); reloadCatalogue(); };
  const transactions = recent?.transactions || [];
  const courses = summary?.courses;

  const movers = useMemo(() => {
    if (!g?.previous) return [];
    const n = g.now;
    const p = g.previous;
    const list = [
      { label: 'Revenue', now: n.revenue.total, was: p.revenue.total, format: g.fm, to: exploreTo('revenue') },
      { label: 'New users', now: n.signups.total, was: p.signups.total, to: exploreTo('signups') },
      { label: 'Active users', now: n.active.total, was: p.active.total, to: exploreTo('active') },
      { label: 'Paying users', now: n.payers, was: p.payers, to: exploreTo('payers') },
      { label: 'Orders', now: n.orders, was: p.orders, to: exploreTo('orders') },
      { label: 'Refunds', now: n.refunds, was: p.refunds, invert: true, to: exploreTo('refunds') },
    ];
    TRACKED.forEach((pl) => {
      list.push({ label: `${pl.label} revenue`, now: n.revenue[pl.key], was: p.revenue[pl.key], format: g.fm, to: exploreTo('revenue', { app: pl.key }) });
      list.push({ label: `${pl.label} new users`, now: n.signups[pl.key], was: p.signups[pl.key], to: exploreTo('signups', { app: pl.key }) });
      list.push({ label: `${pl.label} active users`, now: n.active[pl.key], was: p.active[pl.key], to: exploreTo('active', { app: pl.key }) });
    });
    return list;
  }, [g]);

  if (!g) return <GrowthState loading={loading} error={error} reload={reload} retrying={retrying} tries={tries} />;

  const today = g.today.now;
  const yesterday = g.today.yesterday;
  const line = (pick) => g.cur.map((r) => ({ date: r.date, v: pick(r) }));
  const prevLine = (pick) => g.prev.map((r) => ({ date: r.date, v: pick(r) }));
  const best = g.lifetime.bestRevenueDay;
  const bestSignup = g.lifetime.bestSignupDay;
  const inPeriod = (d) => d && d >= String(g.cur[0]?.date || '').slice(0, 10);
  const lastSale = transactions.find((t) => (t.amountUsd || t.amountInr) && !t.testPurchase);

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
      <GrowthStale stale={stale} reload={reload} />
      {/* ── Today (Daily already shows today in full) ── */}
      {period !== 'day' && <Rise>
        <section className="ff-card grid grid-cols-2 overflow-hidden rounded-2xl md:grid-cols-5">
          {[
            ['Revenue today', today.revenue, yesterday.revenue, g.fm, 'revenue'],
            ['New users today', today.signups, yesterday.signups, num, 'signups'],
            ['Active today', today.active, yesterday.active, num, 'active'],
            ['Orders today', today.orders, yesterday.orders, num, 'orders'],
          ].map(([label, v, was, f, metric], i) => (
            <Link key={label} to={exploreTo(metric, { period: 'day' })} className={cx('flex min-w-0 flex-col gap-0.5 px-5 py-4 transition-colors hover:bg-[var(--ff-hover)]', i % 2 === 1 && 'border-l border-[var(--ff-divider)]', i > 1 && 'border-t border-[var(--ff-divider)] md:border-t-0', i > 0 && 'md:border-l')}>
              <span className="text-[12px] font-medium text-[var(--ff-text-2)]">{label}</span>
              <span className="text-[24px] font-bold leading-8 tracking-tight tabular-nums text-[var(--ff-text-1)]"><CountUp value={v ?? 0} format={f} /></span>
              <Change now={v} was={was} label="vs. yesterday at this time" className="text-[11.5px]" />
            </Link>
          ))}
          <div className="col-span-2 flex min-w-0 flex-col gap-0.5 border-t border-[var(--ff-divider)] bg-[var(--ff-panel-head)] px-5 py-4 md:col-span-1 md:border-l md:border-t-0">
            <span className="text-[12px] font-medium text-[var(--ff-text-2)]">Last sale</span>
            <span className="truncate text-[18px] font-bold leading-8 tabular-nums text-[var(--ff-text-1)]">{(lastSale && ago(lastSale.createdAt)) || '—'}</span>
            <span className="truncate text-[11.5px] text-[var(--ff-text-3)]">{lastSale ? `${g.fmTx(lastSale)} · ${lastSale.type === 'course' ? 'Course' : lastSale.type === 'funcoin' ? 'FunCoin pack' : 'Pro signals'}` : recentError && !recent ? 'Couldn’t load purchases' : !recent ? 'Loading…' : 'No paid purchase yet'}</span>
          </div>
        </section>
      </Rise>}

      {/* ── How are your KPIs? ── */}
      <SectionHead title="How are your KPIs?" note={g.text.chart} />
      <div className="performance-grid grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="Revenue" help="Paid purchases across courses, FunCoin packs and Pro signals. Bar: share by app." value={g.now.revenue.total} was={g.previous?.revenue.total} format={g.fm} cur={line((r) => r.revenue.total)} prev={prevLine((r) => r.revenue.total)} split={platformSplit(g.now.revenue)} explore={{ to: exploreTo('revenue') }} /></Rise>
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="New users" help="App accounts created. Bar: share by the app they signed up on." value={g.now.signups.total} was={g.previous?.signups.total} cur={line((r) => r.signups.total)} prev={prevLine((r) => r.signups.total)} split={platformSplit(g.now.signups)} explore={{ to: exploreTo('signups') }} /></Rise>
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="Active users" help={`Different people who used the app in the period. The chart is active users per ${g.unit}.`} value={g.now.active.total} was={g.previous?.active.total} valueNote={`${num(g.now.avgDailyActive)} a day on average`} cur={line((r) => r.active.total)} prev={prevLine((r) => r.active.total)} split={platformSplit(g.now.active)} explore={{ to: exploreTo('active') }} /></Rise>
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="Paying users" help={`Different people who paid in the period. The chart is payers per ${g.unit}.`} value={g.now.payers} was={g.previous?.payers} valueNote={g.now.payers ? `${g.fm(g.now.revenue.total / g.now.payers)} each on average` : 'No payers yet this period'} cur={line((r) => r.payers)} prev={prevLine((r) => r.payers)} explore={{ to: exploreTo('payers') }} /></Rise>
      </div>

      {/* ── What moved ── */}
      {g.previous && (
        <>
          <SectionHead title="What moved" note={`Biggest changes ${g.text.against}. Falls come first.`} />
          <Rise><Movers items={movers} /></Rise>
        </>
      )}

      {/* ── Apps ── */}
      <SectionHead title="By app" note="Android, iOS and web side by side" link={{ to: '/admin/analytics?tab=revenue', label: 'Revenue details' }} />
      <Rise><PlatformCards g={g} /></Rise>

      {/* ── Records ── */}
      <SectionHead title="All time" note="Since FunFin started taking payments" />
      <Rise>
        <section className="ff-card grid grid-cols-1 gap-4 rounded-2xl p-5 md:grid-cols-4">
          <div className="min-w-0">
            <p className="text-[11.5px] text-[var(--ff-text-2)]">Lifetime revenue</p>
            <p className="text-[30px] font-bold leading-10 tracking-tight tabular-nums text-[var(--ff-text-1)]"><CountUp value={g.lifetime.revenue.total} format={g.fm} /></p>
            <p className="text-[11px] text-[var(--ff-text-3)]">{[...TRACKED, { key: 'unknown', label: 'Other' }].filter((p) => p.key !== 'unknown' || g.lifetime.revenue.unknown).map((p) => `${p.label} ${g.fm(g.lifetime.revenue[p.key])}`).join(' · ')}</p>
          </div>
          <Record label="Best revenue day ever" value={g.fm(best.amount)} date={best.date} inPeriod={inPeriod(best.date) && best.amount > 0} />
          <Record label="Most sign-ups in a day" value={num(bestSignup.count)} date={bestSignup.date} inPeriod={inPeriod(bestSignup.date)} />
          <Record label="Paying customers, all time" value={num(g.lifetime.payers)} note="People who paid at least once" />
        </section>
      </Rise>

      {/* ── Catalogue ── */}
      <SectionHead title="Catalogue" note="Courses learners can find in the app" link={{ to: '/admin/courses', label: 'View courses' }} />
      <Rise>
        {catalogueFailed ? (
          <div className="ff-card rounded-2xl"><ErrorState compact what="the catalogue" onRetry={reloadCatalogueBoth} retrying={summaryLoading || catalogueLoading} /></div>
        ) : (
        <div className="ff-card grid grid-cols-2 overflow-hidden rounded-2xl md:grid-cols-4">
          {[
            ['Courses live', courses?.published, 'Visible to learners'],
            ['In draft', courses?.draft, 'Not yet published'],
            ['Lessons', catalogue?.catalogue?.lessons, catalogue?.catalogue?.hours != null ? `${Number(catalogue.catalogue.hours).toFixed(1)} hours of video` : 'Hours of video'],
            ['Lesson rating', catalogue?.ratings?.average, catalogue?.ratings?.count != null ? `${num(catalogue.ratings.count)} reviews` : 'Reviews', (v) => v.toFixed(1)],
          ].map(([label, v, sub, f], i) => (
            <div key={label} className={cx('flex flex-col gap-1 px-5 py-4', i > 0 && 'md:border-l md:border-[var(--ff-divider)]', i % 2 === 1 && 'border-l border-[var(--ff-divider)]', i > 1 && 'border-t border-[var(--ff-divider)] md:border-t-0')}>
              <span className="text-[12.5px] font-medium text-[var(--ff-text-2)]">{label}</span>
              <span className="text-[24px] font-bold leading-8 tracking-tight tabular-nums text-[var(--ff-text-1)]">{v == null || !Number.isFinite(Number(v)) ? '—' : f ? f(Number(v)) : num(v)}</span>
              <span className="text-[11.5px] text-[var(--ff-text-3)]">{sub}</span>
            </div>
          ))}
        </div>
        )}
      </Rise>

      <Rise>
        <Panel title="Latest purchases" sub={`${num(transactions.length)} shown, newest first`} action={<Link to="/admin/payments" state={{ department: 'superadmin' }} className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">All payments</Link>} bodyClass="p-0" minHeight={160}>
          {recentLoading && !recent ? (
            <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />)}</div>
          ) : recentError && !recent ? (
            <ErrorState compact what="the latest purchases" onRetry={reloadRecent} retrying={recentLoading} />
          ) : transactions.length === 0 ? (
            <StatePanel compact art="payments" title="No purchases yet" text="Paid purchases show here as they come in." />
          ) : (
            <div className="overflow-x-auto">
              {recentError && <StaleNote onRetry={reloadRecent} what="the last purchases" className="px-4 pt-3" />}
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-[var(--ff-divider)] text-left text-xs text-[var(--ff-text-2)]">
                    <th className="px-4 py-2.5 font-medium">Customer</th>
                    <th className="px-3 py-2.5 font-medium">Type</th>
                    <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                    <th className="px-3 py-2.5 font-medium">Method</th>
                    <th className="px-4 py-2.5 font-medium">When</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={`${tx.type}-${tx.id}`} className="border-b border-[var(--ff-divider)] last:border-0 hover:bg-[var(--ff-hover)]">
                      <td className="px-4 py-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ff-primary-soft)] text-[11px] font-semibold text-[var(--ff-on-primary-soft)]">
                            {initials(tx.userName || 'User')}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--ff-text-1)]">{tx.userName || 'Unknown user'}</p>
                            <p className="truncate text-xs text-[var(--ff-text-3)]">{tx.userEmail || `#${tx.userId}`}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[var(--ff-text-2)]">{tx.type === 'course' ? 'Course' : tx.type === 'funcoin' ? 'FunCoin pack' : 'Pro signals'}</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="font-semibold tabular-nums text-[var(--ff-text-1)]">{tx.amountUsd != null ? formatUsd(tx.amountUsd) : '—'}</span>
                        <span className="block text-xs tabular-nums text-[var(--ff-text-3)]">{formatInr(tx.amountInr)}</span>
                      </td>
                      <td className="px-3 py-2.5"><PaymentInstrument instrument={tx.paymentInstrument} channel={tx.channel} test={tx.testPurchase} /></td>
                      <td className="px-4 py-2.5 text-xs text-[var(--ff-text-2)]">{formatShortDateTime(tx.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </Rise>
      <TrackingNote g={g} />
    </motion.div>
  );
}
