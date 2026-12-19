import { useEffect, useRef } from 'react';

/**
 * The console's backdrop: a quiet market terrain. Five layered area-chart outlines drift slowly across
 * the lower part of the page, the way a stacked chart looks when you zoom far out, with faint chart
 * gridlines and one thin price line travelling over them. Faint line-art of what FunFin is about
 * drifts in front: open books, a graduation cap and lesson cards for courses, monochrome candle
 * clusters for trading, and the app's own FunCoin mark rising slowly. It says "markets" without competing with
 * the content: everything is ink and sapphire at low contrast (DESIGN.md §5 keeps green and red for
 * real up/down data, so they never appear here) apart from the FunCoins, which carry the reward gold
 * the way the app does. Cards sit on top of it, opaque.
 *
 * One 2D canvas, drawn at reduced resolution and at most 30 frames a second, paused while the tab is
 * hidden, and drawn once (no motion) for people who ask the system to reduce motion. Light and dark
 * are two palettes of the same scene; a theme switch repaints immediately.
 */

const PALETTE = {
  light: {
    canvas: '#F6F8FC',
    grid: 'rgba(25, 34, 47, 0.045)',
    // back to front: palest first
    layers: ['#EEF4FB', '#E8F0F9', '#E3EDF8', '#DDE8F5', '#E9EEF4'],
    edge: 'rgba(0, 84, 148, 0.10)',
    line: 'rgba(0, 84, 148, 0.28)',
    dot: 'rgba(0, 84, 148, 0.55)',
    // line-art glyphs (courses, candles): sapphire ink, faint
    glyph: 'rgba(0, 84, 148, 0.16)',
    glyphFill: 'rgba(0, 84, 148, 0.07)',
    // FunCoin: the app's own mark, kept faint
    coinAlpha: 0.5,
  },
  dark: {
    canvas: '#06101D',
    grid: 'rgba(248, 250, 253, 0.035)',
    layers: ['#0A1626', '#0D1B2E', '#102035', '#13253C', '#0E1A2C'],
    edge: 'rgba(151, 200, 252, 0.11)',
    line: 'rgba(151, 200, 252, 0.3)',
    dot: 'rgba(151, 200, 252, 0.5)',
    glyph: 'rgba(151, 200, 252, 0.16)',
    glyphFill: 'rgba(151, 200, 252, 0.06)',
    coinAlpha: 0.6,
  },
};

// Each layer: where its baseline sits (share of height), how tall its swell is, and three slow waves.
const LAYERS = [
  { base: 0.56, amp: 0.09, f: [1.3, 2.9, 5.1], s: [0.020, -0.013, 0.031], p: 0.4 },
  { base: 0.64, amp: 0.08, f: [1.7, 3.6, 6.2], s: [-0.016, 0.024, -0.019], p: 1.7 },
  { base: 0.72, amp: 0.07, f: [2.1, 4.4, 7.3], s: [0.022, -0.017, 0.027], p: 2.9 },
  { base: 0.80, amp: 0.06, f: [1.5, 3.1, 8.1], s: [-0.018, 0.021, -0.025], p: 4.2 },
  { base: 0.89, amp: 0.045, f: [2.6, 5.3, 9.4], s: [0.015, -0.026, 0.020], p: 5.5 },
];

const FPS = 30;
// The Ink design (styles/ink.css) hides this canvas, so there it is drawn once, without glyphs.
const STILL = typeof document !== 'undefined' && document.documentElement.dataset.design === 'ink';
const SCALE = 0.6; // render below CSS resolution; the shapes are soft, so it stretches cleanly

const isDark = () => document.documentElement.classList.contains('dark');

function wave(x, t, l) {
  return 0.6 * Math.sin(x * l.f[0] + t * l.s[0] * 60 + l.p)
    + 0.28 * Math.sin(x * l.f[1] + t * l.s[1] * 60 + l.p * 2)
    + 0.12 * Math.sin(x * l.f[2] + t * l.s[2] * 60 + l.p * 3);
}

// A price-like line: several incommensurate waves, scrolling left over time.
function price(x, t) {
  const u = x * 6.2 + t * 0.09;
  return 0.42 * Math.sin(u * 0.9) + 0.24 * Math.sin(u * 2.3 + 1.1) + 0.14 * Math.sin(u * 5.7 + 2.4) + 0.08 * Math.sin(u * 11.3 + 0.7);
}


