/**
 * The picture for "couldn't load your courses": a lesson card whose signal drops out. The play
 * button dims, the signal arcs fade one by one, a slash strikes through them and a red mark pops
 * up. It plays through and rests (it does not loop), and stays still for people who ask for less
 * motion. Colours are the console's roles, so it follows light and dark.
 */
export default function CoursesErrorArt({ className = '' }) {
  return (
    <svg viewBox="0 0 200 140" width="200" height="140" role="img" aria-label="A course that could not be loaded" className={className}>
      <style>{`
        .cea-card { animation: cea-settle 900ms cubic-bezier(0.22, 1, 0.36, 1) both; transform-origin: 100px 90px; }
        .cea-play { animation: cea-dim 600ms ease 900ms both; }
        .cea-line { animation: cea-dim 600ms ease 1000ms both; }
        .cea-arc { fill: none; stroke: var(--ff-primary); stroke-width: 4; stroke-linecap: round; }
        .cea-a3 { animation: cea-out 380ms ease 700ms both; }
        .cea-a2 { animation: cea-out 380ms ease 1000ms both; }
        .cea-a1 { animation: cea-out 380ms ease 1300ms both; }
        .cea-slash { stroke: var(--ff-loss); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 44; stroke-dashoffset: 44; animation: cea-draw 420ms ease 1500ms forwards; }
        .cea-badge { transform-origin: 150px 98px; animation: cea-pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) 1850ms both; }
        @keyframes cea-settle { from { opacity: 0; transform: translateY(10px) rotate(-3deg); } to { opacity: 1; transform: none; } }
        @keyframes cea-dim { to { opacity: 0.28; } }
        @keyframes cea-out { to { opacity: 0.16; } }
        @keyframes cea-draw { to { stroke-dashoffset: 0; } }
        @keyframes cea-pop { from { opacity: 0; transform: scale(0.2); } to { opacity: 1; transform: scale(1); } }
        @media (prefers-reduced-motion: reduce) {
          .cea-card, .cea-play, .cea-line, .cea-a1, .cea-a2, .cea-a3, .cea-slash, .cea-badge { animation-duration: 1ms; animation-delay: 0ms; }
        }
      `}</style>

      {/* soft ground */}
      <ellipse cx="100" cy="128" rx="62" ry="6" fill="var(--ff-sunken)" />

      {/* the lesson card: a video frame over two lines of text */}
      <g className="cea-card">
        <rect x="42" y="42" width="116" height="82" rx="12" fill="var(--ff-surface)" stroke="var(--ff-border-strong)" strokeWidth="2" />
        <rect x="52" y="52" width="96" height="42" rx="7" fill="var(--ff-primary-soft)" />
        <g className="cea-play">
          <circle cx="100" cy="73" r="12" fill="var(--ff-primary)" />
          <path d="M96.5 67.5 L106 73 L96.5 78.5 Z" fill="#fff" />
        </g>
        <rect className="cea-line" x="52" y="102" width="58" height="5" rx="2.5" fill="var(--ff-border-strong)" />
        <rect className="cea-line" x="52" y="112" width="36" height="5" rx="2.5" fill="var(--ff-border)" />
      </g>

      {/* the signal above it, dropping out arc by arc, then struck through */}
      <g>
        <path className="cea-arc cea-a3" d="M72 26 A40 40 0 0 1 128 26" />
        <path className="cea-arc cea-a2" d="M81 34 A27 27 0 0 1 119 34" />
        <circle cx="100" cy="38" r="3.5" fill="var(--ff-primary)" className="cea-a1" />
        <path className="cea-slash" d="M84 10 L116 42" />
      </g>

      {/* the mark that says something went wrong */}
      <g className="cea-badge">
        <circle cx="150" cy="98" r="15" fill="var(--ff-loss)" stroke="var(--ff-surface)" strokeWidth="3" />
        <rect x="148" y="89" width="4" height="11" rx="2" fill="#fff" />
        <circle cx="150" cy="105" r="2.3" fill="#fff" />
      </g>
    </svg>
  );
}
