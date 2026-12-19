import { useEffect, useState } from 'react';
import { CountUp, InView, useReveal } from '@/components/console/motion';

/**
 * Building blocks for the Analytics page: a report panel, KPI tiles that each carry their own kind
 * of mini-graph (so a row of them reads as different instruments, not six copies of one sparkline),
 * a live pill, a pill switch and a share list. Colours are FunFin's.
 */

// Chart colours from DESIGN.md §8, per theme: read when a chart draws (ConsoleLayout redraws the page
// on a theme switch), so the hex values can still take alpha suffixes and SVG attributes.
const CHART = {
  light: { sapphire: '#005494', teal: '#4B90D5', gold: '#B38400', violet: '#878D94', slate: '#C0C4CA', primary: '#005494', profit: '#079982', loss: '#F2575C', deep: '#005494' },
  dark: { sapphire: '#97C8FC', teal: '#4B90D5', gold: '#FEC400', violet: '#A2A8AE', slate: '#505862', primary: '#286FB1', profit: '#52B8A2', loss: '#FF8280', deep: '#286FB1' },
};
const themeNow = () => (typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light');
// sapphire = series 1, teal = series 3 (sapphire-500), violet = series 4 (ink), slate = "other";
// gold = series 2, never for real money (§7); profit and loss only for up/down (§5); primary for progress.
export const C = new Proxy({}, { get: (_, key) => CHART[themeNow()][key] });

export const cx = (...xs) => xs.filter(Boolean).join(' ');
export const num = (v) => (v == null || !Number.isFinite(Number(v)) ? '—' : Math.round(Number(v)).toLocaleString());

/** Money as "$1,240" or "₹12.4k". */
export const money = (v, usd) => {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  const n = Number(v);
  const sym = usd ? '$' : '₹';
  if (Math.abs(n) >= 100000) return `${sym}${(n / 1000).toFixed(0)}k`;
  if (Math.abs(n) >= 10000) return `${sym}${(n / 1000).toFixed(1)}k`;
  return `${sym}${n.toLocaleString(undefined, { maximumFractionDigits: n < 100 ? 2 : 0 })}`;
};

/** A page's top: icon and title, one line of description, and the page's controls on the right. */
export function PageHeader({ title, description, icon: Icon, children }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      {/* The text takes the room that is left and wraps there, so a longer description (as on a
          page's other tab) does not push the switches onto a line of their own; the switches sit
          level with the title, so they stay put however many lines the description takes. */}
      <div className="min-w-0 flex-[1_1_22rem]">
        <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]">
          {Icon && <Icon className="h-5 w-5 text-[var(--ff-link)]" strokeWidth={1.9} aria-hidden="true" />} {title}
        </h1>
        {description && <p className="mt-0.5 text-sm text-[var(--ff-text-2)]">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Empty({ children = 'Nothing to show yet.' }) {
  return <p className="py-10 text-center text-sm text-[var(--ff-text-3)]">{children}</p>;
}

/** A report tile: a title bar with a hairline under it, the visual below, drawn once in view. */
export function Panel({ title, sub, action, className, bodyClass, children, minHeight = 180 }) {
  return (
    <section className={cx('ff-card flex min-w-0 flex-col overflow-hidden rounded-2xl', className)}>
      <header className="ff-panel-head flex items-center justify-between gap-3 border-b border-[var(--ff-divider)] bg-[var(--ff-panel-head)] px-4 py-2.5">
        <div className="min-w-0">
          <h3 className="ff-panel-title truncate text-[13px] font-semibold tracking-tight text-[var(--ff-text-1)]">{title}</h3>
          {sub && <p className="mt-px truncate text-[11px] font-medium text-[var(--ff-text-2)]">{sub}</p>}
        </div>
        {action}
      </header>
      <div className={cx('min-w-0 flex-1 p-4', bodyClass)}>
        <InView minHeight={minHeight}>{children}</InView>
      </div>
    </section>
  );
}

/**
 * The change against the previous period: `by` is the difference (now − was), `pct` the same as a
 * percentage of `was` (null when `was` is 0, since a rise from nothing has no percentage). Null when
 * either side is missing, so a figure without a previous period shows no change at all.
 */
export function changeOf(now, was) {
  const n = Number(now), w = Number(was);
  if (now == null || was == null || !Number.isFinite(n) || !Number.isFinite(w)) return null;
  return { by: n - w, pct: w ? ((n - w) / Math.abs(w)) * 100 : null };
}

const pctText = (v) => {
  const a = Math.abs(v);
  return `${a < 10 && Math.round(a * 10) % 10 ? a.toFixed(1) : Math.round(a)}%`;
};

/**
 * A change against the previous period, "▲ +12 · +3.4%": green up, rose down (the other way round
 * with `invert`), ink when nothing moved. `format` writes the difference the way the figure is
 * written (money, a count); `pct` alone (no `by`) shows just the percentage. `vs` names the period
 * compared with, for the tooltip and screen readers ("the 30 days before").
 */
export function Change({ by, pct, format = num, invert = false, vs, className }) {
  const hasBy = by != null && Number.isFinite(by);
  const hasPct = pct != null && Number.isFinite(pct);
  if (!hasBy && !hasPct) return null;
  const sign = hasBy ? Math.sign(Math.round(by * 100)) : Math.sign(Math.round(pct * 10));
  const tail = vs ? ` against ${vs}` : '';
  if (sign === 0) {
    return <span title={`No change${tail}`} className={cx('inline-flex shrink-0 items-center whitespace-nowrap text-[12px] font-semibold tabular-nums text-[var(--ff-text-2)]', className)}>No change</span>;
  }
  const up = sign > 0;
  const good = invert ? !up : up;
  const minus = '\u2212';
  const abs = hasBy ? `${up ? '+' : minus}${format(Math.abs(by))}` : null;
  const pc = hasPct ? `${up ? '+' : minus}${pctText(pct)}` : hasBy ? 'new' : null;
  const words = `${up ? 'Up' : 'Down'} ${[hasBy && format(Math.abs(by)), hasPct && pctText(pct)].filter(Boolean).join(', ')}${tail}`;
  return (
    <span title={words} aria-label={words} className={cx('inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-semibold tabular-nums', good ? 'text-[var(--ff-profit)]' : 'text-[var(--ff-loss)]', className)}>
      <span aria-hidden="true" className="text-[0.8em]">{up ? '▲' : '▼'}</span>
      <span aria-hidden="true">{abs ?? pc}</span>
      {abs && pc && <span aria-hidden="true" className="opacity-75">· {pc}</span>}
    </span>
  );
}

/** A percentage change on its own (`value` in %); see Change for the difference as well. */
export function Delta({ value, invert = false }) {
  return <Change pct={value} invert={invert} />;
}

/** "Live · updated 12s ago": a pulsing dot and a counter that ticks every second. */
export function LivePill({ updatedAt }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = updatedAt ? Math.max(0, Math.round((now - updatedAt) / 1000)) : null;
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ff-text-2)]">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--ff-profit-chart)] opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--ff-profit-chart)]" />
      </span>
      Live{s != null && <span className="tabular-nums"> · updated {s < 60 ? `${s}s` : `${Math.floor(s / 60)}m`} ago</span>}
    </span>
  );
}

