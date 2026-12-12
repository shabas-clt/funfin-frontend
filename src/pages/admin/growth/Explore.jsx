import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowUp, Download, Telescope } from 'lucide-react';
import { api } from '@/api/axios';
import { formatShortDateTime } from '@/lib/format';
import { CountUp, Rise, stagger } from '@/components/console/motion';
import { PageHeader, Panel, PillToggle, cx, num } from '../analytics/kit';
import { ErrorState, StatePanel } from '@/components/console/StatePanel';
import { CURRENCIES, PERIODS, change, sum, useCurrency, useGrowth, usePeriod } from './useGrowth';
import {
  Change, CompareCard, Dot, GrowthStale, GrowthState, NoActivity, PLATFORMS, PlatformBars, TrackingNote, platformOf,
} from './parts';
import { METRICS, METRIC_KEYS, PRODUCT_KEYS, exploreTo, formatFor } from './metrics';

/**
 * Explore: one figure in depth, the Play Console way. Opened from every figure on Overview and
 * Analytics → Revenue (/admin/dashboard/explore/:metric).
 *
 *   controls   the figure, the period, the view (total, by app, by product) and one app on its own
 *   headline   this period, the one before, the change, and the best, average and slowest buckets
 *   chart      this period over the previous one, or stacked by app or product
 *   by app     each app against the previous period, with its share and a small trend
 *   every row  each hour, day or week with the same one of the previous period, sortable, as CSV
 *   context    what sits behind the figure: top courses, newest users, active users over time
 *
 * `?app=`, `?view=` and `?period=` in the address set the controls, so any figure can link straight
 * to its own slice.
 */

const APPS = [{ key: '', label: 'All apps' }, ...PLATFORMS.map((p) => ({ key: p.key, label: p.label }))];

export default function Explore() {
  const { metric: key } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = usePeriod();
  const [currency, setCurrency] = useCurrency();
  const metric = METRICS[key];

  // A link may carry the period; take it once, then the switch owns it.
  const linkedPeriod = params.get('period');
  useEffect(() => {
    if (linkedPeriod && PERIODS.some((p) => p.key === linkedPeriod)) {
      setPeriod(linkedPeriod);
      setParams((p) => { p.delete('period'); return p; }, { replace: true });
    }
  }, [linkedPeriod, setPeriod, setParams]);

  const app = PLATFORMS.some((p) => p.key === params.get('app')) ? params.get('app') : '';
  const views = [{ key: 'total', label: 'Total' }, ...(app ? [] : [{ key: 'app', label: 'By app' }]), ...(metric?.products && !app ? [{ key: 'product', label: 'By product' }] : [])];
  const view = views.some((v) => v.key === params.get('view')) ? params.get('view') : 'total';
  const set = (name, value) => setParams((p) => { if (value) p.set(name, value); else p.delete(name); return p; }, { replace: true });

  const { g, loading, error, stale, retrying, tries, reload } = useGrowth(period, currency);

  if (!metric) {
    return <StatePanel card art="results" title="No such figure" text="The link may be old. Pick a figure from the overview." action={{ label: 'Back to overview', to: '/admin/dashboard' }} />;
  }

  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader
        title={`${metric.title}${app ? ` · ${platformOf(app).label}` : ''}`}
        icon={Telescope}
        description={metric.about}
      >
        <button type="button" onClick={() => navigate(-1)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 text-[12.5px] font-medium text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]">
          <ArrowLeft className="h-3.5 w-3.5" />Back
        </button>
        {metric.money && <PillToggle label="Currency" options={CURRENCIES} value={currency} onChange={setCurrency} />}
        <PillToggle label="Period" options={PERIODS} value={period} onChange={setPeriod} />
      </PageHeader>

      {/* Controls */}
      <div className="ff-card flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-4 py-3">
        <label className="flex items-center gap-2 text-[12.5px] text-[var(--ff-text-2)]">
          Figure
          <select
            value={key}
            onChange={(e) => navigate({ pathname: `/admin/dashboard/explore/${e.target.value}`, search: params.toString() }, { replace: true })}
            className="h-9 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 text-[13px] font-medium text-[var(--ff-text-1)]"
          >
            {METRIC_KEYS.map((k) => <option key={k} value={k}>{METRICS[k].title}</option>)}
          </select>
        </label>
        <PillToggle label="View" options={views} value={view} onChange={(v) => set('view', v === 'total' ? '' : v)} />
        <PillToggle label="App" options={APPS} value={app} onChange={(v) => set('app', v)} />
      </div>

      <GrowthStale stale={stale} reload={reload} />
      {g ? <Body g={g} metric={metric} metricKey={key} app={app} view={view} period={period} /> : <GrowthState loading={loading} error={error} reload={reload} retrying={retrying} tries={tries} />}
    </div>
  );
}

