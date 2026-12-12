import { createPortal } from 'react-dom';

/**
 * A background of its own for each launcher trial design. Rendered into <body> behind the page
 * (ConsoleLayout's content sits at z-index 1), so a page transition's transform never moves it.
 * `market` keeps ConsoleLayout's animated market canvas and only adds light over it; every other
 * kind paints the canvas colour first and hides the market canvas.
 *
 * Each kind is drawn twice: a light version from DESIGN.md roles, and a dark version tuned for the
 * night page (lifted to #0B1729 here). On night, sapphire-700 lines vanish, so dark lines use sapphire-300
 * (#97C8FC) at low alpha, and colour fields use deep sapphire (#0D3A66, #12345A) instead of the
 * pale soft tint, all kept low so nothing glares. Static; sapphire the only hue.
 */

// Line and field colours as "h s% l%" triplets from console.css (--bd-*), so a trial theme can
// re-colour every backdrop: sky = night lines, deep = night fields, sap = day lines.
const SKY = '--bd-sky';
const DEEP = '--bd-deep';
const SAP = '--bd-sap';
const rgba = (v, a) => `hsl(var(${v}) / ${a})`;
const fade = (shape = 'ellipse 70% 60% at 50% 45%') => ({
  WebkitMaskImage: `radial-gradient(${shape}, #000 35%, transparent 100%)`,
  maskImage: `radial-gradient(${shape}, #000 35%, transparent 100%)`,
});
const Layer = ({ style, className = '', children }) => <div className={`absolute inset-0 ${className}`} style={style}>{children}</div>;
/** Light-only and dark-only layers. */
const L = (props) => <Layer {...props} className={`dark:hidden ${props.className || ''}`} />;
const D = (props) => <Layer {...props} className={`hidden dark:block ${props.className || ''}`} />;
// Night home page sits a step above the console's #06101D: near-black behind bright text tires the eyes.
const Canvas = () => <Layer className="bg-[var(--ff-canvas)] dark:bg-[var(--bd-night)]" />;
// A deep vignette for night: the edges sink, the middle stays lit.
const Vignette = ({ at = '50% 45%' }) => <D style={{ background: `radial-gradient(ellipse 75% 70% at ${at}, transparent 45%, rgba(3,8,18,0.3) 100%)` }} />;