/** A segmented pill switch. options: [{ key, label }]. */
export function PillToggle({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cx(
            'rounded-md px-3 py-1 text-[12px] font-medium transition-colors',
            value === o.key ? 'bg-[var(--ff-primary)] text-white shadow-sm' : 'text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ── KPI tiles ────────────────────────────────────────────────────────────────────────────────

const smooth = (pts, top, bottom) => pts.map((p, i) => {
  if (i === 0) return `M${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  const clamp = (v) => Math.min(bottom, Math.max(top, v));
  const p0 = pts[i - 2] || pts[i - 1];
  const p1 = pts[i - 1];
  const p3 = pts[i + 1] || p;
  const c1 = [p1[0] + (p[0] - p0[0]) / 6, clamp(p1[1] + (p[1] - p0[1]) / 6)];
  const c2 = [p[0] - (p3[0] - p1[0]) / 6, clamp(p[1] - (p3[1] - p1[1]) / 6)];
  return `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p[0].toFixed(1)},${p[1].toFixed(1)}`;
}).join(' ');
export { smooth };

export function KpiArt({ kind, series, color, h, pct, live, id, ringText = true }) {
  if (kind === 'none') return null;
  const xs = (series || []).slice(-14).map((v) => Number(v) || 0);
  const max = Math.max(1, ...xs);
  if (kind === 'ring') {
    const r = 26;
    const c = 2 * Math.PI * r;
    const v = Math.min(100, Math.max(0, Number(pct) || 0));
    return (
      <svg viewBox="0 0 64 64" style={{ height: h, width: h }} className="shrink-0" aria-hidden="true">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" style={{ stroke: 'var(--ff-sunken)' }} />
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" strokeLinecap="round" stroke={color} strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 32 32)" className="art-ring" style={{ '--c': c }} />
        {ringText && <text x="32" y="36" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="currentColor">{Math.round(v)}%</text>}
      </svg>
    );
  }
  if (kind === 'eq') {
    const amp = Math.min(1, 0.3 + (live || 0) * 0.15);
    return (
      <div className="flex items-end gap-[3px]" style={{ height: h }} aria-hidden="true">
        {Array.from({ length: 24 }, (_, k) => (
          <i key={k} className="an-eq flex-1 rounded-[2px]" style={{ background: color, height: `${(0.25 + 0.75 * Math.abs(Math.sin(k * 1.7))) * amp * 100}%`, animationDuration: `${0.9 + (k % 7) * 0.23}s`, animationDelay: `${(k % 5) * -0.2}s`, opacity: 0.35 + 0.65 * (k / 24) }} />
        ))}
      </div>
    );
  }
  if (kind === 'ecg') {
    const pts = [];
    for (let k = 0; k <= 60; k++) {
      const ph = k % 12;
      const y = ph === 3 ? 20 : ph === 4 ? 34 : ph === 5 ? 6 : ph === 6 ? 36 : ph === 8 ? 22 : 26;
      pts.push(`${(k / 60) * 200},${y}`);
    }
    return (
      <svg viewBox="0 0 200 42" preserveAspectRatio="none" className="w-full" style={{ height: h }} aria-hidden="true">
        <polyline points={pts.join(' ')} fill="none" stroke={color} strokeOpacity="0.3" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" pathLength="100" className="art-ecg" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }
  if (kind === 'bars') {
    const rows = xs.length ? xs : [0, 0, 0, 0, 0, 0, 0];
    return (
      <div className="flex items-end gap-1" style={{ height: h }} aria-hidden="true">
        {rows.map((v, i) => (
          <i key={i} className="an-bar flex-1 rounded-t-[3px]" style={{ height: `${Math.max(6, (v / max) * 100)}%`, background: color, opacity: i === rows.length - 1 ? 1 : 0.4, animationDelay: `${i * 45}ms, ${1200 + i * 90}ms` }} />
        ))}
      </div>
    );
  }
  // area / step
  const W = 200;
  const H = 56;
  const rows = xs.length > 1 ? xs : [0, 0];
  const pts = rows.map((v, i) => [(i / (rows.length - 1)) * W, H - 4 - (v / max) * (H - 14)]);
  const line = kind === 'step'
    ? pts.map((p, i) => (i ? `H${p[0].toFixed(1)} V${p[1].toFixed(1)}` : `M${p[0].toFixed(1)},${p[1].toFixed(1)}`)).join(' ')
    : smooth(pts, 4, H - 4);
  const last = pts[pts.length - 1];
  return (
    <div className="ff-sheen relative w-full" style={{ height: h }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`kpi-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#kpi-${id})`} className="art-fade" />
        <path d={line} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" pathLength="100" className="art-draw" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${(last[0] / W) * 100}%`, top: `${(last[1] / H) * 100}%`, background: color }}>
        <span className="an-dot absolute inset-0 rounded-full" style={{ background: color }} />
      </span>
    </div>
  );
}

/**
 * A KPI tile. `kind` picks its graph: area, step, bars, ring, ecg or eq. `layout="split"` puts the
 * figure and the graph side by side for wide tiles.
 */
export function Kpi({ id, icon: Icon, label, value, format = num, sub, delta, deltaBy, deltaVs, invertDelta, kind = 'area', series, color = C.sapphire, pct, live, layout = 'stack', artH = 52, tone, className, ringText }) {
  const head = (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">
        {Icon && <Icon className="h-4 w-4 text-[var(--ff-link)]" strokeWidth={1.8} />}
        {label}
      </span>
      <Change pct={delta} by={deltaBy} format={format} vs={deltaVs} invert={invertDelta} />
    </div>
  );
  const figure = (
    <div className="min-w-0">
      <p className={cx('font-bold leading-none tracking-tight tabular-nums text-[var(--ff-text-1)]', layout === 'split' ? 'text-[44px]' : 'text-[36px]', tone)}>
        <CountUp value={value} format={format} />
      </p>
      {sub && <p className="mt-2 truncate text-xs text-[var(--ff-text-2)]">{sub}</p>}
    </div>
  );
  // ringText={false} drops the percentage inside a ring when the figure beside it already says it.
  const art = <KpiArt kind={kind} series={series} color={color} h={artH} pct={pct} live={live} id={id} ringText={ringText} />;
  // The figure sits right under the label on every tile, so a row of tiles stretched to the tallest
  // one keeps its figures on one line; only the graph drops to the bottom edge.
  return (
    <div className={cx('ff-card relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl p-4', className)}>
      <div className="relative">{head}</div>
      {layout === 'split' ? (
        <div className="relative flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-5">
          {figure}
          <div className={cx('min-w-0', kind === 'ring' ? 'shrink-0' : 'sm:flex-1')}>{art}</div>
        </div>
      ) : (
        <div className="relative flex flex-1 flex-col gap-3">
          {figure}
          {kind !== 'none' && <div className="mt-auto">{art}</div>}
        </div>
      )}
    </div>
  );
}

/** A small figure card: label, value, one line of context. */
export function Stat({ label, value, format = num, sub, color }) {
  return (
    <div className="ff-card rounded-2xl px-4 py-3">
      <p className="text-xs font-semibold text-[var(--ff-text-2)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold leading-tight tracking-tight tabular-nums text-[var(--ff-text-1)]" style={color ? { color } : undefined}>
        <CountUp value={value} format={format} />
      </p>
      {sub && <p className="truncate text-xs text-[var(--ff-text-2)]">{sub}</p>}
    </div>
  );
}

/** A rectangular tile with a headline figure and a small graph underneath. */
export function MetricTile({ title, value, format, sub, children, className }) {
  return (
    <div className={cx('ff-card flex min-h-[188px] flex-col rounded-2xl p-4', className)}>
      <p className="text-xs font-medium text-[var(--ff-text-2)]">{title}</p>
      <p className="mt-1 text-2xl font-semibold leading-none tracking-tight tabular-nums text-[var(--ff-text-1)]"><CountUp value={value} format={format} /></p>
      {sub && <p className="mt-1 text-xs text-[var(--ff-text-2)]">{sub}</p>}
      <div className="mt-3 flex min-h-0 flex-1 items-end">{children}</div>
    </div>
  );
}

/** Rows of figures, each with the share it is of the whole and a bar that grows in. */
export function ShareList({ rows, total, fmt = num, color = C.sapphire }) {
  const reveal = useReveal(1100, 150);
  if (!rows?.length) return <Empty />;
  const sum = total ?? rows.reduce((n, r) => n + r.value, 0);
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 truncate text-[var(--ff-text-1)]">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: r.color || color }} />
              {r.name}
            </span>
            <span className="shrink-0 tabular-nums text-[var(--ff-text-2)]">
              <span className="font-bold text-[var(--ff-text-1)]">{fmt(r.value)}</span>
              {sum ? ` · ${((r.value / sum) * 100).toFixed(0)}%` : ''}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--ff-sunken)]">
            <div className="ff-sheen relative h-full rounded-full" style={{ width: `${sum ? (r.value / sum) * 100 * reveal : 0}%`, background: r.color || color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
