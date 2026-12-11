import { useId, useMemo, useState } from 'react';
import { useReveal } from '@/components/console/motion';
import { C, Empty, cx, num, smooth } from './kit';

/**
 * The Analytics page's charts, drawn as plain SVG so they look like FunFin and animate cheaply:
 * lines draw themselves, bars grow then breathe, rings and the gauge sweep in and carry a running
 * light. Each takes plain arrays; an empty one says so instead of drawing a flat lie.
 */

const fmtDay = (iso) => {
  const p = String(iso || '').split('-');
  if (p.length !== 3) return iso;
  return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

/** Two or more lines over time with a hover read-out. data: [{ date, [key]: number }]. */
export function TrendChart({ data, series, height = 260, format = num }) {
  const uid = useId().replace(/:/g, '');
  const [hover, setHover] = useState(null);
  const W = 720;
  const H = 240;
  const PX = 6;
  const PY = 16;
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  const lines = useMemo(() => series.map((s) => {
    const pts = data.map((d, i) => [PX + (i / Math.max(1, data.length - 1)) * (W - PX * 2), H - PY - ((Number(d[s.key]) || 0) / max) * (H - PY * 2)]);
    return { ...s, pts, d: smooth(pts, PY, H - PY) };
  }), [data, series, max]);
  if (!data?.length) return <Empty>No data in this range.</Empty>;
  const h = hover != null ? data[hover] : null;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-[12px] font-semibold text-[var(--ff-text-2)]">
          {series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.name}</span>
          ))}
        </div>
        <p className="min-h-[18px] text-[12px] text-[var(--ff-text-2)]">
          {h ? (
            <>
              <b className="text-[var(--ff-text-1)]">{fmtDay(h.date)}</b>
              {series.map((s) => <span key={s.key} className="ml-3"><span style={{ color: s.color }}>●</span> {format(h[s.key] || 0)}</span>)}
            </>
          ) : 'Hover the chart'}
        </p>
      </div>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label={series.map((s) => s.name).join(' and ')}>
          <defs>
            {lines.map((l) => (
              <linearGradient key={l.key} id={`tr-${uid}-${l.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={l.color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={l.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((g) => (
            <line key={g} x1={PX} x2={W - PX} y1={PY + g * (H - PY * 2)} y2={PY + g * (H - PY * 2)} style={{ stroke: 'var(--ff-divider)' }} strokeDasharray="3 6" vectorEffect="non-scaling-stroke" />
          ))}
          {lines.map((l, i) => (
            <g key={l.key}>
              <path d={`${l.d} L${l.pts.at(-1)[0]},${H - PY} L${l.pts[0][0]},${H - PY} Z`} fill={`url(#tr-${uid}-${l.key})`} className="art-fade" style={{ animationDelay: `${500 + i * 200}ms` }} />
              <path d={l.d} fill="none" stroke={l.color} strokeWidth="2.6" strokeLinecap="round" pathLength="100" className="art-draw an-glow" style={{ animationDelay: `${i * 200}ms, 1.6s` }} vectorEffect="non-scaling-stroke" />
            </g>
          ))}
          {hover != null && (
            <>
              <line x1={lines[0].pts[hover][0]} x2={lines[0].pts[hover][0]} y1={PY} y2={H - PY} style={{ stroke: 'var(--ff-border-strong)' }} strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
              {lines.map((l) => <circle key={l.key} cx={l.pts[hover][0]} cy={l.pts[hover][1]} r="5" fill={l.color} stroke="var(--art-bg)" strokeWidth="2" />)}
            </>
          )}
          {data.map((d, i) => (
            <rect key={d.date || i} x={lines[0].pts[i][0] - W / data.length / 2} y="0" width={W / data.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
          ))}
        </svg>
        <div className="mt-1 flex justify-between text-[11px] font-medium text-[var(--ff-text-3)]">
          <span>{fmtDay(data[0].date)}</span>
          <span>{fmtDay(data[Math.floor(data.length / 2)].date)}</span>
          <span>{fmtDay(data.at(-1).date)}</span>
        </div>
      </div>
    </div>
  );
}

/** Two series side by side per day. data: [{ date, a, b }]. */
export function PairedBars({ data, nameA, nameB, colorA = C.sapphire, colorB = C.gold, height = 220 }) {
  if (!data?.length) return <Empty>No data in this range.</Empty>;
  const max = Math.max(1, ...data.map((d) => Math.max(d.a || 0, d.b || 0)));
  const step = Math.max(1, Math.ceil(data.length / 8));
  return (
    <div>
      <div className="mb-3 flex gap-4 text-[12px] font-semibold text-[var(--ff-text-2)]">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: colorA }} />{nameA}</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: colorB }} />{nameB}</span>
      </div>
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {data.map((d, i) => (
          <div key={d.date || i} className="group flex h-full flex-1 items-end gap-[2px]" title={`${fmtDay(d.date)}: ${d.a || 0} ${nameA.toLowerCase()}, ${d.b || 0} ${nameB.toLowerCase()}`}>
            <i className="an-bar w-1/2 rounded-t-[3px] transition-opacity group-hover:opacity-80" style={{ height: `${Math.max(2, ((d.a || 0) / max) * 100)}%`, background: colorA, animationDelay: `${i * 18}ms, ${1300 + (i % 6) * 300}ms` }} />
            <i className="an-bar w-1/2 rounded-t-[3px] transition-opacity group-hover:opacity-80" style={{ height: `${Math.max(2, ((d.b || 0) / max) * 100)}%`, background: colorB, animationDelay: `${i * 18 + 60}ms, ${1500 + (i % 6) * 300}ms` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10.5px] font-medium text-[var(--ff-text-3)]">
        {data.filter((_, i) => i % step === 0).map((d) => <span key={d.date}>{fmtDay(d.date)}</span>)}
      </div>
    </div>
  );
}

/** Columns with labels under them. data: [{ label, v }]; the highest is lit. */
export function ColumnChart({ data, color = C.teal, height = 200, unit = '' }) {
  if (!data?.length) return <Empty />;
  const max = Math.max(1, ...data.map((d) => d.v || 0));
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {data.map((d, i) => {
        const top = (d.v || 0) === max && max > 0;
        return (
          <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${d.label}: ${d.v} ${unit}`}>
            <span className="text-[11px] font-bold tabular-nums text-[var(--ff-text-2)]">{d.v || 0}</span>
            <i className="an-bar w-full rounded-t-lg" style={{ height: `${Math.max(4, ((d.v || 0) / max) * 82)}%`, background: top ? color : `${color}55`, animationDelay: `${i * 60}ms, ${1400 + i * 200}ms` }} />
            <span className="text-[11px] font-semibold text-[var(--ff-text-2)]">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Donut with its legend beside it. rows: [{ name, value, color }]. */
export function Donut({ rows, centre, fmt = num, size = 172 }) {
  const reveal = useReveal(1300, 100);
  const shown = (rows || []).filter((r) => r.value > 0);
  const total = shown.reduce((n, r) => n + r.value, 0);
  if (!total) return <Empty>Nothing in this range yet.</Empty>;
  const R = 62;
  const circ = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="80" cy="80" r={R} fill="none" strokeWidth="18" style={{ stroke: 'var(--ff-sunken)' }} />
          {shown.map((r) => {
            const len = (r.value / total) * circ * reveal;
            const el = <circle key={r.name} cx="80" cy="80" r={R} fill="none" stroke={r.color} strokeWidth="18" strokeDasharray={`${Math.max(0, len - 2)} ${circ}`} strokeDashoffset={-offset} />;
            offset += (r.value / total) * circ * reveal;
            return el;
          })}
        </svg>
        {centre && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[20px] font-semibold tabular-nums text-[var(--ff-text-1)]">{centre[0]}</span>
            <span className="text-[11px] font-medium text-[var(--ff-text-2)]">{centre[1]}</span>
          </div>
        )}
      </div>
      <ul className="w-full min-w-0 space-y-2.5 text-[13px]">
        {shown.map((r) => (
          <li key={r.name} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 truncate text-[var(--ff-text-2)]"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} />{r.name}</span>
            <span className="shrink-0 font-bold tabular-nums text-[var(--ff-text-1)]">{fmt(r.value)} <span className="font-medium text-[var(--ff-text-3)]">{((r.value / total) * 100).toFixed(0)}%</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const polar = (cx0, cy0, r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [cx0 + r * Math.cos(a), cy0 - r * Math.sin(a)];
};
const arc = (cx0, cy0, r, from, to) => {
  const [x1, y1] = polar(cx0, cy0, r, from);
  const [x2, y2] = polar(cx0, cy0, r, to);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${from - to > 180 ? 1 : 0} 1 ${x2} ${y2}`;
};

/** A half-circle gauge, 0 to 100, with an idling needle and a big reading. */
export function Gauge({ value, caption, label }) {
  const reveal = useReveal(1500);
  if (value == null || Number.isNaN(value)) return <Empty>No data yet.</Empty>;
  const v = Math.max(0, Math.min(100, value)) * reveal;
  const X = 110;
  const Y = 108;
  const R = 84;
  const end = 180 - (v / 100) * 180;
  const [nx, ny] = polar(X, Y, R - 24, end);
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 220 128" className="w-full max-w-[300px]" role="img" aria-label={`${label}: ${v.toFixed(0)} percent`}>
        <path d={arc(X, Y, R, 180, 0)} fill="none" strokeWidth="16" strokeLinecap="round" style={{ stroke: 'var(--ff-sunken)' }} />
        {v > 0 && <path d={arc(X, Y, R, 180, end)} fill="none" strokeWidth="16" strokeLinecap="round" stroke={C.primary} />}
        {[0, 25, 50, 75, 100].map((t) => {
          const [tx, ty] = polar(X, Y, R + 15, 180 - (t / 100) * 180);
          return <text key={t} x={tx} y={ty + 3} textAnchor="middle" fontSize="9" style={{ fill: 'var(--ff-text-3)' }}>{t}</text>;
        })}
        <g className="an-needle" style={{ transformOrigin: `${X}px ${Y}px` }}>
          <line x1={X} y1={Y} x2={nx} y2={ny} strokeWidth="3.5" strokeLinecap="round" style={{ stroke: 'var(--ff-text-1)' }} />
        </g>
        <circle cx={X} cy={Y} r="7" style={{ fill: 'var(--ff-text-1)' }} />
        <circle cx={X} cy={Y} r="3" fill="var(--art-bg)" />
      </svg>
      <p className="-mt-1 text-[34px] font-semibold tabular-nums text-[var(--ff-text-1)]">{v.toFixed(0)}%</p>
      {caption && <p className="mt-0.5 text-center text-[12px] text-[var(--ff-text-2)]">{caption}</p>}
    </div>
  );
}

/** A circle filled to a level with a moving wave on top; the big figure sits inside. */
export function FillCircle({ percent, big, small, color = C.primary }) {
  const uid = useId().replace(/:/g, '');
  const reveal = useReveal(1600, 100);
  const p = percent == null || Number.isNaN(percent) ? 0 : Math.max(0, Math.min(100, percent)) * reveal;
  const level = 200 - (p / 100) * 200;
  const wave = 'M0 10 Q 50 0 100 10 T 200 10 T 300 10 T 400 10 V 220 H 0 Z';
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[230px]">
      <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
        <defs>
          <clipPath id={`fc-${uid}`}><circle cx="100" cy="100" r="92" /></clipPath>
        </defs>
        <circle cx="100" cy="100" r="96" fill="none" stroke={color} strokeOpacity="0.25" strokeWidth="2" />
        <g clipPath={`url(#fc-${uid})`}>
          <rect x="0" y="0" width="200" height="200" fill={color} fillOpacity="0.06" />
          <g transform={`translate(0 ${level - 6})`}>
            <path d={wave} fill={color} fillOpacity="0.35" className="an-wave" />
          </g>
          <g transform={`translate(0 ${level})`}>
            <path d={wave} fill={color} fillOpacity="0.7" className="an-wave" style={{ animationDuration: '7s', animationDirection: 'reverse' }} />
          </g>
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[34px] font-bold leading-none tracking-tight tabular-nums text-[var(--ff-text-1)]">{big}</span>
        <span className="mt-1.5 max-w-[70%] text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">{small}</span>
      </div>
    </div>
  );
}

/** A month at a glance: one cell per day, darker means busier. data: [{ date, v }]. */
export function HeatStrip({ data, color = C.sapphire, unit = '' }) {
  if (!data?.length) return <Empty />;
  const max = Math.max(1, ...data.map((d) => d.v || 0));
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5">
        {data.map((d, i) => {
          const k = (d.v || 0) / max;
          return (
            <span
              key={d.date}
              title={`${fmtDay(d.date)}: ${d.v || 0} ${unit}`}
              className="an-cell aspect-square rounded-md"
              // Intensity lives in the colour's alpha: the entrance animation owns opacity.
              style={{ background: k ? `${color}${Math.round((0.2 + k * 0.8) * 255).toString(16).padStart(2, '0')}` : 'var(--ff-sunken)', animationDelay: `${i * 14}ms` }}
            />
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[10.5px] font-medium text-[var(--ff-text-3)]">
        Less {[0.2, 0.45, 0.7, 1].map((o) => <span key={o} className="h-2.5 w-2.5 rounded-sm" style={{ background: `${color}${Math.round(o * 255).toString(16).padStart(2, '0')}` }} />)} More
      </div>
    </div>
  );
}

/** Seven small bars, the tallest lit. data: [{ label, v }]. */
export function MiniBars({ data, color = C.sapphire }) {
  const rows = (data || []).slice(-7);
  if (!rows.length) return <Empty />;
  const max = Math.max(1, ...rows.map((r) => r.v || 0));
  return (
    <div className="flex h-20 w-full items-end gap-1.5">
      {rows.map((r, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${r.label}: ${r.v}`}>
          <i className="an-bar w-full rounded-[4px]" style={{ height: `${Math.max(6, ((r.v || 0) / max) * 100)}%`, background: (r.v || 0) === max ? color : `${color}55`, animationDelay: `${i * 70}ms, ${1300 + i * 220}ms` }} />
          <span className="text-[9.5px] font-semibold text-[var(--ff-text-3)]">{String(r.label).slice(0, 2)}</span>
        </div>
      ))}
    </div>
  );
}

/** One bar split into parts with a legend. rows: [{ name, value, color }]. */
export function SegmentBar({ rows, fmt = num }) {
  const reveal = useReveal(1200, 200);
  const shown = (rows || []).filter((r) => r.value > 0);
  const total = shown.reduce((n, r) => n + r.value, 0);
  if (!total) return <Empty>Nothing in this range yet.</Empty>;
  return (
    <div className="w-full">
      <div className="ff-sheen relative flex h-4 w-full gap-0.5 overflow-hidden rounded-full" style={{ clipPath: `inset(0 ${(1 - reveal) * 100}% 0 0 round 999px)` }}>
        {shown.map((r) => <div key={r.name} style={{ width: `${(r.value / total) * 100}%`, background: r.color }} />)}
      </div>
      <ul className="mt-3 space-y-1 text-[12px]">
        {shown.map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 truncate text-[var(--ff-text-2)]">{r.name}</span>
            <span className="font-semibold tabular-nums text-[var(--ff-text-1)]">{fmt(r.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal ranked bars. rows: [{ name, value, extra }]. */
export function RankBars({ rows, color = C.sapphire, fmt = num, onPick }) {
  if (!rows?.length) return <Empty>Nothing to rank yet.</Empty>;
  const max = Math.max(1, ...rows.map((r) => r.value || 0));
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.id || r.name}>
          <button type="button" disabled={!onPick} onClick={() => onPick?.(r)} className={cx('w-full text-left', onPick && 'group')}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-center gap-2">
                <span className="w-4 shrink-0 text-[11px] font-bold text-[var(--ff-text-3)]">{i + 1}</span>
                <span className="truncate font-medium text-[var(--ff-text-1)] group-hover:text-[var(--ff-link)]">{r.name}</span>
              </span>
              <span className="shrink-0 tabular-nums text-[var(--ff-text-2)]"><b className="text-[var(--ff-text-1)]">{fmt(r.value)}</b>{r.extra ? ` · ${r.extra}` : ''}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--ff-sunken)]">
              <div className="an-bar-h h-full rounded-full" style={{ width: `${Math.max(2, ((r.value || 0) / max) * 100)}%`, background: `linear-gradient(90deg, ${color}99, ${color})`, animationDelay: `${i * 80}ms` }} />
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Stacked columns per day. data: [{ date, [key]: number }], keys: [{ key, name, color }]. */
export function StackedBars({ data, keys, height = 240, format = num }) {
  const [hover, setHover] = useState(null);
  if (!data?.length) return <Empty>No data in this range.</Empty>;
  const totals = data.map((d) => keys.reduce((n, k) => n + (Number(d[k.key]) || 0), 0));
  const max = Math.max(1, ...totals);
  const step = Math.max(1, Math.ceil(data.length / 8));
  const h = hover != null ? data[hover] : null;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-[12px] font-medium text-[var(--ff-text-2)]">
          {keys.map((k) => <span key={k.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: k.color }} />{k.name}</span>)}
        </div>
        <p className="min-h-[18px] text-[12px] text-[var(--ff-text-2)]">
          {h ? <><b className="text-[var(--ff-text-1)]">{fmtDay(h.date)}</b><span className="ml-2">{format(totals[hover])}</span></> : 'Hover a day'}
        </p>
      </div>
      <div className="flex items-end gap-[3px]" style={{ height }} onMouseLeave={() => setHover(null)}>
        {data.map((d, i) => (
          <div key={d.date || i} className="flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)}>
            <div className="an-bar flex w-full flex-col-reverse overflow-hidden rounded-t-[3px]" style={{ height: `${totals[i] ? Math.max(2, (totals[i] / max) * 100) : 1}%`, opacity: hover == null || hover === i ? 1 : 0.55, animationDelay: `${i * 15}ms, ${1300 + (i % 6) * 300}ms` }}>
              {keys.map((k) => {
                const v = Number(d[k.key]) || 0;
                return v ? <span key={k.key} style={{ height: `${(v / (totals[i] || 1)) * 100}%`, background: k.color }} /> : null;
              })}
              {!totals[i] && <span className="h-full bg-[var(--ff-sunken)]" />}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10.5px] font-medium text-[var(--ff-text-3)]">
        {data.filter((_, i) => i % step === 0).map((d) => <span key={d.date}>{fmtDay(d.date)}</span>)}
      </div>
    </div>
  );
}