// ── Line-art glyphs: what FunFin is about, drifting faintly over the terrain ─────────────────────
// Courses (an open book, a graduation cap, a lesson card), trading (a cluster of
// monochrome candles: hollow is up, filled is down, the print-chart convention, so no green or red)
// and FunCoins (rising slowly, like coins being earned). Laid out once from a seeded random, so the
// arrangement is stable between frames and visits.
const KINDS = ['book', 'candles', 'coin', 'cap', 'lesson', 'candles', 'coin', 'book'];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function layoutGlyphs(w, h, unit) {
  const rand = rng(20261210);
  const count = Math.max(8, Math.min(14, Math.round((w * h) / (unit * unit * 9000))));
  const out = [];
  for (let i = 0; i < count; i++) {
    const kind = KINDS[i % KINDS.length];
    out.push({
      kind,
      x: rand() * w,
      y: h * (0.08 + rand() * 0.84),
      size: unit * (kind === 'coin' ? 30 + rand() * 10 : 56 + rand() * 28),
      vx: unit * (kind === 'coin' ? 0 : (rand() < 0.5 ? -1 : 1) * (2 + rand() * 3)),
      vy: kind === 'coin' ? -unit * (5 + rand() * 4) : 0,
      bob: rand() * Math.PI * 2,
      tilt: (rand() - 0.5) * 0.3,
      seed: rand(),
    });
  }
  return out;
}

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const DRAW = {
  book(ctx, s, pal) {
    // an open book: two pages meeting at a spine, a few text lines
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.28);
    ctx.quadraticCurveTo(-s * 0.25, -s * 0.38, -s * 0.5, -s * 0.3);
    ctx.lineTo(-s * 0.5, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.25, s * 0.22, 0, s * 0.32);
    ctx.quadraticCurveTo(s * 0.25, s * 0.22, s * 0.5, s * 0.3);
    ctx.lineTo(s * 0.5, -s * 0.3);
    ctx.quadraticCurveTo(s * 0.25, -s * 0.38, 0, -s * 0.28);
    ctx.closePath();
    ctx.fillStyle = pal.glyphFill;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.28);
    ctx.lineTo(0, s * 0.32);
    for (let k = 0; k < 3; k++) {
      const y = -s * 0.14 + k * s * 0.12;
      ctx.moveTo(-s * 0.4, y); ctx.lineTo(-s * 0.1, y + s * 0.02);
      ctx.moveTo(s * 0.1, y + s * 0.02); ctx.lineTo(s * 0.4, y);
    }
    ctx.stroke();
  },
  cap(ctx, s, pal) {
    // a graduation cap: the board, the crown, a tassel
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.3);
    ctx.lineTo(s * 0.5, -s * 0.08);
    ctx.lineTo(0, s * 0.14);
    ctx.lineTo(-s * 0.5, -s * 0.08);
    ctx.closePath();
    ctx.fillStyle = pal.glyphFill;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, s * 0.02);
    ctx.lineTo(-s * 0.28, s * 0.24);
    ctx.quadraticCurveTo(0, s * 0.38, s * 0.28, s * 0.24);
    ctx.lineTo(s * 0.28, s * 0.02);
    ctx.moveTo(s * 0.42, -s * 0.05);
    ctx.lineTo(s * 0.42, s * 0.22);
    ctx.stroke();
  },
  lesson(ctx, s, pal) {
    // a lesson card: rounded frame, play mark, progress track along the bottom
    roundRect(ctx, -s * 0.5, -s * 0.34, s, s * 0.68, s * 0.1);
    ctx.fillStyle = pal.glyphFill;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, -s * 0.14);
    ctx.lineTo(s * 0.14, 0);
    ctx.lineTo(-s * 0.08, s * 0.14);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.38, s * 0.24);
    ctx.lineTo(s * 0.38, s * 0.24);
    ctx.stroke();
  },
  candles(ctx, s, pal, t, g) {
    // five monochrome candles; bodies breathe a little
    const n = 5;
    const gap = s / n;
    const rand = rng(Math.round(g.seed * 1e6));
    let level = 0;
    for (let k = 0; k < n; k++) {
      const up = rand() > 0.42;
      const body = s * (0.14 + rand() * 0.18) * (1 + 0.08 * Math.sin(t * 0.8 + k + g.bob));
      const wick = body + s * (0.08 + rand() * 0.1);
      level += up ? -s * 0.06 : s * 0.05;
      const x = -s / 2 + gap * (k + 0.5);
      ctx.beginPath();
      ctx.moveTo(x, level - wick / 2);
      ctx.lineTo(x, level + wick / 2);
      ctx.stroke();
      const bw = gap * 0.5;
      if (up) {
        ctx.strokeRect(x - bw / 2, level - body / 2, bw, body);
      } else {
        ctx.fillStyle = pal.glyph;
        ctx.fillRect(x - bw / 2, level - body / 2, bw, body);
      }
    }
  },
  coin(ctx, s, pal, t, g, img) {
    // The app's own FunCoin mark (assets/images/fun_coin_logo.webp, copied to
    // public/branding/funcoin.webp), drawn close to its natural size so it stays sharp.
    if (!img?.complete || !img.naturalWidth) return;
    const h = s;
    const w = h * (img.naturalWidth / img.naturalHeight);
    ctx.globalAlpha *= pal.coinAlpha;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  },
};

