import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flag } from 'lucide-react';
import { smooth } from '@/pages/admin/analytics/kit';
import { Rise, Stagger, TEAM_LINE, cx, ink1, ink2 } from './parts';
import FigureObject from './FigureObjects';
import TeamObject from './TeamObjects';

/**
 * 9 ─ Learning curve: FunFin teaches finance one step at a time, so the staff home is drawn as a
 * course: one smooth rising line, and the teams are the numbered steps along it.
 *
 * Type, sizes and spacing follow CLT Connect's departments page (2026-12-11), as designs 1 and 3 do:
 * a centred 36 px greeting, 67 px figure cards, a 14 px "Choose a team" label, and team tiles with a
 * 24 px semibold name over a 15 px line. One typeface throughout; no ticker codes, no coin.
 *
 *   curve   a smooth rising line (sapphire into gold) with a soft fill, ending at a goal flag. Each
 *           team is a numbered step on it with a drop to its tile. It is a drawing, not data.
 *   tiles   under the curve in the same order: picture, name, what the team does, then its figure
 *           and page count (a vertical timeline on a phone)
 *
 * The figures are drawn as the things they count (FigureObjects.jsx): an ID card, a form, a
 * banknote, a ticket and a flag.
 *
 * The team tiles are drawn as what each team is (TeamObjects.jsx): a monitor, a vault door, a
 * clipboard, a server rack unit and a coupon.
 *
 * Pointing at a tile or its step lights both and the drop between them. The line draws once.
 */

const W = 1000;
const H = 100;
// How high each stop sits (0 = bottom, 1 = top), left to right; reused in turn for more teams.
const RISE = [0.16, 0.36, 0.3, 0.6, 0.82, 0.74, 0.9];

