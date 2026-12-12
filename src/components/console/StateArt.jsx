/**
 * Small animated pictures for a page's states. Course and video pictures:
 *
 *   EmptyCoursesArt   nothing yet: a recorded video rises into an empty course card, which fills
 *   NoMatchArt        a search that found nothing: a magnifier sweeps over courses and comes back empty
 *   DraftsArt         nothing live: a draft course with its switch nudging towards "live"
 *   NoVideosArt       no lesson video: a clapperboard claps once and an upload arrow lifts out of it
 *
 * And pictures for every other page (StatePanel.jsx picks them by name):
 *
 *   NoResultsArt      a search or filter over a list that found nothing
 *   LoadErrorArt      a list that could not be loaded: its signal drops out and a red mark pops up
 *   NoPeopleArt       no accounts yet: two empty profile cards and a third that waits with a "+"
 *   NoPaymentsArt     no payments: a blank receipt slides out of a card reader and a coin settles
 *   AllClearArt       nothing waiting: a shield draws itself and a tick goes through it
 *   NoDataArt         no activity in the period: chart axes, a flat line and a dot at its end
 *   NoMessagesArt     nothing sent: a bell swings once and comes to rest
 *   OfflineArt        a service that is not answering: a plug pulls out of its socket
 *   EmptyBoxArt       nothing made yet (packs, coupons, badges, tokens): a box opens, a dashed item rises
 *   PodiumArt         no ranking yet: three podium steps rise with empty places on them
 *
 * Each plays once and rests (nothing loops), stays still for people who ask for less motion, and
 * takes its colours from the console's roles, so it follows light and dark. CoursesErrorArt (in
 * pages/admin/courses/catalogue) is the error picture in the same style.
 */

const REDUCED = (names) => `@media (prefers-reduced-motion: reduce) { ${names} { animation-duration: 1ms !important; animation-delay: 0ms !important; } }`;

function Svg({ label, width, height, css, children, className = '' }) {
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label} className={className}>
      <style>{css}</style>
      {children}
    </svg>
  );
}

/** Nothing yet: a video file rises into an empty course card, the card fills and a spark appears. */
export function EmptyCoursesArt({ className }) {
  return (
    <Svg label="An empty course waiting for its first video" width={180} height={130} className={className} css={`
      .eca-card { animation: eca-in 700ms cubic-bezier(0.22,1,0.36,1) both; transform-origin: 90px 80px; }
      .eca-file { animation: eca-rise 900ms cubic-bezier(0.22,1,0.36,1) 500ms both; }
      .eca-fill { transform-origin: 56px 62px; animation: eca-grow 500ms ease 1300ms both; }
      .eca-line { transform-origin: left; animation: eca-grow-x 420ms ease both; }
      .eca-l1 { animation-delay: 1500ms; } .eca-l2 { animation-delay: 1620ms; }
      .eca-spark { transform-origin: 140px 36px; animation: eca-pop 520ms cubic-bezier(0.34,1.56,0.64,1) 1750ms both; }
      @keyframes eca-in { from { opacity: 0; transform: translateY(8px) scale(0.96); } to { opacity: 1; transform: none; } }
      @keyframes eca-rise { 0% { opacity: 0; transform: translate(0, 34px); } 60% { opacity: 1; } 100% { opacity: 0; transform: translate(0, -6px); } }
      @keyframes eca-grow { from { opacity: 0; transform: scale(0.6); } to { opacity: 1; transform: none; } }
      @keyframes eca-grow-x { from { transform: scaleX(0); } to { transform: scaleX(1); } }
      @keyframes eca-pop { from { opacity: 0; transform: scale(0.2) rotate(-40deg); } to { opacity: 1; transform: none; } }
      ${REDUCED('.eca-card, .eca-file, .eca-fill, .eca-line, .eca-spark')}
    `}>
      <ellipse cx="90" cy="120" rx="58" ry="5" fill="var(--ff-sunken)" />
      <g className="eca-card">
        <rect x="38" y="34" width="104" height="78" rx="12" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" strokeDasharray="6 5" />
        <rect className="eca-fill" x="48" y="44" width="84" height="36" rx="7" fill="var(--ff-primary-soft)" />
        <path className="eca-fill" d="M85 55 L97 62 L85 69 Z" fill="var(--ff-primary)" />
        <rect className="eca-line eca-l1" x="48" y="88" width="56" height="5" rx="2.5" fill="var(--ff-border-strong)" />
        <rect className="eca-line eca-l2" x="48" y="98" width="34" height="5" rx="2.5" fill="var(--ff-border)" />
      </g>
      {/* the recorded video, rising into the card */}
      <g className="eca-file">
        <rect x="76" y="70" width="28" height="22" rx="4" fill="var(--ff-primary)" />
        <path d="M86 76 L95 81 L86 86 Z" fill="#fff" />
      </g>
      <g className="eca-spark" fill="var(--mix-2, #B38400)">
        <path d="M140 26 L142.5 33.5 L150 36 L142.5 38.5 L140 46 L137.5 38.5 L130 36 L137.5 33.5 Z" />
        <circle cx="152" cy="24" r="2.5" />
      </g>
    </Svg>
  );
}

