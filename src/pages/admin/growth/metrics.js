import { C, num } from '../analytics/kit';

/**
 * The figures that open in Explore (Explore.jsx), read from GET /dashboard/growth.
 *
 * row(r) gives one hour, day or week of the series and win(w) the whole period, both as
 * { android, ios, web, unknown, total }. `additive` figures stack by app (revenue, sign-ups);
 * ratios do not (average order), and active and paying users overlap when one person uses two apps,
 * so their total is not the sum of the apps.
 */

const withTotal = (byApp, total) => ({ ...byApp, total });
const ratio = (top, bottom) => {
  const out = {};
  ['android', 'ios', 'web', 'unknown', 'total'].forEach((k) => { out[k] = bottom[k] ? top[k] / bottom[k] : 0; });
  return out;
};
const orders = (x) => withTotal(x.ordersByApp || {}, x.orders);
const payers = (x) => withTotal(x.payersByApp || {}, x.payers);

export const METRICS = {
  revenue: {
    title: 'Revenue', money: true, additive: true, products: true,
    about: 'Paid purchases across courses, FunCoin packs and Pro signals, by the app they were paid in.',
    row: (r) => r.revenue, win: (w) => w.revenue,
  },
  signups: {
    title: 'New users', additive: true,
    about: 'App accounts created, by the app they signed up on.',
    row: (r) => r.signups, win: (w) => w.signups,
  },
  active: {
    title: 'Active users', overlap: true,
    about: 'Different people who used the app. The period total counts each person once; each row counts the people active in it.',
    row: (r) => r.active, win: (w) => w.active,
  },
  payers: {
    title: 'Paying users', overlap: true,
    about: 'Different people who paid. The period total counts each person once.',
    row: payers, win: payers,
  },
  orders: {
    title: 'Orders', additive: true,
    about: 'Paid purchases, counted one by one.',
    row: orders, win: orders,
  },
  aov: {
    title: 'Average order', money: true, ratio: true,
    about: 'Revenue divided by orders.',
    row: (r) => ratio(r.revenue, orders(r)), win: (w) => ratio(w.revenue, orders(w)),
  },
  arppu: {
    title: 'Revenue per paying user', money: true, ratio: true,
    about: 'Revenue divided by the people who paid.',
    row: (r) => ratio(r.revenue, payers(r)), win: (w) => ratio(w.revenue, payers(w)),
  },
  refunds: {
    title: 'Refunds', additive: true, invert: true,
    about: 'Purchases refunded or revoked by the store, on the day of the refund. A rise is bad.',
    row: (r) => withTotal(r.refundsByApp || {}, r.refunds), win: (w) => withTotal(w.refundsByApp || {}, w.refunds),
  },
};

export const METRIC_KEYS = Object.keys(METRICS);

export const PRODUCT_KEYS = () => [
  { key: 'course', label: 'Courses', color: C.sapphire },
  { key: 'funcoin', label: 'FunCoin packs', color: C.teal },
  { key: 'signal', label: 'Pro signals', color: C.violet },
].map((p) => ({ ...p, color: () => p.color }));

export const formatFor = (metric, g) => (metric.money ? g.fm : metric.ratio ? (v) => (v < 10 ? v.toFixed(1) : num(v)) : num);

/** Where a figure opens: /admin/dashboard/explore/revenue?app=android&view=app&period=day. */
export const exploreTo = (metric, { app, view, period } = {}) => {
  const q = new URLSearchParams();
  if (app) q.set('app', app);
  if (view) q.set('view', view);
  if (period) q.set('period', period);
  const s = q.toString();
  return `/admin/dashboard/explore/${metric}${s ? `?${s}` : ''}`;
};