function Body({ g, metric, metricKey, app, view, period }) {
  const fmt = formatFor(metric, g);
  const pick = (x) => (x ? metric.row(x)[app || 'total'] || 0 : 0);
  const nowV = metric.win(g.now)[app || 'total'] || 0;
  const wasV = g.previous ? metric.win(g.previous)[app || 'total'] || 0 : undefined;
  const cur = g.cur.map((r) => ({ date: r.date, v: pick(r) }));
  const prev = g.prev.map((r) => ({ date: r.date, v: pick(r) }));
  const vals = cur.map((r) => r.v);
  const best = cur.reduce((a, b) => (b.v > a.v ? b : a), cur[0] || { v: 0 });
  const worst = cur.reduce((a, b) => (b.v < a.v ? b : a), cur[0] || { v: 0 });
  const avg = vals.length ? sum(vals, (v) => v) / vals.length : 0;

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
      {/* Headline */}
      <Rise>
        <section className="ff-card grid grid-cols-2 overflow-hidden rounded-2xl md:grid-cols-3 xl:grid-cols-6">
          {[
            [g.text.span, <CountUp key="v" value={nowV} format={fmt} />, <Change key="c" now={nowV} was={wasV} invert={metric.invert} label="" className="text-[11.5px]" format={fmt} />],
            ['Before', wasV === undefined ? '—' : fmt(wasV), <span key="n" className="text-[11px] text-[var(--ff-text-3)]">{g.text.vs ? g.text.vs.replace('vs. ', '') : 'No earlier period'}</span>],
            ['Change', wasV === undefined ? '—' : `${nowV - wasV < 0 ? '\u2212' : '+'}${fmt(Math.abs(nowV - wasV))}`, <span key="n" className="text-[11px] text-[var(--ff-text-3)]">{wasV === undefined ? '' : nowV >= wasV ? 'More than before' : 'Less than before'}</span>],
            [`Best ${g.unit}`, fmt(best.v), <span key="n" className="text-[11px] text-[var(--ff-text-3)]">{best.date ? g.label(best.date, true) : ''}</span>],
            [`Average ${g.unit}`, fmt(avg), <span key="n" className="text-[11px] text-[var(--ff-text-3)]">over {num(cur.length)} {g.unit}s</span>],
            [`Slowest ${g.unit}`, fmt(worst.v), <span key="n" className="text-[11px] text-[var(--ff-text-3)]">{worst.date ? g.label(worst.date, true) : ''}</span>],
          ].map(([label, value, note], i) => (
            <div key={label} className={cx('flex min-w-0 flex-col gap-0.5 border-[var(--ff-divider)] px-5 py-4', i > 0 && 'border-l', i > 1 && 'border-t md:border-t-0', i === 2 && 'border-l-0 md:border-l', i > 2 && 'md:border-t xl:border-t-0', i === 3 && 'md:border-l-0 xl:border-l', i === 4 && 'border-l-0 md:border-l')}>
              <span className="truncate text-[12px] font-medium text-[var(--ff-text-2)]">{label}</span>
              <span className={cx('truncate font-bold tracking-tight tabular-nums text-[var(--ff-text-1)]', i === 0 ? 'text-[26px] leading-8' : 'text-[20px] leading-7')}>{value}</span>
              {note}
            </div>
          ))}
        </section>
      </Rise>

      {/* Chart */}
      <Rise>
        {view === 'total' ? (
          <CompareCard title={`${metric.title}${app ? ` on ${platformOf(app).label}` : ''}, ${g.unit} by ${g.unit}`} value={nowV} was={wasV} invert={metric.invert} format={fmt} cur={cur} prev={prev} label={g.label} vs={g.text.vs} names={g.text.names} chartHeight={300} />
        ) : (
          <Panel title={view === 'app' ? `${metric.title} by app` : `${metric.title} by product`} sub={metric.ratio ? 'Each app on its own line' : `Stacked, ${g.unit} by ${g.unit}. Hover for each part.`} minHeight={320}>
            {metric.ratio ? (
              <Lines rows={g.cur} metric={metric} fmt={fmt} label={g.label} />
            ) : view === 'app' ? (
              <PlatformBars rows={g.cur} pick={(r) => metric.row(r)} total={metric.overlap ? (r) => metric.row(r).total : undefined} format={fmt} label={g.label} height={300} />
            ) : (
              <PlatformBars rows={g.cur} pick={(r) => r.products} keys={PRODUCT_KEYS()} format={fmt} label={g.label} height={300} />
            )}
          </Panel>
        )}
      </Rise>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Rise className={metric.products ? 'xl:col-span-7' : 'xl:col-span-12'}>
          <Breakdown g={g} metric={metric} metricKey={metricKey} fmt={fmt} app={app} />
        </Rise>
        {metric.products && (
          <Rise className="xl:col-span-5"><Products g={g} /></Rise>
        )}
      </div>

      <Rise><Rows g={g} metric={metric} metricKey={metricKey} fmt={fmt} app={app} period={period} /></Rise>

      <Context g={g} metricKey={metricKey} />
      <TrackingNote g={g} />
    </motion.div>
  );
}

