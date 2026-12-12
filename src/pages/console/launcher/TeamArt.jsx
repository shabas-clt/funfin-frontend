/**
 * A small animated picture for each team, drawn for FunFin in the flat, outlined style of
 * learning-platform motion icons: dark outline, sapphire and soft-blue fills, one moving idea each.
 *
 *   Management   a monitor whose bars grow, a trend line draws and a cursor clicks
 *   Super admin  a crowned shield with a keyhole, linked to the two staff accounts it controls
 *   Admin        a clipboard whose tasks tick off one by one beside a turning gear
 *   IT           a market monitor whose candles rise beside a server with blinking lights
 *   Marketing    a megaphone sending out waves, a video card popping up
 *   Teaching     a lesson player with a pulsing play button and a filling progress bar
 *
 * Colours are the --art-* roles in console.css, one set for light and one for night.
 * Motion is CSS (console.css, `.ffa`): it plays twice when the tile appears, loops while the tile
 * is hovered and stays still under reduced motion. Green and red appear only on the candles, where
 * they mean up and down.
 */

// Palette from console.css (--art-*): light is outlined ink on white; night is filled shapes with
// a muted outline, so nothing glares white on the dark page.
const INK = 'var(--art-ink)';
const DEEP = 'var(--art-deep)';
const PAPER = 'var(--art-paper)';
const SOFT = 'var(--art-soft)';
const MAIN = 'var(--art-main)';
const MID = 'var(--art-mid)';
const UP = 'var(--art-up)';
const DOWN = 'var(--art-down)';
const line = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' };
const d = (s) => ({ animationDelay: `${s}s` });

function Ground() {
  return (
    <>
      <circle cx="60" cy="46" r="38" fill="var(--art-halo)" />
      <ellipse cx="60" cy="86" rx="34" ry="3" fill="var(--art-shadow)" />
    </>
  );
}

const Cursor = ({ x, y, delay = 0.9 }) => (
  <g transform={`translate(${x} ${y})`}>
    <path className="a click" style={d(delay)} d="M0 0 L0 15 L4 11 L7.5 18 L10.5 16.5 L7 9.5 L12.5 9.5 Z" fill={PAPER} {...line} strokeWidth="1.8" />
  </g>
);

function Management() {
  const bars = [[26, 18], [38, 28], [50, 22], [62, 34]];
  return (
    <>
      <Ground />
      <rect x="14" y="12" width="92" height="60" rx="6" fill={PAPER} {...line} />
      <path d="M14 22 H106" {...line} strokeWidth="1.6" opacity="0.35" />
      {[21, 26, 31].map((x) => <circle key={x} cx={x} cy="17" r="1.6" fill={MID} />)}
      {bars.map(([x, h], i) => (
        <rect key={x} className="a grow" style={d(0.1 + i * 0.12)} x={x} y={64 - h} width="8" height={h} rx="1.5" fill={i % 2 ? MAIN : MID} />
      ))}
      <path className="a draw" style={d(0.5)} d="M76 56 L84 46 L91 50 L99 34" pathLength="100" fill="none" stroke={MAIN} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="a pop" style={d(1.3)} cx="99" cy="34" r="2.6" fill={MAIN} />
      <path d="M52 72 H68 L71 81 H49 Z" fill={SOFT} {...line} />
      <path d="M42 82 H78" {...line} />
      <Cursor x="66" y="44" delay={1.1} />
    </>
  );
}

// Super admin: the top of the hierarchy. A crowned shield with a keyhole (owns access), linked to
// two staff accounts it controls.
function SuperAdmin() {
  const shield = 'M60 28 L80 35 V52 C80 65 70 73 60 78 C50 73 40 65 40 52 V35 Z';
  const person = (x) => (
    <g className="a pop" style={d(x < 60 ? 0.9 : 1.1)}>
      <circle cx={x} cy="54" r="10" fill={PAPER} {...line} strokeWidth="2" />
      <circle cx={x} cy="51" r="3" fill={MAIN} />
      <path d={`M${x - 5.5} 60 C${x - 4} 55.5 ${x + 4} 55.5 ${x + 5.5} 60`} fill="none" stroke={MAIN} strokeWidth="2.2" strokeLinecap="round" />
    </g>
  );
  return (
    <>
      <Ground />
      <path className="a draw" style={d(0.6)} d="M40 54 H30" pathLength="100" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeDasharray="100 200" opacity="0.5" />
      <path className="a draw" style={d(0.8)} d="M80 54 H90" pathLength="100" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeDasharray="100 200" opacity="0.5" />
      {person(20)}
      {person(100)}
      <path className="a ring" style={d(1.3)} d={shield} fill="none" stroke={MID} strokeWidth="2.4" opacity="0" />
      <path d={shield} fill={PAPER} {...line} />
      <path d="M60 33.5 L75 39 V52 C75 62 68 68.5 60 72.5 C52 68.5 45 62 45 52 V39 Z" fill={SOFT} />
      <g className="a pop" style={d(0.3)}>
        <circle cx="60" cy="49" r="4.6" fill={MAIN} />
        <path d="M57.6 51.5 L56 62 H64 L62.4 51.5 Z" fill={MAIN} />
      </g>
      <g className="a bob">
        <path d="M46 23 L49 9.5 L55.5 17 L60 6.5 L64.5 17 L71 9.5 L74 23 Z" fill={MID} {...line} />
        <path d="M46 23 H74" {...line} />
        {[[49, 9.5], [60, 6.5], [71, 9.5]].map(([x, y], i) => <circle key={x} className="a pop" style={d(0.5 + i * 0.15)} cx={x} cy={y} r="2" fill={MAIN} />)}
      </g>
    </>
  );
}