/** A search that found nothing: a magnifier sweeps over three course cards and settles, empty. */
export function NoMatchArt({ className }) {
  return (
    <Svg label="A search over the courses that found nothing" width={180} height={120} className={className} css={`
      .nma-c { animation: nma-in 500ms ease both; }
      .nma-c2 { animation-delay: 120ms; } .nma-c3 { animation-delay: 240ms; }
      .nma-glass { animation: nma-sweep 1500ms cubic-bezier(0.45,0,0.2,1) 400ms both; }
      .nma-q { transform-origin: 90px 55px; animation: nma-pop 480ms cubic-bezier(0.34,1.56,0.64,1) 1850ms both; }
      @keyframes nma-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 0.55; transform: none; } }
      @keyframes nma-sweep { 0% { opacity: 0; transform: translate(-50px, 4px); } 15% { opacity: 1; } 45% { transform: translate(46px, -2px); } 75% { transform: translate(-14px, 2px); } 100% { opacity: 1; transform: translate(0, 0); } }
      @keyframes nma-pop { from { opacity: 0; transform: scale(0.3); } to { opacity: 1; transform: none; } }
      ${REDUCED('.nma-c, .nma-glass, .nma-q')}
    `}>
      <ellipse cx="90" cy="110" rx="60" ry="5" fill="var(--ff-sunken)" />
      {[[22, 'nma-c'], [68, 'nma-c nma-c2'], [114, 'nma-c nma-c3']].map(([x, cls]) => (
        <g key={x} className={cls}>
          <rect x={x} y="40" width="44" height="54" rx="8" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" />
          <rect x={x + 6} y="46" width="32" height="18" rx="4" fill="var(--ff-primary-soft)" />
          <rect x={x + 6} y="70" width="26" height="4" rx="2" fill="var(--ff-border-strong)" />
          <rect x={x + 6} y="78" width="18" height="4" rx="2" fill="var(--ff-border)" />
        </g>
      ))}
      <g className="nma-glass">
        <circle cx="90" cy="55" r="20" fill="var(--ff-surface)" fillOpacity="0.85" stroke="var(--ff-primary)" strokeWidth="4.5" />
        <path d="M104 69 L119 84" stroke="var(--ff-primary)" strokeWidth="6" strokeLinecap="round" />
        <g className="nma-q">
          <path d="M84.5 49.5 a5.5 5.5 0 1 1 8.2 4.8 c-1.7 1 -2.7 2 -2.7 3.9 v1" fill="none" stroke="var(--ff-text-2)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="90" cy="64" r="2" fill="var(--ff-text-2)" />
        </g>
      </g>
    </Svg>
  );
}

/** Nothing live: a draft course whose switch slides partway to "live" and back, inviting a publish. */
export function DraftsArt({ className }) {
  return (
    <Svg label="A draft course that is not live yet" width={120} height={84} className={className} css={`
      .dra-card { animation: dra-in 600ms cubic-bezier(0.22,1,0.36,1) both; }
      .dra-knob { animation: dra-nudge 1100ms cubic-bezier(0.45,0,0.2,1) 700ms both; }
      .dra-track { animation: dra-tint 1100ms ease 700ms both; }
      @keyframes dra-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
      @keyframes dra-nudge { 0%, 100% { transform: translateX(0); } 45%, 60% { transform: translateX(11px); } }
      @keyframes dra-tint { 0%, 100% { fill: var(--ff-border-strong); } 45%, 60% { fill: var(--ff-profit, #079982); } }
      ${REDUCED('.dra-card, .dra-knob, .dra-track')}
    `}>
      <g className="dra-card">
        <rect x="8" y="8" width="104" height="68" rx="11" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" strokeDasharray="5 4" />
        <rect x="17" y="17" width="44" height="26" rx="5" fill="var(--ff-primary-soft)" />
        <path d="M35 24.5 L44 30 L35 35.5 Z" fill="var(--ff-primary)" opacity="0.55" />
        <rect x="17" y="51" width="40" height="4.5" rx="2.25" fill="var(--ff-border-strong)" />
        <rect x="17" y="60" width="26" height="4.5" rx="2.25" fill="var(--ff-border)" />
        <rect x="70" y="19" width="32" height="16" rx="8" fill="var(--ff-sunken)" />
        <text x="86" y="30" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--ff-text-2)" fontFamily="inherit">DRAFT</text>
        <rect className="dra-track" x="74" y="50" width="28" height="15" rx="7.5" fill="var(--ff-border-strong)" />
        <circle className="dra-knob" cx="81.5" cy="57.5" r="5.5" fill="#fff" />
      </g>
    </Svg>
  );
}

