import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, HelpCircle, Trophy } from 'lucide-react';
import { CountUp } from '@/components/console/motion';
import { C, cx, num } from '../analytics/kit';
import { change, fmtDay, sum } from './useGrowth';
import { exploreTo } from './metrics';
import { ErrorState, StaleNote, StatePanel } from '@/components/console/StatePanel';

export { fmtDay };

/**
 * Pieces shared by the growth pages (Overview → Dashboard and Users, Analytics → Revenue): platform
 * colours, change chips, a comparison chart card, stacked day bars, movers, platform cards and the
 * retention grid. Platforms are categories, so they take brand series colours only; green and red
 * are kept for up and down.
 */

export const PLATFORMS = [
  { key: 'android', label: 'Android', color: () => C.teal },
  { key: 'ios', label: 'iOS', color: () => C.violet },
  { key: 'web', label: 'Web', color: () => C.sapphire },
  { key: 'unknown', label: 'Other', color: () => C.slate },
];
export const TRACKED = PLATFORMS.slice(0, 3);
export const platformOf = (key) => PLATFORMS.find((p) => p.key === key) || PLATFORMS[3];

/**
 * "▲ 24%", "▼ 8%", "New", or "No change". Red when it fell (or rose, with `invert`). With `format`
 * the difference comes first, written like the figure: "▲ +$1,320 · 116%", "▲ +12 · New".
 */
export function Change({ now, was, invert = false, className, label = 'vs. previous period', format }) {
  // No previous period (All): nothing to compare.
  if (was === undefined) return null;
  const c = change(now, was);
  if (c == null) return <span className={cx('text-[12px] text-[var(--ff-text-3)]', className)}>No change</span>;
  const flat = Number.isFinite(c) && Math.abs(c) < 0.5;
  const up = c > 0;
  const good = invert ? !up : up;
  const tone = flat ? 'text-[var(--ff-text-2)]' : good ? 'text-[var(--ff-profit)]' : 'text-[var(--ff-loss)]';
  // The difference itself, only when the caller says how to write it.
  const by = format && Number.isFinite(Number(now) - Number(was)) ? Number(now) - Number(was) : null;
  return (
    <span className={cx('inline-flex flex-wrap items-baseline gap-x-1 text-[12.5px] font-semibold tabular-nums', tone, className)}>
      {!Number.isFinite(c) ? `${by ? `▲ +${format(Math.abs(by))} · ` : ''}New` : flat ? 'No change' : `${up ? '▲' : '▼'} ${by ? `${up ? '+' : '\u2212'}${format(Math.abs(by))} · ` : ''}${Math.abs(c) >= 100 ? Math.round(Math.abs(c)).toLocaleString() : Math.abs(c).toFixed(1)}%`}
      {label && <span className="font-medium text-[var(--ff-text-3)]">{label}</span>}
    </span>
  );
}

export function Dot({ color, className }) {
  return <span className={cx('inline-block h-2 w-2 shrink-0 rounded-full', className)} style={{ background: color }} />;
}

export function PlatformDot({ k, className }) {
  return <span className={cx('inline-block h-2 w-2 shrink-0 rounded-full', className)} style={{ background: platformOf(k).color() }} />;
}

/** A section title the Play Console way: heading, a short note, and a link on the right. */
export function SectionHead({ title, note, link }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2 pt-4">
      <div className="min-w-0">
        <h2 className="text-[18px] font-semibold tracking-tight text-[var(--ff-text-1)]">{title}</h2>
        {note && <p className="text-[12.5px] text-[var(--ff-text-3)]">{note}</p>}
      </div>
      {link && <Link to={link.to} state={link.state} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--ff-link)] hover:underline">{link.label}<ArrowRight className="h-3.5 w-3.5" /></Link>}
    </div>
  );
}