// Admin: runs the day to day. A clipboard whose tasks tick off one by one, and a gear that turns.
function Admin() {
  const rows = [31, 45, 59];
  const teeth = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <>
      <Ground />
      <rect x="28" y="14" width="54" height="68" rx="6" fill={PAPER} {...line} />
      <rect x="44" y="8" width="22" height="11" rx="3.5" fill={MAIN} {...line} />
      {rows.map((y, i) => (
        <g key={y}>
          <rect x="36" y={y} width="10" height="10" rx="2.5" fill={SOFT} {...line} strokeWidth="1.8" />
          <path className="a draw" style={d(0.3 + i * 0.35)} d={`M38.5 ${y + 5} l2.4 2.6 l4.6 -5.2`} pathLength="100" fill="none" stroke={MAIN} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M51 ${y + 3} H74 M51 ${y + 7.5} H66`} {...line} strokeWidth="1.8" opacity="0.35" />
        </g>
      ))}
      <g className="a spin" style={d(0.4)}>
        {teeth.map((r) => <rect key={r} x="87" y="50" width="6" height="7" rx="1.5" transform={`rotate(${r} 90 66)`} fill={MID} {...line} strokeWidth="1.8" />)}
        <circle cx="90" cy="66" r="11" fill={MID} {...line} strokeWidth="2" />
        <circle cx="90" cy="66" r="4" fill={PAPER} {...line} strokeWidth="1.8" />
      </g>
    </>
  );
}

function It() {
  const candles = [[20, 44, 56, 40, 62, UP], [31, 38, 50, 34, 54, UP], [42, 42, 50, 38, 56, DOWN], [53, 30, 44, 26, 48, UP], [64, 24, 36, 20, 40, UP]];
  return (
    <>
      <Ground />
      <rect x="8" y="14" width="76" height="54" rx="5" fill={PAPER} {...line} />
      <path d="M14 60 H78" {...line} strokeWidth="1.4" opacity="0.25" />
      {candles.map(([x, top, bottom, hi, lo, c], i) => (
        <g key={x} className="a rise" style={d(0.1 + i * 0.14)}>
          <path d={`M${x + 3} ${hi} V${lo}`} stroke={c} strokeWidth="1.8" strokeLinecap="round" />
          <rect x={x} y={top} width="6" height={bottom - top} rx="1.2" fill={c} />
        </g>
      ))}
      <path d="M38 68 H54 L56 78 H36 Z" fill={SOFT} {...line} />
      <path d="M28 80 H64" {...line} />
      {[24, 40, 56].map((y, i) => (
        <g key={y}>
          <rect x="88" y={y} width="26" height="13" rx="3" fill={i === 1 ? SOFT : PAPER} {...line} strokeWidth="2" />
          <circle className="a blink" style={d(i * 0.35)} cx="94" cy={y + 6.5} r="2" fill={UP} />
          <path d={`M100 ${y + 6.5} H109`} {...line} strokeWidth="1.6" opacity="0.4" />
        </g>
      ))}
      <path d="M101 69 V78" {...line} strokeWidth="2" />
    </>
  );
}

function Marketing() {
  return (
    <>
      <Ground />
      {[['M70 40 Q75 48 70 56', 0], ['M77 34 Q86 48 77 62', 0.2], ['M84 28 Q97 48 84 68', 0.4]].map(([p, t]) => (
        <path key={p} className="a wave" style={d(0.6 + t)} d={p} fill="none" stroke={MID} strokeWidth="2.6" strokeLinecap="round" />
      ))}
      <path d="M36 58 L41 72 H48 L45 59" fill={PAPER} {...line} />
      <rect x="20" y="40" width="11" height="17" rx="3.5" fill={PAPER} {...line} />
      <path d="M31 42 L63 28 V69 L31 55 Z" fill={MAIN} {...line} />
      <path d="M63 28 C67 35 67 62 63 69" fill={SOFT} {...line} />
      <g className="a pop" style={d(0.3)}>
        <rect x="80" y="8" width="30" height="21" rx="4.5" fill={PAPER} {...line} strokeWidth="2" />
        <path d="M92 13.5 L99.5 18.5 L92 23.5 Z" fill={MAIN} />
      </g>
      <g className="a pop" style={d(0.9)}>
        <circle cx="26" cy="24" r="7" fill={PAPER} {...line} strokeWidth="2" />
        <path d="M23 24 H29 M26 21 V27" stroke={MAIN} strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </>
  );
}

function Teaching() {
  return (
    <>
      <Ground />
      <rect x="14" y="14" width="92" height="62" rx="6" fill={PAPER} {...line} />
      <rect x="20" y="20" width="80" height="40" rx="3" fill={SOFT} />
      <circle className="a ring" style={d(0.8)} cx="60" cy="40" r="11" fill="none" stroke={MAIN} strokeWidth="2.4" opacity="0" />
      <circle cx="60" cy="40" r="11" fill={MAIN} />
      <path d="M56.5 34 L66 40 L56.5 46 Z" fill={PAPER} />
      <rect x="22" y="66" width="76" height="4" rx="2" fill={SOFT} />
      <rect className="a fill" x="22" y="66" width="76" height="4" rx="2" fill={MAIN} />
    </>
  );
}

const ART = { management: Management, superadmin: SuperAdmin, admin: Admin, it: It, marketing: Marketing, 'marketing-team': Marketing, teaching: Teaching };

export const hasTeamArt = (id) => Boolean(ART[id]);

export default function TeamArt({ id, width = 88, className = '' }) {
  const Art = ART[id];
  if (!Art) return null;
  return (
    <svg viewBox="0 0 120 90" width={width} height={(width * 90) / 120} className={`ffa h-auto max-w-full shrink-0 ${className}`} aria-hidden="true">
      <Art />
    </svg>
  );
}