/** No lesson video: a clapperboard claps once, then an upload arrow lifts out of it. */
export function NoVideosArt({ className, size = 1 }) {
  return (
    <Svg label="No lesson video uploaded yet" width={110 * size} height={90 * size} className={className} css={`
      .nva-board { animation: nva-in 500ms cubic-bezier(0.22,1,0.36,1) both; }
      .nva-arm { transform-origin: 22px 38px; animation: nva-clap 520ms cubic-bezier(0.45,0,0.2,1) 450ms both; }
      .nva-up { animation: nva-lift 700ms cubic-bezier(0.22,1,0.36,1) 1050ms both; }
      @keyframes nva-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
      @keyframes nva-clap { 0% { transform: rotate(-28deg); } 55% { transform: rotate(0deg); } 72% { transform: rotate(-7deg); } 100% { transform: rotate(0deg); } }
      @keyframes nva-lift { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
      ${REDUCED('.nva-board, .nva-arm, .nva-up')}
    `}>
      <g transform={`scale(${size})`}>
        <ellipse cx="50" cy="84" rx="34" ry="4" fill="var(--ff-sunken)" />
        <g className="nva-board">
          <rect x="22" y="40" width="58" height="38" rx="6" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" />
          <rect x="30" y="50" width="30" height="4.5" rx="2.25" fill="var(--ff-border-strong)" />
          <rect x="30" y="60" width="20" height="4.5" rx="2.25" fill="var(--ff-border)" />
        </g>
        <g className="nva-arm">
          <rect x="22" y="30" width="58" height="10" rx="3" fill="var(--ff-primary)" />
          {[30, 42, 54, 66].map((x) => <path key={x} d={`M${x} 30 L${x + 6} 30 L${x + 2} 40 L${x - 4} 40 Z`} fill="#fff" opacity="0.85" />)}
        </g>
        <g className="nva-up">
          <circle cx="82" cy="26" r="13" fill="var(--ff-primary-soft)" />
          <path d="M82 33 V20 M76.5 25 L82 19.5 L87.5 25" fill="none" stroke="var(--ff-on-primary-soft)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </Svg>
  );
}

/* ── Pictures for the rest of the console ──────────────────────────────────────────────────────── */

const IN = (name) => `@keyframes ${name} { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }`;
const POP = (name) => `@keyframes ${name} { from { opacity: 0; transform: scale(0.25); } to { opacity: 1; transform: none; } }`;