/** A thin bar split by platform. rows: [{ key, value }]. */
export function SplitBar({ rows, className }) {
  const total = sum(rows, (r) => r.value);
  if (!total) return <div className={cx('h-1.5 rounded-full bg-[var(--ff-sunken)]', className)} />;
  return (
    <div className={cx('flex h-1.5 gap-px overflow-hidden rounded-full', className)}>
      {rows.filter((r) => r.value > 0).map((r) => (
        <span key={r.key} title={`${platformOf(r.key).label}: ${Math.round((r.value / total) * 100)}%`} style={{ width: `${(r.value / total) * 100}%`, background: platformOf(r.key).color() }} />
      ))}
    </div>
  );
}

const W = 300;
const H = 120;
const PAD = 6;

/**
 * A KPI with its chart, the Play Console way: title and help, the figure and its change against
 * the previous period, this period's daily line over a dashed line of the period before, a platform
 * split, and "Explore". Hover reads out a day of both periods.
 *
 * cur / prev: [{ date, v }] of the same length (prev may be shorter at the start of history).
 */
export function CompareCard({ title, help, value, was, format = num, cur, prev = [], split, explore, invert, valueNote, label = fmtDay, vs, names = ['This period', 'Previous period'], chartHeight = 110 }) {
  const uid = useId().replace(/:/g, '');
  const [at, setAt] = useState(null);
  const a = cur.map((p) => Number(p.v) || 0);
  const b = prev.map((p) => Number(p.v) || 0);
  // Both periods start at the left; today's hours stop where the day has got to.
  const n = Math.max(2, a.length, b.length);
  const max = Math.max(1, ...a, ...b);
  const x = (i) => PAD + (i / (n - 1)) * (W - PAD * 2);
  const y = (v) => H - PAD - (v / max) * (H - PAD * 2);
  const path = (vs) => vs.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const axis = a.length >= b.length ? cur : prev;
  const hov = at != null ? (cur[at] || prev[at]) : null;

  return (
    <section className="ff-card flex w-full min-w-0 flex-col rounded-2xl p-4">
      <header className="flex items-center gap-1.5">
        <h3 className="text-[13.5px] font-semibold text-[var(--ff-text-1)]">{title}</h3>
        {help && <span title={help}><HelpCircle className="h-3.5 w-3.5 text-[var(--ff-text-3)]" aria-label={help} /></span>}
      </header>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="text-[28px] font-bold leading-9 tracking-tight tabular-nums text-[var(--ff-text-1)]"><CountUp value={value} format={format} /></span>
        <Change now={value} was={was} invert={invert} label={vs} format={format || num} />
      </div>
      {valueNote && <p className="text-[11.5px] text-[var(--ff-text-3)]">{valueNote}</p>}
      {split && <SplitBar rows={split} className="mt-2" />}

      <div className="relative mt-3" onMouseLeave={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full" style={{ height: chartHeight }} role="img" aria-label={`${title} over the period`}>
          <defs>
            <linearGradient id={`cc-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-primary)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--ff-primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((gl) => <line key={gl} x1="0" x2={W} y1={H * gl} y2={H * gl} stroke="var(--ff-divider)" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />)}
          {b.length > 1 && <path d={path(b)} fill="none" stroke="var(--ff-text-3)" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          {a.length > 1 && (
            <>
              <path d={`${path(a)} L${x(a.length - 1)},${H} L${PAD},${H} Z`} fill={`url(#cc-${uid})`} />
              <path d={path(a)} fill="none" stroke="var(--ff-primary)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </>
          )}
          {a.length === 1 && <circle cx={x(0)} cy={y(a[0])} r="3" fill="var(--ff-primary)" />}
          {hov && <line x1={x(at)} x2={x(at)} y1="0" y2={H} stroke="var(--ff-border-strong)" vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="absolute inset-0 flex">
          {Array.from({ length: n }, (_, i) => <span key={i} className="h-full flex-1" onMouseEnter={() => setAt(i)} />)}
        </div>
        {hov && (
          <div className="ff-card pointer-events-none absolute top-1 z-10 rounded-lg px-2.5 py-1.5 text-[11.5px] shadow-md" style={{ left: `clamp(0px, calc(${(at / (n - 1)) * 100}% - 70px), calc(100% - 150px))` }}>
            <p className="font-semibold text-[var(--ff-text-1)]">{label(hov.date, true)}</p>
            {at < a.length && <p className="tabular-nums text-[var(--ff-text-1)]"><span className="text-[var(--ff-link)]">●</span> {format(a[at])}</p>}
            {at < b.length && <p className="tabular-nums text-[var(--ff-text-3)]">Before: {format(b[at])}</p>}
          </div>
        )}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-[var(--ff-text-3)]">
        <span>{label(axis[0]?.date)}</span><span>{label(axis[axis.length - 1]?.date)}</span>
      </div>

      <footer className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ff-divider)] pt-2.5">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--ff-text-2)]">
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3.5 rounded bg-[var(--ff-primary)]" />{names[0]}</span>
          {b.length > 1 && <span className="inline-flex items-center gap-1.5"><span className="h-0 w-3.5 border-t-[1.5px] border-dashed border-[var(--ff-text-3)]" />{names[1]}</span>}
        </span>
        {explore && (
          <Link to={explore.to} state={explore.state} className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--ff-link)] hover:underline">
            Explore <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </footer>
    </section>
  );
}

