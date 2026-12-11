/**
 * DESIGN.md role colours as plain hex, for charts that draw on a canvas (lightweight-charts,
 * chart.js) and so cannot read CSS variables. Keep in step with console.css.
 */
const LIGHT = {
  surface: '#ffffff', text2: '#505862', text3: '#666c75', divider: '#ecf0f4', borderStrong: '#c0c4ca',
  series1: '#005494', series2: '#b38400', profit: '#079982', loss: '#f2575c',
};
const DARK = {
  surface: '#0f1a28', text2: '#c0c4ca', text3: '#a2a8ae', divider: '#1d2835', borderStrong: '#353f4a',
  series1: '#97c8fc', series2: '#fec400', profit: '#52b8a2', loss: '#ff8280',
};

export const roleColors = (isDark) => (isDark ? DARK : LIGHT);

/** `#rrggbb` at an alpha, as rgba(). */
export const withAlpha = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
