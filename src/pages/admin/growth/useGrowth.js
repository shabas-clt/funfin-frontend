import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';

/**
 * Growth statistics from GET /dashboard/growth: sign-ups, active users and revenue for the chosen
 * period and the one before it, split by app platform (backend app/api/admin/growth.py).
 *
 * Periods: Daily is today by hour against yesterday at the same time, Weekly and Monthly the last 7
 * and 30 days by day against the ones before, All everything since launch with nothing to compare.
 * The period is shared by Overview and Analytics → Revenue, so switching pages keeps it.
 */

export const PERIODS = [
  { key: 'day', label: 'Daily' },
  { key: 'week', label: 'Weekly' },
  { key: 'month', label: 'Monthly' },
  { key: 'all', label: 'All' },
];

const TEXT = {
  day: { span: 'Today so far', against: 'against yesterday at the same time', chart: 'Today by hour (UTC), drawn over yesterday', vs: 'vs. yesterday', names: ['Today', 'Yesterday'] },
  week: { span: 'Last 7 days', against: 'against the 7 days before', chart: 'Last 7 days, drawn over the 7 days before', vs: 'vs. previous 7 days', names: ['Last 7 days', '7 days before'] },
  month: { span: 'Last 30 days', against: 'against the 30 days before', chart: 'Last 30 days, drawn over the 30 days before', vs: 'vs. previous 30 days', names: ['Last 30 days', '30 days before'] },
  all: { span: 'Since launch', against: '', chart: 'Since launch', vs: '', names: ['Since launch', ''] },
};
export const periodText = (period) => TEXT[period] || TEXT.month;

/** Money shown in rupees, dollars or dirhams; the backend converts at the app's own rates. */
export const CURRENCIES = [
  { key: 'INR', label: '₹' },
  { key: 'USD', label: '$' },
  { key: 'AED', label: 'AED' },
];
export const useCurrency = () => {
  const [currency, setCurrency] = useCachedState('growth:currency', 'USD');
  return [CURRENCIES.some((c) => c.key === currency) ? currency : 'USD', setCurrency];
};

const SYMBOL = { INR: '₹', USD: '$', AED: 'AED\u00a0' };

/** "$1,240", "₹12.4k", "AED 3,120". */
export const moneyIn = (v, currency) => {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  const n = Number(v);
  const sym = SYMBOL[currency] || '';
  const sign = n < 0 ? '\u2212' : '';
  const a = Math.abs(n);
  if (a >= 100000) return `${sign}${sym}${(a / 1000).toFixed(0)}k`;
  if (a >= 10000) return `${sign}${sym}${(a / 1000).toFixed(1)}k`;
  return `${sign}${sym}${a.toLocaleString(undefined, { maximumFractionDigits: a < 100 ? 2 : 0 })}`;
};

export const usePeriod = () => {
  const [period, setPeriod] = useCachedState('growth:period', 'month');
  return [TEXT[period] ? period : 'month', setPeriod];
};

export const fmtDay = (iso, opts = { day: 'numeric', month: 'short' }) => {
  const p = String(iso || '').slice(0, 10).split('-');
  if (p.length !== 3) return iso || '';
  return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-GB', opts);
};

/**
 * Percent change from `was` to `now`. Infinity when something appeared from nothing (shown as
 * "New"), null when there is nothing on either side.
 */
export const change = (now, was) => {
  const a = Number(now) || 0;
  const b = Number(was) || 0;
  if (b > 0) return ((a - b) / b) * 100;
  if (a > 0) return Infinity;
  return null;
};

export const sum = (rows, f) => rows.reduce((n, r) => n + (Number(f(r)) || 0), 0);

export function useGrowth(period, currency = 'USD') {
  const [data, setData] = useCachedState(`growth:${period}:${currency}`, null);
  const [loading, setLoading] = useState(!data);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    api.get('/dashboard/growth', { params: { period, currency } })
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [period, currency, tick, setData]);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  const g = useMemo(() => {
    if (!data?.series) return null;
    const cur = data.currency;
    const rates = data.rates || { USD_TO_INR: 83, USD_TO_AED: 3.67 };
    const fm = (v) => moneyIn(v, cur);
    // A transaction ({ amountUsd, amountInr }) in the chosen currency, the way the backend counts it.
    const txAmount = (tx) => {
      const usd = Number(tx?.amountUsd) || 0;
      const inr = Number(tx?.amountInr) || 0;
      const asUsd = usd || inr / rates.USD_TO_INR;
      if (cur === 'USD') return asUsd;
      if (cur === 'AED') return asUsd * rates.USD_TO_AED;
      return inr || usd * rates.USD_TO_INR;
    };
    const bucket = data.bucket || 'day';
    // A bucket's name: "14:00" for an hour, "5 Dec" for a day, "Week of 1 Dec" for a week.
    const label = (key, long) => {
      if (bucket === 'hour') return `${String(key).slice(11, 13)}:00`;
      if (bucket === 'week') return long ? `Week of ${fmtDay(key)}` : fmtDay(key);
      return long ? fmtDay(key, { weekday: 'short', day: 'numeric', month: 'short' }) : fmtDay(key);
    };
    return {
      ...data,
      usd: cur === 'USD',
      bucket,
      label,
      unit: bucket,
      text: periodText(data.period),
      fm,
      fmTx: (tx) => fm(txAmount(tx)),
      cur: data.series,
      prev: data.previousSeries || [],
    };
  }, [data]);

  // `error` only when there is nothing to show; `stale` when a refresh failed and the last figures
  // stay on screen. `retrying` is any load in flight, for the Try again button; `tries` replays the
  // error picture on each retry.
  return { g, loading: loading && !g, error: error && !g, stale: error && Boolean(g), retrying: loading, tries: tick, reload };
}