/**
 * Daily bars stacked by platform, with a hover read-out of the day. rows: series rows;
 * pick(row) returns { android, ios, web, unknown }.
 */
export function PlatformBars({ rows, pick, format = num, height = 220, label = fmtDay, keys = PLATFORMS, total }) {
  const [at, setAt] = useState(null);
  const vals = rows.map((r) => pick(r) || {});
  // `total` gives the real total when parts overlap (a person active on two apps).
  const parts = vals.map((v) => sum(keys, (p) => v[p.key]));
  const totals = total ? rows.map((r) => Number(total(r)) || 0) : parts;
  const max = Math.max(1, ...parts);
  const shown = keys.filter((p) => vals.some((v) => (v[p.key] || 0) > 0));
  const hov = at != null ? rows[at] : null;
  const ticks = rows.length > 1 ? [0, Math.floor((rows.length - 1) / 2), rows.length - 1] : [0];
  if (!parts.some((v) => v > 0)) return <NoActivity />;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--ff-text-2)]">
        {(shown.length ? shown : keys.slice(0, 3)).map((p) => <span key={p.key} className="inline-flex items-center gap-1.5"><Dot color={p.color()} />{p.label}</span>)}
        <span className="ml-auto text-[var(--ff-text-3)]">Peak {format(Math.max(0, ...totals))}</span>
      </div>
      <div className="relative" style={{ height }} onMouseLeave={() => setAt(null)}>
        <div className="absolute inset-0 flex items-end gap-[2px]">
          {rows.map((r, i) => (
            <div key={r.date} className={cx('flex h-full min-w-0 flex-1 flex-col justify-end rounded-t-[3px]', at === i && 'bg-[var(--ff-hover)]')} onMouseEnter={() => setAt(i)}>
              <div className="flex flex-col-reverse overflow-hidden rounded-t-[3px]" style={{ height: `${(parts[i] / max) * 100}%` }}>
                {keys.map((p) => (vals[i][p.key] > 0 ? <span key={p.key} style={{ height: `${(vals[i][p.key] / parts[i]) * 100}%`, background: p.color() }} /> : null))}
              </div>
              {parts[i] === 0 && <span className="h-px bg-[var(--ff-divider)]" />}
            </div>
          ))}
        </div>
        {hov && (
          <div className="ff-card pointer-events-none absolute top-0 z-10 min-w-[150px] rounded-lg px-2.5 py-2 text-[11.5px] shadow-md" style={{ left: `clamp(0px, calc(${(at / Math.max(1, rows.length - 1)) * 100}% - 75px), calc(100% - 160px))` }}>
            <p className="mb-1 font-semibold text-[var(--ff-text-1)]">{label(hov.date, true)}</p>
            {keys.filter((p) => vals[at][p.key] > 0).map((p) => (
              <p key={p.key} className="flex items-center justify-between gap-3 tabular-nums text-[var(--ff-text-2)]"><span className="inline-flex items-center gap-1.5"><Dot color={p.color()} />{p.label}</span>{format(vals[at][p.key])}</p>
            ))}
            <p className="mt-1 flex justify-between gap-3 border-t border-[var(--ff-divider)] pt-1 font-semibold tabular-nums text-[var(--ff-text-1)]"><span>Total</span>{format(totals[at])}</p>
          </div>
        )}
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] text-[var(--ff-text-3)]">
        {ticks.map((i, n) => (
          <span key={i} className={cx('absolute', n === 0 ? 'left-0' : n === ticks.length - 1 ? 'right-0' : '-translate-x-1/2')} style={n > 0 && n < ticks.length - 1 ? { left: `${(i / (rows.length - 1)) * 100}%` } : undefined}>{label(rows[i]?.date)}</span>
        ))}
      </div>
    </div>
  );
}

