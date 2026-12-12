import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CountUp, Rise, stagger } from '@/components/console/motion';
import { Panel, cx, num } from './kit';
import { StatePanel } from '@/components/console/StatePanel';
import { useGrowth } from '../growth/useGrowth';
import {
  BestWorst, Change, CompareCard, GrowthStale, GrowthState, PLATFORMS, PlatformBars, PlatformDot, SectionHead, SplitBar, TRACKED, TrackingNote,
} from '../growth/parts';
import { exploreTo } from '../growth/metrics';

/**
 * Management → Analytics → Revenue: where the money comes from and whether it is growing.
 *
 *   figures    revenue, orders, average order and refunds, each over the previous period
 *   per user   revenue per paying user, per active user, the share of active users who pay, and
 *              lifetime revenue per customer
 *   by app     revenue per day stacked by Android, iOS and web, and a table of each app against the
 *              previous period
 *   by product courses, FunCoin packs and Pro signals; the top courses of the period
 *
 * One read of GET /dashboard/growth; the period (daily, weekly, monthly or all) is shared with
 * Overview. With All there is no previous period, so changes are left out.
 */

const PRODUCTS = [
  { key: 'course', label: 'Courses' },
  { key: 'funcoin', label: 'FunCoin packs' },
  { key: 'signal', label: 'Pro signals' },
];

