import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, LayoutDashboard, UserPlus, Users, Wallet } from 'lucide-react';
import { useCachedState } from '@/lib/pageCache';
import { api } from '@/api/axios';
import { PaymentInstrument } from '@/components/shared/PaymentInstrument';
import { formatInr, formatUsd, formatShortDateTime } from '@/lib/format';
import { Rise, stagger } from '@/components/console/motion';
import { C, Empty, Kpi, PageHeader, Panel, PillToggle, money, num } from '../analytics/kit';
import { StackedBars, TrendChart } from '../analytics/charts';

/**
 * Management → Overview: the state of FunFin for a chosen window. Learners, courses, new sign-ups
 * and revenue at the top, revenue by product and sign-ups by day in the middle, the latest purchases
 * below. Laid out the CLT Connect way (page header, 12 px gaps, report panels) in DESIGN.md colours.
 *
 * Each section loads on its own (summary, timeseries, recent transactions) and is cached, so coming
 * back shows the last figures at once while they refresh.
 */

const WINDOWS = [
  { key: 7, label: '7 days' },
  { key: 30, label: '30 days' },
  { key: 90, label: '90 days' },
];

const initials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

function useLoad(path, params, key, fallback = null) {
  const [data, setData] = useCachedState(key, null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.get(path, { params })
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => { if (!cancelled) setData((d) => d ?? fallback); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // params identity changes every render; key carries what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, setData]);
  return [data, loading];
}

export default function Dashboard() {
  const [days, setDays] = useCachedState('dashboard:windowDays', 30);
  const [summary] = useLoad('/dashboard/summary', { windowDays: days }, `dashboard:summary:${days}`);
  const [series] = useLoad('/dashboard/timeseries', { days }, `dashboard:timeseries:${days}`);
  const [recent, recentLoading] = useLoad('/dashboard/recent-transactions', { limit: 10 }, 'dashboard:recent', { transactions: [] });

  const d = useMemo(() => {
    const points = series?.points || [];
    const usd = (summary?.revenueUsd?.total ?? 0) > 0 || points.some((p) => (p.totalRevenueUsd ?? 0) > 0);
    const rev = usd ? summary?.revenueUsd : summary?.revenueInr;
    const k = (base) => `${base}${usd ? 'Usd' : 'Inr'}`;
    return {
      usd,
      fm: (v) => money(v, usd),
      rev,
      revenueDaily: points.map((p) => ({
        date: p.date,
        course: p[k('courseRevenue')] || 0,
        funcoin: p[k('funcoinRevenue')] || 0,
        signal: p[k('signalRevenue')] || 0,
      })),
      revenueSeries: points.map((p) => p[k('totalRevenue')] || 0),
      signupDaily: points.map((p) => ({ date: p.date, signups: p.signups || 0 })),
      signups: points.map((p) => p.signups || 0),
    };
  }, [summary, series]);

  const users = summary?.users;
  const courses = summary?.courses;
  const transactions = recent?.transactions || [];

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-3 pb-6 pt-1">
      <PageHeader title="Overview" icon={LayoutDashboard} description="The state of FunFin: learners, courses and money.">
        <PillToggle label="Time range" options={WINDOWS} value={days} onChange={setDays} />
      </PageHeader>

      <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Rise><Kpi id="ov-learners" icon={Users} label="Learners" value={users?.total} sub={`+${num(users?.newInWindow)} in ${days} days`} kind="ring" pct={users?.total ? (users.newInWindow / users.total) * 100 : 0} layout="split" artH={72} color={C.sapphire} className="h-full" /></Rise>
        <Rise><Kpi id="ov-courses" icon={BookOpen} label="Courses" value={courses?.total} sub={`${num(courses?.published)} published · ${num(courses?.draft)} draft`} kind="none" className="h-full" /></Rise>
        <Rise><Kpi id="ov-signups" icon={UserPlus} label="New sign-ups" value={users?.newInWindow} sub={`In the last ${days} days`} kind="area" series={d.signups} color={C.sapphire} artH={52} className="h-full" /></Rise>
        <Rise><Kpi id="ov-revenue" icon={Wallet} label="Revenue" value={d.rev?.total} format={d.fm} sub={`Courses ${d.fm(d.rev?.course || 0)} · FunCoin ${d.fm(d.rev?.funcoin || 0)} · Signals ${d.fm(d.rev?.signal || 0)}`} kind="step" series={d.revenueSeries} color={C.sapphire} artH={52} className="h-full" /></Rise>
      </motion.div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Rise className="xl:col-span-7">
          <Panel className="h-full" title="Revenue by day" sub="Paid purchases, by product" minHeight={260}>
            <StackedBars
              data={d.revenueDaily}
              keys={[{ key: 'course', name: 'Courses', color: C.sapphire }, { key: 'funcoin', name: 'FunCoin packs', color: C.teal }, { key: 'signal', name: 'Pro signals', color: C.violet }]}
              format={d.fm}
            />
          </Panel>
        </Rise>
        <Rise className="xl:col-span-5">
          <Panel className="h-full" title="New sign-ups" sub="Accounts created each day" minHeight={260}>
            <TrendChart data={d.signupDaily} series={[{ key: 'signups', name: 'Sign-ups', color: C.sapphire }]} height={240} />
          </Panel>
        </Rise>
      </div>

      <Rise>
        <Panel title="Recent transactions" sub={`${num(transactions.length)} shown, newest first`} bodyClass="p-0" minHeight={160}>
          {recentLoading && !recent ? (
            <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />)}</div>
          ) : transactions.length === 0 ? (
            <Empty>No transactions yet.</Empty>
          ) : (
            <div className="overflow-x-auto">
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
    </div>
  );
}