/** A search or filter over a list that found nothing: a magnifier sweeps over list rows, empty. */
export function NoResultsArt({ className }) {
  return (
    <Svg label="A search that found nothing" width={180} height={120} className={className} css={`
      .nra-row { animation: nra-in 450ms ease both; }
      .nra-r2 { animation-delay: 100ms; } .nra-r3 { animation-delay: 200ms; }
      .nra-glass { animation: nra-sweep 1400ms cubic-bezier(0.45,0,0.2,1) 350ms both; }
      .nra-q { transform-origin: 100px 52px; animation: nra-pop 480ms cubic-bezier(0.34,1.56,0.64,1) 1700ms both; }
      @keyframes nra-in { from { opacity: 0; transform: translateX(-8px); } to { opacity: 0.6; transform: none; } }
      @keyframes nra-sweep { 0% { opacity: 0; transform: translate(-46px, 6px); } 15% { opacity: 1; } 50% { transform: translate(30px, -4px); } 100% { opacity: 1; transform: none; } }
      ${POP('nra-pop')}
      ${REDUCED('.nra-row, .nra-glass, .nra-q')}
    `}>
      <ellipse cx="90" cy="112" rx="60" ry="5" fill="var(--ff-sunken)" />
      {[[30, 'nra-row'], [56, 'nra-row nra-r2'], [82, 'nra-row nra-r3']].map(([y, cls]) => (
        <g key={y} className={cls}>
          <rect x="26" y={y} width="128" height="20" rx="6" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="1.5" />
          <circle cx="37" cy={y + 10} r="5" fill="var(--ff-primary-soft)" />
          <rect x="48" y={y + 6} width="50" height="4" rx="2" fill="var(--ff-border-strong)" />
          <rect x="48" y={y + 12} width="30" height="3.5" rx="1.75" fill="var(--ff-border)" />
        </g>
      ))}
      <g className="nra-glass">
        <circle cx="100" cy="52" r="19" fill="var(--ff-surface)" fillOpacity="0.9" stroke="var(--ff-primary)" strokeWidth="4.5" />
        <path d="M113.5 65.5 L127 79" stroke="var(--ff-primary)" strokeWidth="6" strokeLinecap="round" />
        <g className="nra-q">
          <path d="M94.5 46.5 a5.5 5.5 0 1 1 8.2 4.8 c-1.7 1 -2.7 2 -2.7 3.9 v1" fill="none" stroke="var(--ff-text-2)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="100" cy="61" r="2" fill="var(--ff-text-2)" />
        </g>
      </g>
    </Svg>
  );
}

/** A list that could not be loaded: its signal drops out arc by arc, is struck through, a red mark pops. */
export function LoadErrorArt({ className, label = 'Something that could not be loaded' }) {
  return (
    <Svg label={label} width={180} height={130} className={className} css={`
      .lea-card { animation: lea-settle 800ms cubic-bezier(0.22,1,0.36,1) both; transform-origin: 90px 90px; }
      .lea-rows { animation: lea-dim 600ms ease 900ms both; }
      .lea-arc { fill: none; stroke: var(--ff-primary); stroke-width: 4; stroke-linecap: round; }
      .lea-a3 { animation: lea-out 360ms ease 650ms both; } .lea-a2 { animation: lea-out 360ms ease 950ms both; } .lea-a1 { animation: lea-out 360ms ease 1250ms both; }
      .lea-slash { stroke: var(--ff-loss); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 44; stroke-dashoffset: 44; animation: lea-draw 420ms ease 1450ms forwards; }
      .lea-badge { transform-origin: 138px 96px; animation: lea-pop 520ms cubic-bezier(0.34,1.56,0.64,1) 1800ms both; }
      @keyframes lea-settle { from { opacity: 0; transform: translateY(10px) rotate(-3deg); } to { opacity: 1; transform: none; } }
      @keyframes lea-dim { to { opacity: 0.3; } }
      @keyframes lea-out { to { opacity: 0.16; } }
      @keyframes lea-draw { to { stroke-dashoffset: 0; } }
      ${POP('lea-pop')}
      ${REDUCED('.lea-card, .lea-rows, .lea-a1, .lea-a2, .lea-a3, .lea-slash, .lea-badge')}
    `}>
      <ellipse cx="90" cy="122" rx="58" ry="5" fill="var(--ff-sunken)" />
      <g className="lea-card">
        <rect x="38" y="48" width="104" height="68" rx="11" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" />
        <g className="lea-rows">
          {[60, 78, 96].map((y) => (
            <g key={y}>
              <circle cx="52" cy={y + 4} r="5" fill="var(--ff-primary-soft)" />
              <rect x="62" y={y} width="56" height="4.5" rx="2.25" fill="var(--ff-border-strong)" />
              <rect x="62" y={y + 7} width="34" height="3.5" rx="1.75" fill="var(--ff-border)" />
            </g>
          ))}
        </g>
      </g>
      <path className="lea-arc lea-a3" d="M62 30 A40 40 0 0 1 118 30" />
      <path className="lea-arc lea-a2" d="M71 38 A27 27 0 0 1 109 38" />
      <circle cx="90" cy="42" r="3.5" fill="var(--ff-primary)" className="lea-a1" />
      <path className="lea-slash" d="M74 14 L106 46" />
      <g className="lea-badge">
        <circle cx="138" cy="96" r="14" fill="var(--ff-loss)" stroke="var(--ff-surface)" strokeWidth="3" />
        <rect x="136" y="88" width="4" height="10" rx="2" fill="#fff" />
        <circle cx="138" cy="103" r="2.2" fill="#fff" />
      </g>
    </Svg>
  );
}