/** Each app against the previous period, its share and a small trend; a row opens that app alone. */
function Breakdown({ g, metric, metricKey, fmt, app }) {
  const nowW = metric.win(g.now);
  const wasW = g.previous ? metric.win(g.previous) : null;
  const shareBase = metric.additive ? nowW.total : null;
  return (
    <Panel title="By app" sub={metric.overlap ? 'People on more than one app count in each' : 'Each app against the previous period'} bodyClass="p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-[13px]">
          <thead>
            <tr className="border-b border-[var(--ff-divider)] text-left text-[11.5px] text-[var(--ff-text-2)]">
              <th className="px-4 py-2.5 font-medium">App</th>
              <th className="px-3 py-2.5 text-right font-medium">Now</th>
              <th className="px-3 py-2.5 text-right font-medium">Before</th>
              <th className="px-3 py-2.5 text-right font-medium">Change</th>
              {shareBase != null && <th className="px-3 py-2.5 text-right font-medium">Share</th>}
              <th className="px-4 py-2.5 font-medium">Trend</th>
            </tr>
          </thead>
          <tbody>
            {PLATFORMS.filter((p) => p.key !== 'unknown' || nowW.unknown || wasW?.unknown).map((p) => {
              const spark = g.cur.map((r) => metric.row(r)[p.key] || 0);
              const peak = Math.max(1, ...spark);
              return (
                <tr key={p.key} className={cx('border-b border-[var(--ff-divider)] last:border-0', app === p.key && 'bg-[var(--ff-primary-soft)]')}>
                  <td className="px-4 py-2.5">
                    <Link to={exploreTo(metricKey, { app: p.key })} className="inline-flex items-center gap-2 font-medium text-[var(--ff-text-1)] hover:text-[var(--ff-link)]"><Dot color={p.color()} />{p.label}</Link>
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[var(--ff-text-1)]">{fmt(nowW[p.key] || 0)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-[var(--ff-text-2)]">{wasW ? fmt(wasW[p.key] || 0) : '—'}</td>
                  <td className="px-3 py-2.5 text-right"><Change now={nowW[p.key]} was={wasW ? wasW[p.key] || 0 : undefined} invert={metric.invert} label="" /></td>
                  {shareBase != null && <td className="px-3 py-2.5 text-right tabular-nums text-[var(--ff-text-2)]">{shareBase ? `${Math.round(((nowW[p.key] || 0) / shareBase) * 100)}%` : '—'}</td>}
                  <td className="px-4 py-2.5">
                    <div className="flex h-7 w-32 items-end gap-px">
                      {spark.map((v, i) => <span key={i} className="flex-1 rounded-t-[1px]" style={{ height: `${Math.max(6, (v / peak) * 100)}%`, background: v ? p.color() : 'var(--ff-divider)' }} />)}
                    </div>
                  </td>
                </tr>
              );
            })}
            <tr className="bg-[var(--ff-panel-head)]">
              <td className="px-4 py-2.5 font-semibold text-[var(--ff-text-1)]">{metric.overlap ? 'All apps (each person once)' : 'All apps'}</td>
              <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[var(--ff-text-1)]">{fmt(nowW.total || 0)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums text-[var(--ff-text-2)]">{wasW ? fmt(wasW.total || 0) : '—'}</td>
              <td className="px-3 py-2.5 text-right"><Change now={nowW.total} was={wasW ? wasW.total || 0 : undefined} invert={metric.invert} label="" /></td>
              {shareBase != null && <td className="px-3 py-2.5 text-right text-[var(--ff-text-2)]">100%</td>}
              <td />
            </tr>
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function Products({ g }) {
  const rows = PRODUCT_KEYS();
  const total = sum(rows, (p) => g.now.products[p.key]);
  return (
    <Panel className="h-full" title="By product" sub="What the money was for">
      <ul className="space-y-3.5">
        {rows.map((p) => {
          const share = total ? (g.now.products[p.key] / total) * 100 : 0;
          return (
            <li key={p.key}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--ff-text-1)]"><Dot color={p.color()} />{p.label}</span>
                <span className="text-[13px] font-semibold tabular-nums text-[var(--ff-text-1)]">{g.fm(g.now.products[p.key])}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--ff-sunken)]"><span className="block h-full rounded-full" style={{ width: `${share}%`, background: p.color() }} /></div>
              <div className="mt-0.5 flex justify-between text-[11px] text-[var(--ff-text-3)]">
                <span>{Math.round(share)}% · before {g.previous ? g.fm(g.previous.products[p.key]) : '—'}</span>
                <Change now={g.now.products[p.key]} was={g.previous ? g.previous.products[p.key] : undefined} label="" className="text-[11px]" />
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** Every hour, day or week, beside the same one of the previous period. Sortable; downloads as CSV. */
function Rows({ g, metric, metricKey, fmt, app, period }) {
  const [sort, setSort] = useState({ col: 'date', dir: -1 });
  const showApps = !app;
  const rows = useMemo(() => g.cur.map((r, i) => {
    const v = metric.row(r);
    const p = g.prev[i] ? metric.row(g.prev[i]) : null;
    const now = v[app || 'total'] || 0;
    const was = p ? p[app || 'total'] || 0 : undefined;
    return { date: r.date, now, was, diff: was === undefined ? null : change(now, was), apps: v };
  }), [g, metric, app]);
  const sorted = [...rows].sort((a, b) => {
    const k = sort.col;
    const x = k === 'date' ? a.date : k in a ? a[k] ?? -Infinity : a.apps[k] ?? 0;
    const y = k === 'date' ? b.date : k in b ? b[k] ?? -Infinity : b.apps[k] ?? 0;
    return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
  });
  const sortButton = (col, text) => (
    <button type="button" onClick={() => setSort((s) => ({ col, dir: s.col === col ? -s.dir : -1 }))} className={cx('inline-flex items-center gap-1 hover:text-[var(--ff-text-1)]', sort.col === col && 'text-[var(--ff-text-1)]')}>
      {text}{sort.col === col && (sort.dir < 0 ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
    </button>
  );
  const head = (col, text, right = true) => <th className={cx('px-3 py-2.5 font-medium', right && 'text-right')}>{sortButton(col, text)}</th>;
  const csv = () => {
    const unit = g.unit[0].toUpperCase() + g.unit.slice(1);
    const cols = [unit, metric.title, 'Previous period', 'Change %', ...(showApps ? PLATFORMS.map((p) => p.label) : [])];
    const lines = [cols.join(',')].concat(rows.map((r) => [
      r.date, r.now, r.was ?? '', r.diff == null || !Number.isFinite(r.diff) ? '' : r.diff.toFixed(1),
      ...(showApps ? PLATFORMS.map((p) => r.apps[p.key] || 0) : []),
    ].join(',')));
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `funfin-${metricKey}${app ? `-${app}` : ''}-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Panel
      title={`Every ${g.unit}`}
      sub={`${num(rows.length)} rows, each beside the same ${g.unit} of the previous period`}
      bodyClass="p-0"
      action={<button type="button" onClick={csv} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ff-border)] px-3 text-[12px] font-semibold text-[var(--ff-link)] hover:bg-[var(--ff-hover)]"><Download className="h-3.5 w-3.5" />CSV</button>}
    >
      <div className="max-h-[520px] overflow-auto">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead className="sticky top-0 z-[1] bg-[var(--ff-surface)] [&_th]:bg-[var(--ff-surface)]">
            <tr className="border-b border-[var(--ff-divider)] text-left text-[11.5px] text-[var(--ff-text-2)]">
              {head('date', g.unit[0].toUpperCase() + g.unit.slice(1), false)}
              {head('now', metric.title)}
              {head('was', 'Before')}
              {head('diff', 'Change')}
              {showApps && PLATFORMS.map((p) => <th key={p.key} className="px-3 py-2.5 text-right font-medium">{sortButton(p.key, p.label)}</th>)}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.date} className="border-b border-[var(--ff-divider)] last:border-0 hover:bg-[var(--ff-hover)]">
                <td className="whitespace-nowrap px-3 py-2 font-medium text-[var(--ff-text-1)]">{g.label(r.date, true)}</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums text-[var(--ff-text-1)]">{fmt(r.now)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-[var(--ff-text-2)]">{r.was === undefined ? '—' : fmt(r.was)}</td>
                <td className="px-3 py-2 text-right"><Change now={r.now} was={r.was} invert={metric.invert} label="" className="text-[12px]" /></td>
                {showApps && PLATFORMS.map((p) => <td key={p.key} className="px-3 py-2 text-right tabular-nums text-[var(--ff-text-2)]">{fmt(r.apps[p.key] || 0)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** Ratios by app as lines (they do not stack). */
function Lines({ rows, metric, fmt, label }) {
  const [at, setAt] = useState(null);
  const W = 600;
  const H = 300;
  const series = PLATFORMS.slice(0, 3).map((p) => ({ ...p, vs: rows.map((r) => metric.row(r)[p.key] || 0) }));
  const max = Math.max(1, ...series.flatMap((s) => s.vs));
  const n = Math.max(2, rows.length);
  if (!series.some((s) => s.vs.some((v) => v > 0))) return <NoActivity />;
  const x = (i) => (i / (n - 1)) * W;
  const y = (v) => H - 6 - (v / max) * (H - 12);
  return (
    <div>
      <div className="mb-2 flex gap-3 text-[11.5px] text-[var(--ff-text-2)]">{series.map((s) => <span key={s.key} className="inline-flex items-center gap-1.5"><Dot color={s.color()} />{s.label}</span>)}</div>
      <div className="relative" onMouseLeave={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[300px] w-full">
          {series.map((s) => <path key={s.key} d={s.vs.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color()} strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
          {at != null && <line x1={x(at)} x2={x(at)} y1="0" y2={H} stroke="var(--ff-border-strong)" vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="absolute inset-0 flex">{rows.map((r, i) => <span key={r.date} className="flex-1" onMouseEnter={() => setAt(i)} />)}</div>
        {at != null && (
          <div className="ff-card pointer-events-none absolute top-1 z-10 min-w-[150px] rounded-lg px-2.5 py-2 text-[11.5px] shadow-md" style={{ left: `clamp(0px, calc(${(at / (n - 1)) * 100}% - 75px), calc(100% - 160px))` }}>
            <p className="mb-1 font-semibold text-[var(--ff-text-1)]">{label(rows[at].date, true)}</p>
            {series.map((s) => <p key={s.key} className="flex justify-between gap-3 tabular-nums text-[var(--ff-text-2)]"><span className="inline-flex items-center gap-1.5"><Dot color={s.color()} />{s.label}</span>{fmt(s.vs[at])}</p>)}
          </div>
        )}
      </div>
    </div>
  );
}

/** What sits behind the figure. */
function Context({ g, metricKey }) {
  const [users, setUsers] = useState(null);
  const [usersError, setUsersError] = useState(false);
  const [usersTick, setUsersTick] = useState(0);
  const wantsUsers = metricKey === 'signups';
  useEffect(() => {
    if (!wantsUsers) return undefined;
    let alive = true;
    setUsersError(false);
    api.get('/students', { params: { skip: 0, limit: 10, sortBy: 'createdAt', sortOrder: 'desc' } })
      .then((r) => { if (alive) setUsers(r?.students || []); })
      .catch(() => { if (alive) setUsersError(true); });
    return () => { alive = false; };
  }, [wantsUsers, usersTick]);

  if (['revenue', 'orders', 'aov', 'arppu', 'payers', 'refunds'].includes(metricKey)) {
    return (
      <Rise>
        <Panel title="Top courses this period" sub="By revenue" bodyClass="p-0" action={<Link to="/admin/payments" state={{ department: 'superadmin' }} className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">All payments</Link>}>
          {g.topCourses.length ? (
            <ol>
              {g.topCourses.map((c, i) => (
                <li key={c.id} className="flex items-center gap-3 border-b border-[var(--ff-divider)] px-4 py-2.5 last:border-0">
                  <span className="w-4 text-[12px] font-semibold tabular-nums text-[var(--ff-text-3)]">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--ff-text-1)]">{c.title}</span>
                  <span className="text-[12px] tabular-nums text-[var(--ff-text-3)]">{num(c.sales)} sales</span>
                  <span className="w-20 text-right text-[13px] font-semibold tabular-nums text-[var(--ff-text-1)]">{g.fm(c.revenue)}</span>
                </li>
              ))}
            </ol>
          ) : <StatePanel compact art="courses" title="No course sales this period" text="Try a longer period." />}
        </Panel>
      </Rise>
    );
  }
  if (metricKey === 'active') {
    const r = g.reach;
    return (
      <Rise>
        <Panel title="Reach" sub="Different people over the last day, 7 days and 30 days" action={<Link to="/admin/dashboard?tab=users" className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">Retention</Link>}>
          <div className="grid grid-cols-3 gap-4">
            {[['Daily', r.daily], ['Weekly', r.weekly], ['Monthly', r.monthly]].map(([label, v]) => (
              <div key={label}>
                <p className="text-[12px] text-[var(--ff-text-2)]">{label} active</p>
                <p className="text-[22px] font-bold tabular-nums text-[var(--ff-text-1)]">{num(v.now)}</p>
                <Change now={v.now} was={v.previous} label="" className="text-[11.5px]" />
              </div>
            ))}
          </div>
        </Panel>
      </Rise>
    );
  }
  if (wantsUsers) {
    return (
      <Rise>
        <Panel title="Newest users" sub="The latest accounts" bodyClass="p-0" action={<Link to="/admin/students" state={{ department: 'admin' }} className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">All students</Link>}>
          {users == null && usersError ? (
            <ErrorState compact what="the newest users" onRetry={() => setUsersTick((t) => t + 1)} />
          ) : users == null ? (
            <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="h-6 animate-pulse rounded bg-[var(--ff-sunken)]" />)}</div>
          ) : users.length ? (
            <ul>
              {users.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 border-b border-[var(--ff-divider)] px-4 py-2.5 text-[13px] last:border-0">
                  <span className="min-w-0 truncate font-medium text-[var(--ff-text-1)]">{u.fullName || 'Unnamed'}<span className="ml-2 text-[12px] font-normal text-[var(--ff-text-3)]">{u.country || ''}</span></span>
                  <span className="shrink-0 text-[12px] text-[var(--ff-text-2)]">{formatShortDateTime(u.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : <StatePanel compact art="people" title="No users yet" text="New accounts show here as people sign up." />}
        </Panel>
      </Rise>
    );
  }
  return null;
}