function drawGlyphs(ctx, w, h, t, pal, glyphs, unit, coinImg) {
  ctx.save();
  ctx.lineWidth = Math.max(1, unit * 1.4);
  ctx.lineJoin = 'round';
  for (const g of glyphs) {
    const span = w + g.size * 2;
    let x = ((g.x + g.vx * t) % span + span) % span - g.size;
    let y = g.y + Math.sin(t * 0.35 + g.bob) * g.size * 0.12;
    let alpha = 1;
    if (g.kind === 'coin') {
      // rise, fade in at the bottom and out near the top, and come round again
      const travel = h + g.size * 2;
      const yy = (((g.y + g.vy * t) % travel) + travel) % travel;
      y = yy - g.size;
      x = g.x + Math.sin(t * 0.5 + g.bob) * g.size * 0.4;
      const k = yy / travel;
      alpha = Math.min(1, k * 4, (1 - k) * 4);
    }
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(g.tilt + Math.sin(t * 0.2 + g.bob) * 0.05);
    ctx.strokeStyle = pal.glyph;
    DRAW[g.kind](ctx, g.size, pal, t, g, coinImg);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.restore();
}

function draw(ctx, w, h, t, pal, glyphs, unit, coinImg) {
  ctx.fillStyle = pal.canvas;
  ctx.fillRect(0, 0, w, h);

  // Chart gridlines: horizontal only, like a price axis.
  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  const gap = Math.max(36, Math.round(h / 14));
  ctx.beginPath();
  for (let y = gap; y < h; y += gap) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  // Terrain layers, back to front.
  const step = Math.max(4, Math.round(w / 160));
  LAYERS.forEach((l, i) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) {
      const nx = x / w;
      ctx.lineTo(x, h * (l.base - l.amp * wave(nx, t, l)));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = pal.layers[i];
    ctx.fill();
    // lit top edge
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const nx = x / w;
      const y = h * (l.base - l.amp * wave(nx, t, l));
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = pal.edge;
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  if (glyphs.length) drawGlyphs(ctx, w, h, t, pal, glyphs, unit, coinImg);

  // The price line, above the terrain, with a dot on its latest value at the right edge.
  const mid = h * 0.42;
  const amp = h * 0.07;
  ctx.beginPath();
  let lastY = mid;
  for (let x = 0; x <= w; x += step) {
    const y = mid - amp * price(x / w, t);
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    lastY = y;
  }
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  ctx.fillStyle = pal.dot;
  ctx.beginPath();
  ctx.arc(w - 3, lastY, 2.2 + pulse * 1.2, 0, Math.PI * 2);
  ctx.fill();
}

export default function MarketBackdrop({ showGlyphs = true }) {
  const ref = useRef(null);
  const glyphsOn = useRef(showGlyphs);
  useEffect(() => { glyphsOn.current = showGlyphs; }, [showGlyphs]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let pal = PALETTE[isDark() ? 'dark' : 'light'];
    let raf = 0;
    let last = 0;
    let glyphs = [];
    let unit = 1;
    const t0 = performance.now();

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      unit = dpr * SCALE; // one CSS pixel, in canvas pixels
      canvas.width = Math.round(window.innerWidth * unit);
      canvas.height = Math.round(window.innerHeight * unit);
      glyphs = layoutGlyphs(canvas.width, canvas.height, unit);
    };
    const coinImg = new Image();
    coinImg.src = '/branding/funcoin.webp';
    // Glyphs only where there is room for them (the home screen); working pages keep the quiet terrain.
    const paint = (now) => draw(ctx, canvas.width, canvas.height, (now - t0) / 1000, pal, !STILL && glyphsOn.current ? glyphs : [], unit, coinImg);

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      last = now;
      paint(now);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      if (STILL || reduce.matches || document.hidden) {
        paint(performance.now());
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    size();
    start();

    const onResize = () => { size(); paint(performance.now()); };
    const onVisibility = () => start();
    const themeWatch = new MutationObserver(() => {
      pal = PALETTE[isDark() ? 'dark' : 'light'];
      paint(performance.now());
    });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    reduce.addEventListener?.('change', start);
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      reduce.removeEventListener?.('change', start);
      themeWatch.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-full w-full" />;
}