/**
 * What moved most against the previous period, falls first. items: [{ label, now, was, format,
 * invert }]; anything that is zero in both periods is left out.
 */
export function Movers({ items, limit = 6 }) {
  const rows = items
    .map((it) => ({ ...it, c: change(it.now, it.was) }))
    .filter((it) => it.c != null && !(Number.isFinite(it.c) && Math.abs(it.c) < 0.5))
    .map((it) => ({ ...it, bad: it.invert ? it.c > 0 : it.c < 0 }))
    .sort((p, q) => (p.bad !== q.bad ? (p.bad ? -1 : 1) : Math.abs(Number.isFinite(q.c) ? q.c : 1e9) - Math.abs(Number.isFinite(p.c) ? p.c : 1e9)))
    .slice(0, limit);
  if (!rows.length) return <p className="px-1 py-3 text-[12.5px] text-[var(--ff-text-3)]">Nothing moved against the previous period.</p>;
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((r) => (
        <li key={r.label}>
        <Link to={r.to || '#'} className={cx('flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors hover:brightness-[0.97]', r.bad ? 'border-[color-mix(in_srgb,var(--ff-loss)_35%,transparent)] bg-[color-mix(in_srgb,var(--ff-loss)_7%,transparent)]' : 'border-[color-mix(in_srgb,var(--ff-profit)_35%,transparent)] bg-[color-mix(in_srgb,var(--ff-profit)_7%,transparent)]')}>
          <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold', r.bad ? 'bg-[color-mix(in_srgb,var(--ff-loss)_15%,transparent)] text-[var(--ff-loss)]' : 'bg-[color-mix(in_srgb,var(--ff-profit)_15%,transparent)] text-[var(--ff-profit)]')}>
            {r.c > 0 ? '▲' : '▼'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[var(--ff-text-1)]">{r.label}</p>
            <p className="truncate text-[11.5px] tabular-nums text-[var(--ff-text-2)]">{(r.format || num)(r.was)} → {(r.format || num)(r.now)}</p>
          </div>
          <span className={cx('shrink-0 text-[14px] font-bold tabular-nums', r.bad ? 'text-[var(--ff-loss)]' : 'text-[var(--ff-profit)]')}>
            {Number.isFinite(r.c) ? `${r.c > 0 ? '+' : '−'}${Math.abs(r.c) >= 100 ? Math.round(Math.abs(r.c)).toLocaleString() : Math.abs(r.c).toFixed(1)}%` : 'New'}
          </span>
        </Link>
        </li>
      ))}
    </ul>
  );
}