function LearningCurve({ c }) {
  const [picked, setPicked] = useState(null);
  const n = c.teams.length || 1;
  const yOf = (f) => H - 18 - f * (H - 46);
  const stops = c.teams.map((t, i) => ({ t, x: ((i + 0.5) / n) * W, y: yOf(RISE[i % RISE.length]) }));
  const last = stops[stops.length - 1];
  const endY = Math.max(22, (last?.y ?? 60) - 26);
  const pts = [[0, yOf(0.02)], ...stops.map((s) => [s.x, s.y]), [W, endY]];
  const d = smooth(pts, 14, H - 10);
  const hover = (id) => ({ onMouseEnter: () => setPicked(id), onFocus: () => setPicked(id) });

  return (
    <div className="mx-auto w-full max-w-[1480px]">
      {/* Greeting, with the period switch on the same line at the right. */}
      <div className="relative flex flex-col items-center text-center">
        <h1 className={cx('text-3xl font-bold tracking-tight sm:text-4xl', ink1)}>{c.greeting}, {c.firstName}</h1>
        <p className={cx('mt-1.5 text-[15px]', ink2)}>
          <span className={ink1}>{c.roleLabel}</span>
          <span className="mx-2 opacity-40">/</span>{c.dateText}
        </p>
        <div role="group" aria-label="Period" className="mt-3 inline-flex items-center gap-0.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] p-0.5 lg:absolute lg:bottom-0 lg:right-0 lg:mt-0">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={c.days === d}
              onClick={() => c.setDays?.(d)}
              className={cx('rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors', c.days === d ? 'rounded-full bg-[var(--ff-primary)] text-white' : cx(ink2, 'hover:text-[var(--ff-text-1)]'))}
            >
              {d} days
            </button>
          ))}
        </div>
      </div>

      {/* The figures, each drawn as the thing it counts (FigureObjects.jsx), held as a small fanned
          hand like design 10: on wide screens they tilt along an arc and overlap a little, and the
          one you point at straightens and rises. A plain grid on smaller screens. */}
      <div className="mt-5 grid w-full grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:flex lg:justify-center lg:gap-0 lg:pb-3">
        {c.kpis.map((k, i) => {
          const off = i - (c.kpis.length - 1) / 2;
          return (
            <div key={k.key} className="ff-carve-wrap ff-fan" style={{ '--rot': `${off * 3}deg`, '--drop': `${off * off * 3}px`, '--i': i, zIndex: i + 1 }}>
              <FigureObject k={k} />
            </div>
          );
        })}
      </div>
      <p className={cx('mt-4 text-[14px] leading-5', ink2)}>Choose a team</p>

      {/* The curve: wide screens only. */}
      <div className="relative mt-1 hidden lg:block" style={{ height: H }}>
        {[0.25, 0.5, 0.75].map((g) => <span key={g} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[var(--ff-divider)]" style={{ top: `${g * 100}%` }} aria-hidden="true" />)}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="lc-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ff-primary)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="var(--ff-primary)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="lc-line" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
              <stop offset="0%" stopColor="var(--ff-primary)" />
              <stop offset="70%" stopColor="var(--ff-primary)" />
              <stop offset="100%" stopColor="var(--mix-2, var(--ff-focus))" />
            </linearGradient>
          </defs>
          <path d={`${d} L${W},${H} L0,${H} Z`} fill="url(#lc-fill)" className="art-fade" />
          <path d={d} fill="none" stroke="url(#lc-line)" strokeWidth="5" strokeLinecap="round" pathLength="100" className="art-draw" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* Goal */}
        <span className="absolute right-0 flex -translate-y-1/2 translate-x-1/2 flex-col items-center" style={{ top: `${(endY / H) * 100}%` }} aria-hidden="true">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--mix-2,var(--ff-focus))] text-[#19222f] shadow-[0_6px_14px_-6px_rgba(0,0,0,0.5)]"><Flag className="h-4 w-4" strokeWidth={2.2} /></span>
        </span>

        {/* Stops */}
        {stops.map((s, i) => {
          const on = s.t.id === picked;
          return (
            <div key={s.t.id} className="absolute" style={{ left: `${(s.x / W) * 100}%`, top: `${(s.y / H) * 100}%`, bottom: 0 }}>
              <span className={cx('absolute bottom-0 left-0 top-5 border-l transition-colors', on ? 'border-solid border-[var(--ff-primary)]' : 'border-dashed border-[var(--ff-border-strong)]')} aria-hidden="true" />
              {/* The outer link places the stop on the line; the inner span pops in (its own transform). */}
              <Link to={s.t.to} state={{ department: s.t.id }} {...hover(s.t.id)} aria-label={`Stop ${i + 1}: ${s.t.name}`} className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none">
                <span
                  className={cx('flex h-9 w-9 items-center justify-center rounded-full border-2 border-[var(--ff-primary)] text-[13px] font-semibold tabular-nums transition-[background-color,color,transform] duration-200', on ? 'scale-110 bg-[var(--ff-primary)] text-white' : 'bg-[var(--ff-surface)] text-[var(--ff-link)]')}
                  style={{ animation: 'ffa-pop 700ms cubic-bezier(0.22,1,0.36,1) both', animationDelay: `${500 + i * 180}ms` }}
                >
                  {i + 1}
                </span>
              </Link>
            </div>
          );
        })}

      </div>

      {/* The stops' cards. No column gap on wide screens, so each sits exactly under its stop. */}
      <div className="relative">
        <span className="absolute bottom-4 left-[17px] top-4 border-l border-dashed border-[var(--ff-border-strong)] lg:hidden" aria-hidden="true" />
        <Stagger>
          <div className={cx('grid grid-cols-1 gap-y-3', 'lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]')} style={{ '--n': n }}>
            {stops.map((s, i) => {
              const on = s.t.id === picked;
              return (
                <Rise key={s.t.id} className="relative pl-11 lg:px-2 lg:pl-2 lg:pt-3">
                  <span className="absolute left-0 top-4 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[var(--ff-primary)] bg-[var(--ff-surface)] text-[13px] font-semibold tabular-nums text-[var(--ff-link)] lg:hidden">{i + 1}</span>
                  {/* The drop from the curve carries on to the card's top edge. */}
                  <span className={cx('absolute left-1/2 top-0 hidden h-3 border-l lg:block', on ? 'border-solid border-[var(--ff-primary)]' : 'border-dashed border-[var(--ff-border-strong)]')} aria-hidden="true" />
                  {/* Each team's card is drawn as the thing that team is (TeamObjects.jsx). */}
                  <div className={cx('ff-carve-wrap h-full transition-transform duration-200', on && '-translate-y-0.5')}>
                    <TeamObject t={s.t} i={i} on={on} onPick={() => setPicked(s.t.id)} />
                  </div>
                </Rise>
              );
            })}
          </div>
        </Stagger>
      </div>
    </div>
  );
}

export const LAUNCHER_E = [
  { name: 'Learning curve', note: 'One smooth rising line from Start to Goal; the teams are numbered stops along it', Component: LearningCurve, bg: 'softFields', align: 'top' },
];