function Contours({ dark }) {
  return (
    <svg className="h-full w-full" viewBox="0 0 600 600" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M300 ${80 + i * 22} C${430 - i * 4} ${90 + i * 20} ${520 - i * 14} ${200 + i * 8} ${500 - i * 16} ${300} S${380 - i * 2} ${520 - i * 22} 300 ${520 - i * 20} S${100 + i * 14} ${420 - i * 10} ${110 + i * 16} 300 S${190 + i * 8} ${80 + i * 22} 300 ${80 + i * 22} Z`} fill="none" stroke={dark ? 'hsl(var(--bd-sky))' : 'hsl(var(--bd-sap))'} strokeOpacity={dark ? 0.05 + i * 0.012 : 0.05 + i * 0.012} strokeWidth="1.4" />
      ))}
    </svg>
  );
}
const ContourPair = ({ dark }) => (
  <div className={dark ? 'hidden dark:block' : 'dark:hidden'}>
    <div className="absolute -right-[10%] -top-[20%] h-[120%] w-[80%]"><Contours dark={dark} /></div>
    <div className="absolute -bottom-[30%] -left-[20%] h-[80%] w-[60%] rotate-180 opacity-70"><Contours dark={dark} /></div>
  </div>
);

/**
 * A stage for the Outline design: a perspective floor grid that the tiles stand on, its lines
 * running to a vanishing point above the page and fading out towards the horizon, with a soft
 * spotlight from the top. `dark` picks the night strokes.
 */
function StageFloor({ dark }) {
  const c = dark ? 'hsl(var(--bd-sky))' : 'hsl(var(--bd-sap))';
  const a = dark ? 0.16 : 0.2;
  const vx = 720;
  const vy = -260; // vanishing point, above the floor
  const rays = Array.from({ length: 25 }, (_, i) => -1200 + i * 160);
  // Horizontal lines bunch towards the horizon: y = 400 * t^2 for even steps of t.
  const rows = Array.from({ length: 12 }, (_, i) => 400 * ((i + 1) / 12) ** 2);
  return (
    <svg className={`absolute inset-x-0 bottom-0 h-[52%] w-full ${dark ? 'hidden dark:block' : 'dark:hidden'}`} viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true" style={{ WebkitMaskImage: 'linear-gradient(to top, #000 30%, transparent 100%)', maskImage: 'linear-gradient(to top, #000 30%, transparent 100%)' }}>
      <g stroke={c} strokeOpacity={a} strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none">
        {rays.map((x) => {
          // Clip each ray to the floor (y 0..400) by intersecting the line to the vanishing point.
          const t0 = (0 - vy) / (400 - vy);
          return <path key={x} d={`M${vx + (x - vx) * t0} 0 L${x} 400`} vectorEffect="non-scaling-stroke" />;
        })}
        {rows.map((y) => <path key={y} d={`M0 ${y} H1440`} vectorEffect="non-scaling-stroke" />)}
      </g>
    </svg>
  );
}


const KINDS = {
  // Market canvas kept, with light behind the tiles (a deep pool of sapphire on night).
  market: () => (
    <>
      <L style={{ background: 'radial-gradient(ellipse 55% 45% at 50% 52%, rgba(227,241,255,0.9), transparent 70%)' }} />
      <D style={{ background: `radial-gradient(ellipse 55% 45% at 50% 52%, ${rgba(DEEP, 0.55)}, transparent 72%)` }} />
      <Vignette at="50% 52%" />
    </>
  ),
  // Two broad colour fields in opposite corners; on night they deepen into sapphire pools.
  softFields: () => (
    <>
      <Canvas />
      <L style={{ background: `radial-gradient(40% 50% at 12% 18%, ${rgba(SAP, 0.1)}, transparent 70%), radial-gradient(45% 55% at 90% 85%, rgba(75,144,213,0.14), transparent 70%)` }} />
      <D style={{ background: `radial-gradient(42% 52% at 10% 15%, ${rgba(DEEP, 0.55)}, transparent 70%), radial-gradient(48% 58% at 92% 88%, rgba(40,111,177,0.2), transparent 70%)` }} />
      <Vignette />
    </>
  ),
  // Stage: a spotlight from above and a perspective floor grid the tiles stand on.
  blueprint: () => (
    <>
      <Canvas />
      <L style={{ background: `radial-gradient(ellipse 45% 60% at 50% 0%, ${rgba(SAP, 0.1)}, transparent 70%)` }} />
      <D style={{ background: `radial-gradient(ellipse 45% 60% at 50% 0%, ${rgba(SKY, 0.08)}, transparent 70%)` }} />
      <L style={{ background: `linear-gradient(180deg, transparent 48%, ${rgba(SAP, 0.05)} 100%)` }} />
      <D style={{ background: `linear-gradient(180deg, transparent 48%, ${rgba(DEEP, 0.45)} 100%)` }} />
      <StageFloor />
      <StageFloor dark />
    </>
  ),
  // Desk: faint diagonal grain and a vignette around the board.
  desk: () => (
    <>
      <Canvas />
      <L style={{ backgroundImage: 'repeating-linear-gradient(135deg, rgba(219,222,227,0.3) 0 1px, transparent 1px 14px)' }} />
      <L style={{ background: `radial-gradient(ellipse 70% 60% at 50% 55%, transparent 40%, ${rgba(SAP, 0.07)} 100%)` }} />
      <D style={{ backgroundImage: `repeating-linear-gradient(135deg, ${rgba(SKY, 0.025)} 0 1px, transparent 1px 14px)` }} />
      <D style={{ background: `radial-gradient(ellipse 55% 45% at 50% 55%, ${rgba(DEEP, 0.5)}, transparent 70%)` }} />
      <Vignette at="50% 55%" />
    </>
  ),
  // Rings spreading out from the search box.
  rings: () => (
    <>
      <Canvas />
      <L style={{ background: `repeating-radial-gradient(circle at 50% 38%, transparent 0 58px, ${rgba(SAP, 0.09)} 58px 59px)`, ...fade('circle 520px at 50% 38%') }} />
      <D style={{ background: `radial-gradient(circle 260px at 50% 38%, ${rgba(DEEP, 0.6)}, transparent 75%)` }} />
      <D style={{ background: `repeating-radial-gradient(circle at 50% 38%, transparent 0 58px, ${rgba(SKY, 0.08)} 58px 59px)`, ...fade('circle 560px at 50% 38%') }} />
    </>
  ),
  // Sapphire at the top, easing into the canvas under the band; a horizon line on night.
  deepTop: () => (
    <>
      <Canvas />
      <L style={{ background: `linear-gradient(180deg, ${rgba(SAP, 0.22)} 0%, ${rgba(SAP, 0.08)} 34%, transparent 62%)` }} />
      <D style={{ background: `linear-gradient(180deg, rgba(20,80,140,0.4) 0%, ${rgba(DEEP, 0.35)} 32%, transparent 64%)` }} />
      <D style={{ background: `radial-gradient(ellipse 50% 30% at 50% 0%, ${rgba(SKY, 0.06)}, transparent 70%)` }} />
    </>
  ),
  // Topographic contour rings off two corners.
  contours: () => (
    <>
      <Canvas />
      <D style={{ background: `radial-gradient(ellipse 50% 45% at 80% 20%, ${rgba(DEEP, 0.45)}, transparent 70%)` }} />
      <ContourPair />
      <ContourPair dark />
    </>
  ),
};

export default function LauncherBackdrop({ kind }) {
  const Kind = KINDS[kind];
  if (!Kind || typeof document === 'undefined') return null;
  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <Kind />
    </div>,
    document.body,
  );
}