/** No accounts yet: two empty profile cards settle and a dashed third waits with a "+". */
export function NoPeopleArt({ className }) {
  const card = (x, cls, dashed) => (
    <g className={cls}>
      <rect x={x} y="36" width="44" height="58" rx="9" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" strokeDasharray={dashed ? '5 4' : undefined} />
      {!dashed && <circle cx={x + 22} cy="56" r="9" fill="var(--ff-primary-soft)" />}
      {!dashed && <path d={`M${x + 10} 80 q12 -12 24 0`} fill="var(--ff-primary-soft)" />}
      {!dashed && <rect x={x + 10} y="84" width="24" height="3.5" rx="1.75" fill="var(--ff-border)" />}
    </g>
  );
  return (
    <Svg label="No accounts yet" width={180} height={120} className={className} css={`
      .npa-c { animation: npa-in 500ms cubic-bezier(0.22,1,0.36,1) both; }
      .npa-c2 { animation-delay: 120ms; } .npa-c3 { animation-delay: 240ms; }
      .npa-plus { transform-origin: 134px 65px; animation: npa-pop 520ms cubic-bezier(0.34,1.56,0.64,1) 900ms both; }
      ${IN('npa-in')} ${POP('npa-pop')}
      ${REDUCED('.npa-c, .npa-plus')}
    `}>
      <ellipse cx="90" cy="108" rx="64" ry="5" fill="var(--ff-sunken)" />
      {card(24, 'npa-c', false)}
      {card(68, 'npa-c npa-c2', false)}
      {card(112, 'npa-c npa-c3', true)}
      <g className="npa-plus">
        <circle cx="134" cy="65" r="11" fill="var(--ff-primary)" />
        <path d="M134 59.5 V70.5 M128.5 65 H139.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </Svg>
  );
}

/** No payments: a blank receipt slides out of a card reader and a coin drops and settles. */
export function NoPaymentsArt({ className }) {
  return (
    <Svg label="No payments yet" width={180} height={124} className={className} css={`
      .npy-reader { animation: npy-in 500ms cubic-bezier(0.22,1,0.36,1) both; }
      .npy-slip { animation: npy-print 900ms cubic-bezier(0.22,1,0.36,1) 450ms both; }
      .npy-coin { animation: npy-drop 700ms cubic-bezier(0.34,1.4,0.64,1) 1250ms both; }
      ${IN('npy-in')}
      @keyframes npy-print { from { transform: translateY(34px); } to { transform: none; } }
      @keyframes npy-drop { 0% { opacity: 0; transform: translateY(-26px); } 60% { opacity: 1; transform: translateY(2px); } 100% { opacity: 1; transform: none; } }
      ${REDUCED('.npy-reader, .npy-slip, .npy-coin')}
    `}>
      <ellipse cx="90" cy="116" rx="58" ry="5" fill="var(--ff-sunken)" />
      <defs><clipPath id="npy-clip"><rect x="40" y="0" width="80" height="66" /></clipPath></defs>
      <g clipPath="url(#npy-clip)">
        <g className="npy-slip">
          <path d="M58 18 H102 V62 H58 Z" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="1.5" />
          <path d="M58 18 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4" fill="none" stroke="var(--ff-border-strong)" strokeWidth="1.5" />
          <rect x="65" y="28" width="30" height="3.5" rx="1.75" fill="var(--ff-border)" strokeDasharray="3 3" />
          <rect x="65" y="37" width="20" height="3.5" rx="1.75" fill="var(--ff-border)" />
          <rect x="65" y="48" width="30" height="5" rx="2.5" fill="var(--ff-sunken)" />
        </g>
      </g>
      <g className="npy-reader">
        <rect x="44" y="62" width="72" height="48" rx="10" fill="var(--ff-primary)" />
        <rect x="52" y="58" width="56" height="8" rx="4" fill="var(--ff-primary-pressed, var(--ff-primary))" stroke="var(--ff-surface)" strokeWidth="1.5" />
        <rect x="54" y="72" width="52" height="14" rx="4" fill="#fff" fillOpacity="0.22" />
        {[0, 1, 2].map((i) => <circle key={i} cx={62 + i * 14} cy="98" r="3.2" fill="#fff" fillOpacity="0.55" />)}
      </g>
      <g className="npy-coin">
        <circle cx="134" cy="96" r="12" fill="var(--mix-2, #FEC400)" stroke="var(--ff-surface)" strokeWidth="2" />
        <circle cx="134" cy="96" r="7.5" fill="none" stroke="#19222f" strokeOpacity="0.35" strokeWidth="1.5" />
      </g>
    </Svg>
  );
}

