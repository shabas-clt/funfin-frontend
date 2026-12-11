import { useEffect, useRef, useState } from 'react';
import { animate, motion } from 'framer-motion';

/**
 * Motion primitives for the console. Everything here is cheap on purpose: numbers are written
 * straight into the DOM (no React render per frame), graphs only mount once they scroll into view,
 * and the ambient movement in console.css is plain CSS on transform and opacity.
 */

export const EASE = [0.22, 1, 0.36, 1];

/** Parent variants that bring `Rise` children in one after another. */
export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
};
export const rise = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

export function Rise({ className = '', children, ...rest }) {
  return <motion.div variants={rise} className={className} {...rest}>{children}</motion.div>;
}

/**
 * A figure that counts up to `value` on first show and eases to each new value. `format` turns the
 * number into text ("1,284", "$12.4k"). Written into the DOM directly, so it costs no renders.
 */
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString(), className = '' }) {
  const ref = useRef(null);
  const from = useRef(0);
  const target = Number(value);
  // null and undefined mean "no figure" (a dash), not zero.
  const valid = value != null && value !== '' && Number.isFinite(target);
  useEffect(() => {
    if (!valid) return undefined;
    const controls = animate(from.current, target, {
      duration: 1.1,
      ease: EASE,
      onUpdate: (v) => { if (ref.current) ref.current.textContent = format(v); },
    });
    from.current = target;
    return () => controls.stop();
    // format is a render-time helper; a new identity must not restart the count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, valid]);
  if (!valid) return <span className={className}>—</span>;
  return <span ref={ref} className={className}>{format(0)}</span>;
}

const easeOut = (t) => 1 - (1 - t) ** 3;

/** 0 to 1 once after mount: drives gauges, rings and fills that draw themselves in. */
export function useReveal(ms = 1200, delay = 0) {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf;
    const t0 = performance.now() + delay;
    const step = (now) => {
      const k = Math.max(0, Math.min(1, (now - t0) / ms));
      setP(easeOut(k));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ms, delay]);
  return p;
}

/** True once the element has scrolled into view (and stays true). */
export function useSeen(threshold = 0.2) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold]);
  return [ref, seen];
}

/** Mounts its children only once they scroll into view, so their entrance plays when you see it. */
export function InView({ children, minHeight = 120, className = '' }) {
  const [ref, seen] = useSeen();
  return (
    <div ref={ref} className={className} style={seen ? undefined : { minHeight }}>
      {seen ? children : null}
    </div>
  );
}