const pct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v < 10 ? v.toFixed(1) : Math.round(v)}%`);

export default function Revenue({ period, currency }) {
  const { g, loading, error, stale, retrying, tries, reload } = useGrowth(period, currency);

  const ratios = useMemo(() => {
    if (!g) return [];
    const per = (w) => ({
      arppu: w.payers ? w.revenue.total / w.payers : 0,
      arpu: w.active.total ? w.revenue.total / w.active.total : 0,
      paying: w.active.total ? (w.payers / w.active.total) * 100 : 0,
    });
    const a = per(g.now);
    const b = g.previous ? per(g.previous) : {};
    return [
      ['Revenue per paying user', a.arppu, b.arppu, g.fm, 'What each customer spent in the period', exploreTo('arppu')],
      ['Revenue per active user', a.arpu, b.arpu, g.fm, 'Revenue spread over everyone who used the app', exploreTo('active')],
      ['Active users who paid', a.paying, b.paying, pct, 'Paying users ÷ active users', exploreTo('payers')],
      ['Lifetime revenue per customer', g.lifetime.payers ? g.lifetime.revenue.total / g.lifetime.payers : 0, undefined, g.fm, `${num(g.lifetime.payers)} customers since launch`, exploreTo('revenue', { period: 'all' })],
    ];
  }, [g]);

  if (!g) return <GrowthState loading={loading} error={error} reload={reload} retrying={retrying} tries={tries} />;

  const n = g.now;
  const p = g.previous;
  const line = (pick) => g.cur.map((r) => ({ date: r.date, v: pick(r) }));
  const prevLine = (pick) => g.prev.map((r) => ({ date: r.date, v: pick(r) }));
  const aov = (w) => (w.orders ? w.revenue.total / w.orders : 0);
  const productTotal = PRODUCTS.reduce((s, x) => s + (n.products[x.key] || 0), 0);

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
      <GrowthStale stale={stale} reload={reload} />
      <SectionHead title="Money" note={g.text.chart} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="Revenue" help="Paid purchases. Bar: share by app." value={n.revenue.total} was={p?.revenue.total} format={g.fm} cur={line((r) => r.revenue.total)} prev={prevLine((r) => r.revenue.total)} split={TRACKED.map((x) => ({ key: x.key, value: n.revenue[x.key] }))} explore={{ to: exploreTo('revenue') }} /></Rise>
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="Orders" help="Paid purchases, counted one by one" value={n.orders} was={p?.orders} cur={line((r) => r.orders)} prev={prevLine((r) => r.orders)} explore={{ to: exploreTo('orders') }} /></Rise>
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="Average order" help={`Revenue ÷ orders. The chart is each ${g.unit}'s average.`} value={aov(n)} was={p ? aov(p) : undefined} format={g.fm} cur={line((r) => (r.orders ? r.revenue.total / r.orders : 0))} prev={prevLine((r) => (r.orders ? r.revenue.total / r.orders : 0))} explore={{ to: exploreTo('aov') }} /></Rise>
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="Refunds" help="Purchases refunded or revoked by the store, by the day of the refund" value={n.refunds} was={p?.refunds} invert valueNote={`${g.fm(n.refundAmount)} given back`} cur={line((r) => r.refunds)} prev={prevLine((r) => r.refunds)} explore={{ to: exploreTo('refunds') }} /></Rise>
      </div>

      <Rise>
        <section className="ff-card grid grid-cols-2 overflow-hidden rounded-2xl md:grid-cols-4">
          {ratios.map(([label, v, was, f, note, to], i) => (
            <Link key={label} to={to} className={cx('flex min-w-0 flex-col gap-0.5 px-5 py-4 transition-colors hover:bg-[var(--ff-hover)]', i % 2 === 1 && 'border-l border-[var(--ff-divider)]', i > 1 && 'border-t border-[var(--ff-divider)] md:border-t-0', i > 0 && 'md:border-l')}>
              <span className="text-[12px] font-medium text-[var(--ff-text-2)]">{label}</span>
              <span className="text-[22px] font-bold leading-8 tracking-tight tabular-nums text-[var(--ff-text-1)]"><CountUp value={v} format={f} /></span>
              <Change now={v} was={was} label="" className="text-[11.5px]" />
              <span className="text-[11px] text-[var(--ff-text-3)]">{note}</span>
            </Link>
          ))}
        </section>
      </Rise>

      <SectionHead title="By app" note="Google Play is Android, the App Store is iOS, Stripe checkout is the web" link={{ to: '/admin/payments', state: { department: 'superadmin' }, label: 'All payments' }} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Rise className="xl:col-span-7"><Panel className="h-full" action={<Link to={exploreTo('revenue', { view: 'app' })} className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">Explore</Link>} title={`Revenue by app, ${g.unit} by ${g.unit}`} sub={`Hover a ${g.unit} for each app`} minHeight={260}><PlatformBars label={g.label} rows={g.cur} pick={(r) => r.revenue} format={g.fm} /></Panel></Rise>
        <Rise className="xl:col-span-5">
          <Panel className="h-full" title="Each app against the previous period" bodyClass="p-0">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[var(--ff-divider)] text-left text-[11.5px] text-[var(--ff-text-2)]">
                  <th className="px-4 py-2.5 font-medium">App</th>
                  <th className="px-3 py-2.5 text-right font-medium">Now</th>
                  <th className="px-3 py-2.5 text-right font-medium">Before</th>
                  <th className="px-4 py-2.5 text-right font-medium">Change</th>
                </tr>
              </thead>
              <tbody>
                {PLATFORMS.filter((x) => x.key !== 'unknown' || n.revenue.unknown || p?.revenue.unknown).map((x) => (
                  <tr key={x.key} className="border-b border-[var(--ff-divider)] last:border-0">
                    <td className="px-4 py-3">
                      <Link to={exploreTo('revenue', { app: x.key })} className="inline-flex items-center gap-2 font-medium text-[var(--ff-text-1)] hover:text-[var(--ff-link)]"><PlatformDot k={x.key} />{x.label}</Link>
                      <span className="block text-[11px] text-[var(--ff-text-3)]">{n.revenue.total ? Math.round((n.revenue[x.key] / n.revenue.total) * 100) : 0}% of revenue</span>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-[var(--ff-text-1)]">{g.fm(n.revenue[x.key])}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--ff-text-2)]">{p ? g.fm(p.revenue[x.key]) : '—'}</td>
                    <td className="px-4 py-3 text-right"><Change now={n.revenue[x.key]} was={p?.revenue[x.key]} label="" /></td>
                  </tr>
                ))}
                <tr className="bg-[var(--ff-panel-head)]">
                  <td className="px-4 py-3 font-semibold text-[var(--ff-text-1)]">All apps</td>
                  <td className="px-3 py-3 text-right font-bold tabular-nums text-[var(--ff-text-1)]">{g.fm(n.revenue.total)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-[var(--ff-text-2)]">{p ? g.fm(p.revenue.total) : '—'}</td>
                  <td className="px-4 py-3 text-right"><Change now={n.revenue.total} was={p?.revenue.total} label="" /></td>
                </tr>
              </tbody>
            </table>
            <div className="px-4 pb-4 pt-3"><SplitBar rows={PLATFORMS.map((x) => ({ key: x.key, value: g.lifetime.revenue[x.key] }))} /><p className="mt-1.5 text-[11px] text-[var(--ff-text-3)]">All time: {PLATFORMS.filter((x) => x.key !== 'unknown' || g.lifetime.revenue.unknown).map((x) => `${x.label} ${g.fm(g.lifetime.revenue[x.key])}`).join(' · ')}</p></div>
          </Panel>
        </Rise>
      </div>

      <SectionHead title="By product" note="What people pay for" />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Rise className="xl:col-span-4">
          <Panel className="h-full" title="Products" sub="Revenue this period, and the change" action={<Link to={exploreTo('revenue', { view: 'product' })} className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">Explore</Link>}>
            <ul className="space-y-3">
              {PRODUCTS.map((x) => {
                const share = productTotal ? (n.products[x.key] / productTotal) * 100 : 0;
                return (
                  <li key={x.key}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[13px] font-medium text-[var(--ff-text-1)]">{x.label}</span>
                      <span className="text-[13px] font-semibold tabular-nums text-[var(--ff-text-1)]">{g.fm(n.products[x.key])}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--ff-sunken)]"><span className="block h-full rounded-full bg-[var(--ff-primary)]" style={{ width: `${share}%` }} /></div>
                    <div className="mt-0.5 flex justify-between text-[11px] text-[var(--ff-text-3)]"><span>{Math.round(share)}% of revenue</span><Change now={n.products[x.key]} was={p?.products[x.key]} label="" className="text-[11px]" /></div>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </Rise>
        <Rise className="xl:col-span-4">
          <Panel className="h-full" title="Top courses" sub="By revenue this period" bodyClass="p-0" action={<Link to="/admin/course-insights" state={{ department: 'marketing' }} className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">Course insights</Link>}>
            {g.topCourses.length ? (
              <ol>
                {g.topCourses.map((c, i) => (
                  <li key={c.id} className="flex items-center gap-3 border-b border-[var(--ff-divider)] px-4 py-2.5 last:border-0">
                    <span className="w-4 text-[12px] font-semibold tabular-nums text-[var(--ff-text-3)]">{i + 1}</span>
                    {c.photo ? <img src={c.photo} alt="" className="h-8 w-12 shrink-0 rounded-md object-cover" /> : <span className="h-8 w-12 shrink-0 rounded-md bg-[var(--ff-sunken)]" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-[var(--ff-text-1)]">{c.title}</span>
                      <span className="block text-[11px] text-[var(--ff-text-3)]">{num(c.sales)} {c.sales === 1 ? 'sale' : 'sales'}</span>
                    </span>
                    <span className="text-[13px] font-semibold tabular-nums text-[var(--ff-text-1)]">{g.fm(c.revenue)}</span>
                  </li>
                ))}
              </ol>
            ) : <StatePanel compact art="courses" title="No course sales this period" text="Try a longer period." />}
          </Panel>
        </Rise>
        <Rise className="xl:col-span-4">
          <Panel className="h-full" title="Highs and lows" sub="Revenue and orders">
            <div className="space-y-4">
              <div><p className="mb-1.5 text-[12px] font-semibold text-[var(--ff-text-2)]">Revenue</p><BestWorst label={g.label} rows={g.cur} pick={(r) => r.revenue.total} format={g.fm} unit={g.unit} /></div>
              <div><p className="mb-1.5 text-[12px] font-semibold text-[var(--ff-text-2)]">Orders</p><BestWorst label={g.label} rows={g.cur} pick={(r) => r.orders} format={num} unit={g.unit} /></div>
            </div>
          </Panel>
        </Rise>
      </div>
      <TrackingNote g={g} />
    </motion.div>
  );
}
