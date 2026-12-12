import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * The FunFin boot screen, played once when a staff member signs in: midnight graph paper, a ghost
 * FUNFIN wordmark, a run of candles rising into the logo, a counter and rotating words, then two
 * curtains part onto the console underneath.
 *
 *   const boot = useBoot();  boot.play();  navigate(home);
 *
 * It never blocks: the route changes underneath straight away, the counter is held at 92% until a
 * minimum time has passed, and whatever happens the overlay is gone SAFETY ms after it started.
 */

const MIN_MS = 1900; // shortest time on screen before the curtains part
const PART_MS = 950; // the curtains' slide (console.css .ff-boot-cur)
const SAFETY_MS = 4500;
const WORDS = ['Courses', 'FunCoins', 'Markets', 'Rewards'];
const CANDLES = [22, 34, 28, 46, 40, 58, 52, 70, 64, 82, 76, 96];

const BootContext = createContext({ play: () => {} });

export const useBoot = () => useContext(BootContext);

function BootOverlay({ done, onGone }) {
  const root = useRef(null);
  const count = useRef(null);
  const live = useRef(done);
  useEffect(() => { live.current = done; });

  // One rAF loop eases the shown progress toward its target; the counter slams to 100 on exit.
  useEffect(() => {
    const t0 = performance.now();
    let shown = 0;
    let raf;
    const loop = () => {
      const t = Math.min(1, (performance.now() - t0) / MIN_MS);
      const target = live.current ? 1 : Math.min(1 - (1 - t) ** 3, 0.92);
      shown += (target - shown) * (live.current ? 0.4 : 0.12);
      if (target - shown < 0.002) shown = target;
      if (root.current) root.current.style.setProperty('--p', shown.toFixed(4));
      if (count.current) count.current.textContent = String(Math.round(shown * 100)).padStart(3, '0');
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!done) return undefined;
    const id = setTimeout(onGone, PART_MS + 80);
    return () => clearTimeout(id);
  }, [done, onGone]);

  return createPortal(
    <div ref={root} className={`ff-boot${done ? ' done' : ''}`} role="status" aria-live="polite" aria-label="Loading the FunFin console">
      <div className="ff-boot-cur l" />
      <div className="ff-boot-cur r" />
      <div className="ff-boot-ui" aria-hidden="true">
        <p className="ff-boot-ghost">FUNFIN</p>
        <div className="ff-boot-candles">
          {CANDLES.map((h, i) => (
            <i
              key={i}
              style={{
                height: `${h}%`,
                background: i % 4 === 2 ? 'rgba(255, 59, 105, 0.75)' : 'rgba(16, 185, 129, 0.8)',
                animationDelay: `${120 + i * 70}ms, 1500ms`,
              }}
            />
          ))}
        </div>
        <img className="ff-boot-logo" src="/branding/wordmark-light.png" alt="" draggable="false" />
        <p className="ff-boot-tag">Learn finance. Play the markets.</p>
        <p className="ff-boot-count"><b ref={count} style={{ fontWeight: 'inherit' }}>000</b><small>%</small></p>
        <div className="ff-boot-words">
          <div>{[...WORDS, WORDS[0]].map((w, i) => <span key={i}>{w}</span>)}</div>
        </div>
        <div className="ff-boot-prog"><i /></div>
      </div>
    </div>,
    document.body,
  );
}

export function BootProvider({ children }) {
  const [boot, setBoot] = useState(null); // { id, done }
  const timers = useRef([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const play = useCallback(() => {
    clear();
    const id = Date.now();
    setBoot({ id, done: false });
    timers.current.push(setTimeout(() => setBoot((b) => (b && b.id === id ? { ...b, done: true } : b)), MIN_MS));
    timers.current.push(setTimeout(() => setBoot((b) => (b && b.id === id ? null : b)), SAFETY_MS));
  }, []);

  const gone = useCallback(() => setBoot(null), []);

  useEffect(() => clear, []);

  return (
    <BootContext.Provider value={{ play }}>
      {children}
      {boot && <BootOverlay key={boot.id} done={boot.done} onGone={gone} />}
    </BootContext.Provider>
  );
}