/** Nothing waiting: a shield draws itself and a tick goes through it, two sparks come out. */
export function AllClearArt({ className }) {
  return (
    <Svg label="All clear, nothing waiting" width={150} height={120} className={className} css={`
      .aca-shield { stroke-dasharray: 260; stroke-dashoffset: 260; animation: aca-draw 900ms ease forwards; }
      .aca-fill { animation: aca-fade 500ms ease 700ms both; }
      .aca-tick { stroke-dasharray: 40; stroke-dashoffset: 40; animation: aca-draw 420ms ease 1000ms forwards; }
      .aca-spark { transform-origin: center; transform-box: fill-box; animation: aca-pop 420ms cubic-bezier(0.34,1.56,0.64,1) 1350ms both; }
      .aca-s2 { animation-delay: 1480ms; }
      @keyframes aca-draw { to { stroke-dashoffset: 0; } }
      @keyframes aca-fade { from { opacity: 0; } to { opacity: 1; } }
      ${POP('aca-pop')}
      ${REDUCED('.aca-shield, .aca-fill, .aca-tick, .aca-spark')}
    `}>
      <ellipse cx="75" cy="112" rx="40" ry="5" fill="var(--ff-sunken)" />
      <path className="aca-fill" d="M75 16 L108 28 V56 C108 80 92 96 75 104 C58 96 42 80 42 56 V28 Z" fill="var(--ff-profit-soft, var(--ff-primary-soft))" />
      <path className="aca-shield" d="M75 16 L108 28 V56 C108 80 92 96 75 104 C58 96 42 80 42 56 V28 Z" fill="none" stroke="var(--ff-profit, #079982)" strokeWidth="4" strokeLinejoin="round" />
      <path className="aca-tick" d="M60 60 L71 71 L92 48" fill="none" stroke="var(--ff-profit, #079982)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path className="aca-spark" d="M120 22 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 l6 -2.5 Z" fill="var(--mix-2, #B38400)" />
      <circle className="aca-spark aca-s2" cx="30" cy="34" r="3.5" fill="var(--mix-2, #B38400)" />
    </Svg>
  );
}

/** No activity in the period: chart axes draw, a flat dashed line runs along and a dot pops at its end. */
export function NoDataArt({ className }) {
  return (
    <Svg label="No activity in this period" width={180} height={120} className={className} css={`
      .nda-axis { stroke-dasharray: 220; stroke-dashoffset: 220; animation: nda-draw 700ms ease forwards; }
      .nda-grid { animation: nda-fade 500ms ease 400ms both; }
      .nda-flat { stroke-dasharray: 6 6; clip-path: inset(0 100% 0 0); animation: nda-wipe 900ms ease 700ms forwards; }
      .nda-dot { transform-origin: 148px 86px; animation: nda-pop 480ms cubic-bezier(0.34,1.56,0.64,1) 1550ms both; }
      @keyframes nda-draw { to { stroke-dashoffset: 0; } }
      @keyframes nda-fade { from { opacity: 0; } to { opacity: 1; } }
      @keyframes nda-wipe { to { clip-path: inset(0 0 0 0); } }
      ${POP('nda-pop')}
      ${REDUCED('.nda-axis, .nda-grid, .nda-flat, .nda-dot')}
    `}>
      <ellipse cx="90" cy="112" rx="62" ry="5" fill="var(--ff-sunken)" />
      <rect x="22" y="14" width="140" height="88" rx="12" fill="var(--ff-surface)" stroke="var(--ff-border)" strokeWidth="1.5" />
      <g className="nda-grid" stroke="var(--ff-divider, var(--ff-border))" strokeWidth="1.5" strokeDasharray="3 5">
        <path d="M38 36 H150 M38 56 H150" />
      </g>
      <path className="nda-axis" d="M38 26 V86 H152" fill="none" stroke="var(--ff-border-strong)" strokeWidth="2.5" strokeLinecap="round" />
      <path className="nda-flat" d="M40 86 H148" fill="none" stroke="var(--ff-primary)" strokeWidth="3.5" strokeLinecap="round" />
      <g className="nda-dot">
        <circle cx="148" cy="86" r="6.5" fill="var(--ff-primary)" stroke="var(--ff-surface)" strokeWidth="2.5" />
      </g>
    </Svg>
  );
}

/** Nothing sent: a bell swings once, smaller each way, and comes to rest. */
export function NoMessagesArt({ className }) {
  return (
    <Svg label="Nothing sent yet" width={150} height={120} className={className} css={`
      .nma2-bell { transform-origin: 75px 22px; animation: nma2-swing 1500ms cubic-bezier(0.36,0,0.3,1) 300ms both; }
      .nma2-wave { animation: nma2-fade 900ms ease 500ms both; }
      @keyframes nma2-swing { 0% { transform: rotate(0); } 15% { transform: rotate(16deg); } 35% { transform: rotate(-12deg); } 55% { transform: rotate(7deg); } 75% { transform: rotate(-3deg); } 100% { transform: rotate(0); } }
      @keyframes nma2-fade { 0% { opacity: 0; } 40% { opacity: 1; } 100% { opacity: 0.25; } }
      ${REDUCED('.nma2-bell, .nma2-wave')}
    `}>
      <ellipse cx="75" cy="110" rx="40" ry="5" fill="var(--ff-sunken)" />
      <g className="nma2-wave" fill="none" stroke="var(--ff-primary)" strokeWidth="3" strokeLinecap="round">
        <path d="M34 44 q-8 14 0 28" /><path d="M116 44 q8 14 0 28" />
      </g>
      <g className="nma2-bell">
        <circle cx="75" cy="22" r="5" fill="var(--ff-primary)" />
        <path d="M75 26 C56 26 52 42 52 58 V72 L44 82 H106 L98 72 V58 C98 42 94 26 75 26 Z" fill="var(--ff-surface)" stroke="var(--ff-primary)" strokeWidth="3.5" strokeLinejoin="round" />
        <rect x="60" y="62" width="30" height="4" rx="2" fill="var(--ff-primary-soft)" />
        <circle cx="75" cy="90" r="7" fill="var(--ff-primary)" />
      </g>
    </Svg>
  );
}

/** A service that is not answering: a plug pulls out of its socket and a red mark pops up. */
export function OfflineArt({ className, label = 'A service that is not answering' }) {
  return (
    <Svg label={label} width={180} height={110} className={className} css={`
      .ofa-plug { animation: ofa-pull 900ms cubic-bezier(0.45,0,0.2,1) 300ms both; }
      .ofa-spark { animation: ofa-spark 500ms ease 650ms both; }
      .ofa-badge { transform-origin: 90px 24px; animation: ofa-pop 520ms cubic-bezier(0.34,1.56,0.64,1) 1200ms both; }
      @keyframes ofa-pull { from { transform: translateX(14px); } to { transform: none; } }
      @keyframes ofa-spark { 0% { opacity: 0; } 30% { opacity: 1; } 100% { opacity: 0; } }
      ${POP('ofa-pop')}
      ${REDUCED('.ofa-plug, .ofa-spark, .ofa-badge')}
    `}>
      <ellipse cx="90" cy="102" rx="62" ry="5" fill="var(--ff-sunken)" />
      <path d="M8 66 H40" stroke="var(--ff-border-strong)" strokeWidth="5" strokeLinecap="round" />
      <g className="ofa-plug">
        <rect x="38" y="52" width="30" height="28" rx="7" fill="var(--ff-primary)" />
        <rect x="68" y="57" width="12" height="5" rx="2" fill="var(--ff-text-2)" />
        <rect x="68" y="70" width="12" height="5" rx="2" fill="var(--ff-text-2)" />
      </g>
      <g className="ofa-spark" stroke="var(--mix-2, #B38400)" strokeWidth="2.5" strokeLinecap="round">
        <path d="M92 52 l-4 -7 M96 66 h-8 M92 80 l-4 7" />
      </g>
      <rect x="104" y="46" width="34" height="40" rx="9" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" />
      <rect x="112" y="58" width="5" height="12" rx="2" fill="var(--ff-sunken)" stroke="var(--ff-border-strong)" strokeWidth="1.2" />
      <rect x="124" y="58" width="5" height="12" rx="2" fill="var(--ff-sunken)" stroke="var(--ff-border-strong)" strokeWidth="1.2" />
      <path d="M138 66 H172" stroke="var(--ff-border-strong)" strokeWidth="5" strokeLinecap="round" />
      <g className="ofa-badge">
        <circle cx="90" cy="24" r="13" fill="var(--ff-loss)" stroke="var(--ff-surface)" strokeWidth="3" />
        <rect x="88" y="16" width="4" height="10" rx="2" fill="#fff" />
        <circle cx="90" cy="30.5" r="2.2" fill="#fff" />
      </g>
    </Svg>
  );
}

/** Nothing made yet: a box's flaps open once and a dashed item rises out of it. */
export function EmptyBoxArt({ className, label = 'Nothing here yet' }) {
  return (
    <Svg label={label} width={160} height={124} className={className} css={`
      .eba-box { animation: eba-in 500ms cubic-bezier(0.22,1,0.36,1) both; }
      .eba-fl { transform-origin: 44px 60px; animation: eba-open-l 600ms cubic-bezier(0.34,1.4,0.64,1) 450ms both; }
      .eba-fr { transform-origin: 116px 60px; animation: eba-open-r 600ms cubic-bezier(0.34,1.4,0.64,1) 450ms both; }
      .eba-item { animation: eba-rise 700ms cubic-bezier(0.22,1,0.36,1) 950ms both; }
      .eba-plus { transform-origin: 80px 34px; animation: eba-pop 460ms cubic-bezier(0.34,1.56,0.64,1) 1500ms both; }
      ${IN('eba-in')} ${POP('eba-pop')}
      @keyframes eba-open-l { from { transform: rotate(0); } to { transform: rotate(-38deg); } }
      @keyframes eba-open-r { from { transform: rotate(0); } to { transform: rotate(38deg); } }
      @keyframes eba-rise { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }
      ${REDUCED('.eba-box, .eba-fl, .eba-fr, .eba-item, .eba-plus')}
    `}>
      <ellipse cx="80" cy="116" rx="50" ry="5" fill="var(--ff-sunken)" />
      <g className="eba-item">
        <rect x="60" y="16" width="40" height="36" rx="8" fill="var(--ff-surface)" stroke="var(--ff-primary)" strokeWidth="2" strokeDasharray="5 4" />
      </g>
      <g className="eba-plus">
        <path d="M80 27 V41 M73 34 H87" stroke="var(--ff-primary)" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g className="eba-box">
        <path d="M44 60 H116 V104 a6 6 0 0 1 -6 6 H50 a6 6 0 0 1 -6 -6 Z" fill="var(--ff-primary-soft)" stroke="var(--ff-border-strong)" strokeWidth="2" />
        <rect x="68" y="74" width="24" height="5" rx="2.5" fill="var(--ff-surface)" />
      </g>
      <path className="eba-fl" d="M44 60 L20 66 L22 74 L44 66 Z" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" strokeLinejoin="round" />
      <path className="eba-fr" d="M116 60 L140 66 L138 74 L116 66 Z" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" strokeLinejoin="round" />
    </Svg>
  );
}

/** No ranking yet: three podium steps rise, each with an empty dashed place on top. */
export function PodiumArt({ className }) {
  const step = (x, h, n, cls) => (
    <g className={cls}>
      <rect x={x} y={100 - h} width="38" height={h} rx="5" fill={n === 1 ? 'var(--ff-primary)' : 'var(--ff-primary-soft)'} />
      <text x={x + 19} y={100 - h + 18} textAnchor="middle" fontSize="13" fontWeight="700" fill={n === 1 ? '#fff' : 'var(--ff-on-primary-soft, var(--ff-primary))'} fontFamily="inherit">{n}</text>
      <circle cx={x + 19} cy={100 - h - 14} r="9" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" strokeDasharray="4 3" />
    </g>
  );
  return (
    <Svg label="No ranking yet" width={170} height={118} className={className} css={`
      .poa-s { transform-box: fill-box; transform-origin: 50% 100%; animation: poa-up 600ms cubic-bezier(0.22,1,0.36,1) both; }
      .poa-2 { animation-delay: 150ms; } .poa-3 { animation-delay: 300ms; }
      .poa-star { transform-origin: 85px 18px; animation: poa-pop 480ms cubic-bezier(0.34,1.56,0.64,1) 900ms both; }
      @keyframes poa-up { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
      ${POP('poa-pop')}
      ${REDUCED('.poa-s, .poa-star')}
    `}>
      <ellipse cx="85" cy="108" rx="62" ry="5" fill="var(--ff-sunken)" />
      {step(66, 56, 1, 'poa-s')}
      {step(26, 38, 2, 'poa-s poa-2')}
      {step(106, 26, 3, 'poa-s poa-3')}
      <path className="poa-star" d="M85 8 l3 6.5 l7 1 l-5 5 l1.2 7 l-6.2 -3.3 l-6.2 3.3 l1.2 -7 l-5 -5 l7 -1 Z" fill="var(--mix-2, #B38400)" />
    </Svg>
  );
}