/** One card per app platform: revenue, new users and active users against the previous period. */
export function PlatformCards({ g }) {
  const revTotal = g.now.revenue.total || 0;
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {TRACKED.map((p) => {
        const share = revTotal ? (g.now.revenue[p.key] / revTotal) * 100 : 0;
        const spark = g.cur.map((r) => r.revenue[p.key] || 0);
        // Hour bars only up to now.
        const shown = g.bucket === 'hour' ? spark.slice(0, new Date().getUTCHours() + 1) : spark;
        const peak = Math.max(1, ...spark);
        return (
          <section key={p.key} className="ff-card flex min-w-0 flex-col gap-3 rounded-2xl p-4">
            <header className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--ff-text-1)]"><PlatformDot k={p.key} className="h-2.5 w-2.5" />{p.label}</span>
              <span className="text-[11.5px] tabular-nums text-[var(--ff-text-3)]">{Math.round(share)}% of revenue</span>
            </header>
            <div>
              <p className="text-[11.5px] font-medium text-[var(--ff-text-2)]">Revenue</p>
              <Link to={exploreTo('revenue', { app: p.key })} className="block text-[24px] font-bold leading-8 tracking-tight tabular-nums text-[var(--ff-text-1)] hover:text-[var(--ff-link)]"><CountUp value={g.now.revenue[p.key]} format={g.fm} /></Link>
              <Change now={g.now.revenue[p.key]} was={g.previous?.revenue[p.key]} label="" format={g.fm} />
            </div>
            <div className="flex h-9 items-end gap-[2px]" aria-hidden>
              {shown.map((v, i) => <span key={i} className="flex-1 rounded-t-[2px]" style={{ height: `${Math.max(4, (v / peak) * 100)}%`, background: v ? p.color() : 'var(--ff-divider)' }} />)}
            </div>
            <dl className="grid grid-cols-2 gap-2 border-t border-[var(--ff-divider)] pt-3">
              {[
                ['New users', g.now.signups[p.key], g.previous?.signups[p.key], 'signups'],
                ['Active users', g.now.active[p.key], g.previous?.active[p.key], 'active'],
              ].map(([label, now, was, metric]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-[11.5px] text-[var(--ff-text-2)]">{label}</dt>
                  <dd><Link to={exploreTo(metric, { app: p.key })} className="text-[17px] font-semibold tabular-nums text-[var(--ff-text-1)] hover:text-[var(--ff-link)]">{num(now)}</Link></dd>
                  <Change now={now} was={was} label="" className="text-[11.5px]" format={num} />
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}

/** Weekly sign-up cohorts and the share of each that came back in the weeks after. */
export function RetentionGrid({ rows }) {
  const weeks = rows[0]?.rates.length || 0;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-[3px] text-[12px]">
        <thead>
          <tr className="text-[var(--ff-text-2)]">
            <th className="px-2 py-1 text-left font-medium">Joined week of</th>
            <th className="px-2 py-1 text-right font-medium">Users</th>
            {Array.from({ length: weeks }, (_, i) => <th key={i} className="px-1 py-1 text-center font-medium">{i === 0 ? 'Week 0' : `+${i}`}</th>)}
          </tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((r) => (
            <tr key={r.week}>
              <td className="whitespace-nowrap px-2 py-1.5 font-medium text-[var(--ff-text-1)]">{fmtDay(r.week)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums text-[var(--ff-text-2)]">{num(r.size)}</td>
              {r.rates.map((v, i) => (
                <td
                  key={i}
                  className="rounded-md px-1 py-1.5 text-center tabular-nums"
                  style={v == null || !r.size ? undefined : {
                    background: `color-mix(in srgb, var(--ff-primary) ${Math.round(8 + v * 0.8)}%, transparent)`,
                    color: v >= 55 ? 'var(--ff-on-primary, #fff)' : 'var(--ff-text-1)',
                  }}
                >
                  {v == null || !r.size ? <span className="text-[var(--ff-text-3)]">·</span> : `${Math.round(v)}%`}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Best and slowest hour, day or week of the period for one figure. */
export function BestWorst({ rows, pick, format = num, unit = 'day', label = fmtDay }) {
  if (!rows.length) return null;
  const vals = rows.map((r) => ({ date: r.date, v: Number(pick(r)) || 0 }));
  const best = vals.reduce((a, b) => (b.v > a.v ? b : a));
  const worst = vals.reduce((a, b) => (b.v < a.v ? b : a));
  const avg = sum(vals, (r) => r.v) / vals.length;
  return (
    <dl className="grid grid-cols-3 divide-x divide-[var(--ff-divider)]">
      {[[`Best ${unit}`, best.v, label(best.date, true)], [`Average ${unit}`, avg, `per ${unit}`], [`Slowest ${unit}`, worst.v, label(worst.date, true)]].map(([name, v, note]) => (
        <div key={name} className="min-w-0 px-3 first:pl-0">
          <dt className="text-[11.5px] text-[var(--ff-text-2)]">{name}</dt>
          <dd className="truncate text-[17px] font-semibold tabular-nums text-[var(--ff-text-1)]" title={format(v)}>{format(v)}</dd>
          <p className="truncate text-[11px] text-[var(--ff-text-3)]">{note}</p>
        </div>
      ))}
    </dl>
  );
}

/** "Best day ever" with a badge when the record falls inside the period. */
export function Record({ label, value, date, inPeriod, note }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]"><Trophy className="h-4 w-4" /></span>
      <div className="min-w-0">
        <p className="truncate text-[11.5px] text-[var(--ff-text-2)]">{label}</p>
        <p className="truncate text-[16px] font-semibold tabular-nums text-[var(--ff-text-1)]">
          {value}
          {inPeriod && <span className="ml-2 rounded-full bg-[color-mix(in_srgb,var(--ff-profit)_14%,transparent)] px-2 py-0.5 align-middle text-[11px] font-semibold text-[var(--ff-profit)]">Set this period</span>}
        </p>
        <p className="truncate text-[11px] text-[var(--ff-text-3)]">{note || (date ? fmtDay(date, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No days yet')}</p>
      </div>
    </div>
  );
}

/** Loading (the shape of the KPI cards) and Couldn't load with Try again, while there is no data. */
export function GrowthState({ loading, error, reload, retrying, tries }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="ff-card flex h-[300px] flex-col gap-3 rounded-2xl p-4">
            <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--ff-sunken)]" />
            <div className="h-8 w-32 animate-pulse rounded bg-[var(--ff-sunken)]" />
            <div className="h-1.5 w-full animate-pulse rounded bg-[var(--ff-sunken)]" />
            <div className="flex-1 animate-pulse rounded bg-[var(--ff-sunken)]" />
          </div>
        ))}
      </div>
    );
  }
  if (error) return <ErrorState card what="the figures" onRetry={reload} retrying={retrying} tries={tries} />;
  return null;
}

/** Shown near the top when a refresh failed and the figures on screen are the last ones. */
export function GrowthStale({ stale, reload }) {
  return stale ? <StaleNote onRetry={reload} what="the last figures" /> : null;
}

/** All-zero chart in the period: say so instead of drawing a flat line that reads as data. */
export function NoActivity() {
  return <StatePanel compact art="data" title="No activity in this period" text="Try a longer period." />;
}

export function TrackingNote({ g }) {
  const since = g?.tracking?.platformSince;
  return (
    <p className="text-[11.5px] text-[var(--ff-text-3)]">
      {since
        ? `Platform split for users starts ${fmtDay(since, { day: 'numeric', month: 'short', year: 'numeric' })}; earlier accounts show as “Other”. The app behind revenue comes from the payment channel and covers all time; “Other” is a payment with no channel recorded.`
        : 'Platform split for users starts when the updated app is live; until then users show as “Other”. The app behind revenue comes from the payment channel and covers all time; “Other” is a payment with no channel recorded.'}
      {' '}Days are UTC. Store test purchases are left out.
      <Rates g={g} />
    </p>
  );
}

/** Which exchange rates converted the money, with the credit the rate source asks for. */
function Rates({ g }) {
  const r = g?.rates;
  if (!r) return null;
  const line = `1 USD = ₹${Number(r.USD_TO_INR).toFixed(2)} = AED ${Number(r.USD_TO_AED).toFixed(4)}`;
  if (r.source !== 'ExchangeRate-API') {
    return <span className="block">Amounts not recorded in the chosen currency use {line} (the app's set rates; live rates were unavailable).</span>;
  }
  return (
    <span className="block">
      Amounts not recorded in the chosen currency use today's rates, {line}
      {r.asOf ? ` (${new Date(r.asOf).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})` : ''}.{' '}
      <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="underline hover:text-[var(--ff-link)]">Rates By Exchange Rate API</a>
    </span>
  );
}
