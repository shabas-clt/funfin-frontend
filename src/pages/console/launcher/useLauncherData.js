import { useEffect, useMemo, useState } from 'react';
import { api } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { useCachedState } from '@/lib/pageCache';
import { ROLE_LABELS, departmentsFor } from '@/constants/departments';
import { changeOf } from '@/pages/admin/analytics/kit';

/**
 * Everything the Teams home screen shows, in one shape every layout can read: the greeting, the
 * day's key figures (with a real series where there is one) and the role's teams with the figure
 * each team watches. Endpoints that already exist; a failed one leaves a dash.
 *
 * Each windowed figure also carries `change` against the period just before it ({ by, pct }, see
 * changeOf in the analytics kit): the daily series is fetched for twice the period, the older
 * half is the previous period and the newer half is drawn.
 */

const greetingFor = (d) => {
  const h = d.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

export const money = (v, usd) => {
  if (!Number.isFinite(v)) return '—';
  const sym = usd ? '$' : '₹';
  if (v >= 100000) return `${sym}${(v / 1000).toFixed(0)}k`;
  if (v >= 10000) return `${sym}${(v / 1000).toFixed(1)}k`;
  return `${sym}${Math.round(v).toLocaleString()}`;
};

export const num = (v) => Math.round(v).toLocaleString();

// `key` names the cache slot and must change whenever `params` do (it carries the period).
function useGet(path, params, key) {
  const [data, setData] = useCachedState(`launcher:${key}`, null);
  useEffect(() => {
    let alive = true;
    api.get(path, { params }).then((res) => { if (alive) setData(res); }).catch(() => {});
    return () => { alive = false; };
    // params follow from key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, setData]);
  return data;
}

/** `days` is the period the windowed figures cover: 7, 30 or 90. */
export default function useLauncherData(days = 30) {
  const { admin } = useAuth();
  const role = String(admin?.role || '').toLowerCase();
  const summary = useGet('/dashboard/summary', { windowDays: days }, `summary-${days}`);
  // Twice the period, so the older half is the period before (the endpoint allows up to 180 days).
  const series = useGet('/dashboard/timeseries', { days: days * 2 }, `timeseries2-${days}`);
  const courses = useGet('/course-dashboard', { days }, `courses-${days}`);
  const reports = useGet('/moderation/summary', undefined, 'moderation');
  const sim = useGet('/admin/simulation/stats', undefined, 'simulation');
  const [today] = useState(() => new Date());

  return useMemo(() => {
    const usd = (summary?.revenueUsd?.total ?? 0) > 0;
    const revenue = usd ? summary?.revenueUsd?.total : summary?.revenueInr?.total;
    const openReports = reports ? (reports.pending || 0) + (reports.reviewing || 0) : undefined;
    const all = series?.points || [];
    // Only a full previous period counts; a short answer has no period before to compare with.
    const hasPrev = all.length >= days * 2;
    const points = all.slice(-days);
    const before = hasPrev ? all.slice(0, all.length - days) : [];
    const sum = (xs, f) => xs.reduce((a, p) => a + (f(p) || 0), 0);
    const revOf = (p) => (usd ? p.totalRevenueUsd : p.totalRevenueInr);
    const signups = points.map((p) => p.signups || 0);
    const revenueSeries = points.map((p) => revOf(p) || 0);
    const vs = `the ${days} days before`;
    const users = summary?.users;
    const enrolSeries = (courses?.timeseries || []).map((p) => p.enrolments || 0);
    const fm = (v) => money(v, usd);

    const kpis = [
      // All-time learners: the change is the window's new learners, against the total before them.
      { key: 'learners', label: 'FunFin Users', value: users?.total, format: num, hint: summary ? `+${users?.newInWindow ?? 0} in ${days} days` : '', to: '/admin/students', dept: 'admin',
        change: users ? { ...changeOf(users.total, (users.total ?? 0) - (users.newInWindow ?? 0)), vs: `${days} days ago` } : null },
      { key: 'signups', label: 'New sign-ups', period: `${days} days`, value: users?.newInWindow, format: num, hint: 'Accounts created', to: '/admin/analytics', dept: 'management', series: signups,
        change: hasPrev && users ? { ...changeOf(users.newInWindow, sum(before, (p) => p.signups)), vs } : null },
      { key: 'revenue', label: 'Revenue', period: `${days} days`, value: revenue, format: fm, hint: 'Paid purchases', to: '/admin/payments', dept: 'superadmin', series: revenueSeries,
        change: hasPrev && revenue != null ? { ...changeOf(revenue, sum(before, revOf)), vs } : null },
      { key: 'enrolments', label: 'Enrolments', period: `${days} days`, value: courses?.enrolments?.inWindow, format: num, hint: courses ? `${(courses.enrolments?.total ?? 0).toLocaleString()} all time` : '', to: '/admin/course-insights', dept: 'marketing', series: enrolSeries,
        change: courses?.enrolments ? { ...changeOf(courses.enrolments.inWindow, courses.enrolments.previousWindow), vs } : null },
      // A queue as it stands now has no previous period.
      { key: 'reports', label: 'Open reports', value: openReports, format: num, hint: openReports ? 'Waiting for review' : 'All clear', to: '/admin/moderation', dept: 'admin' },
    ];

    const figureFor = {
      management: summary && { value: summary.users?.newInWindow, format: num, label: `New learners, last ${days} days · ${num(summary.users?.total ?? 0)} in total` },
      superadmin: summary && { value: revenue, format: fm, label: `Revenue, last ${days} days` },
      admin: reports && { value: openReports, format: num, label: openReports ? 'Reports waiting for review' : 'Reports waiting · all clear' },
      it: sim && { value: sim.totalActiveTrades, format: num, label: `Practice trades running · ${num(sim.totalUsers ?? 0)} ${sim.totalUsers === 1 ? 'trader' : 'traders'}` },
      marketing: courses && { value: courses.enrolments?.inWindow, format: num, label: `Enrolments, last ${days} days · ${num(courses.catalogue?.published ?? 0)} courses live` },
    };
    const seriesFor = { management: signups, superadmin: revenueSeries, marketing: enrolSeries };

    const teams = departmentsFor(role).map((d) => ({
      ...d,
      figure: figureFor[d.id] || null,
      series: seriesFor[d.id],
      to: d.items[0].path,
    }));

    const seen = new Set();
    const pages = [];
    teams.forEach((t) => t.items.forEach((i) => {
      if (seen.has(i.path)) return;
      seen.add(i.path);
      pages.push({ ...i, team: t });
    }));

    return {
      role,
      roleLabel: ROLE_LABELS[role] || role,
      name: admin?.fullName || '',
      firstName: (admin?.fullName || '').trim().split(/\s+/)[0] || 'there',
      greeting: greetingFor(today),
      dateText: today.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      kpis,
      teams,
      pages,
      loaded: Boolean(summary),
      days,
    };
  }, [admin, role, summary, series, courses, reports, sim, today, days]);
}
