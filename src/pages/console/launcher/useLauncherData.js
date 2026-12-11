import { useEffect, useMemo, useState } from 'react';
import { api } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { useCachedState } from '@/lib/pageCache';
import { ROLE_LABELS, departmentsFor } from '@/constants/departments';

/**
 * Everything the Teams home screen shows, in one shape every layout can read: the greeting, the
 * day's key figures (with a real series where there is one) and the role's teams with the figure
 * each team watches. Endpoints that already exist; a failed one leaves a dash.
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

function useGet(path, params, key) {
  const [data, setData] = useCachedState(`launcher:${key}`, null);
  useEffect(() => {
    let alive = true;
    api.get(path, { params }).then((res) => { if (alive) setData(res); }).catch(() => {});
    return () => { alive = false; };
    // params are literals per call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, setData]);
  return data;
}

export default function useLauncherData() {
  const { admin } = useAuth();
  const role = String(admin?.role || '').toLowerCase();
  const summary = useGet('/dashboard/summary', { windowDays: 30 }, 'summary');
  const series = useGet('/dashboard/timeseries', { days: 30 }, 'timeseries');
  const courses = useGet('/course-dashboard', { days: 30 }, 'courses');
  const reports = useGet('/moderation/summary', undefined, 'moderation');
  const sim = useGet('/admin/simulation/stats', undefined, 'simulation');
  const [today] = useState(() => new Date());

  return useMemo(() => {
    const usd = (summary?.revenueUsd?.total ?? 0) > 0;
    const revenue = usd ? summary?.revenueUsd?.total : summary?.revenueInr?.total;
    const openReports = reports ? (reports.pending || 0) + (reports.reviewing || 0) : undefined;
    const points = series?.points || [];
    const signups = points.map((p) => p.signups || 0);
    const revenueSeries = points.map((p) => (usd ? p.totalRevenueUsd : p.totalRevenueInr) || 0);
    const enrolSeries = (courses?.timeseries || []).map((p) => p.enrolments || 0);
    const fm = (v) => money(v, usd);

    const kpis = [
      { key: 'learners', label: 'Learners', value: summary?.users?.total, format: num, hint: summary ? `+${summary.users?.newInWindow ?? 0} in 30 days` : '', to: '/admin/students', dept: 'admin' },
      { key: 'signups', label: 'New sign-ups', period: '30 days', value: summary?.users?.newInWindow, format: num, hint: 'Accounts created', to: '/admin/analytics', dept: 'management', series: signups },
      { key: 'revenue', label: 'Revenue', period: '30 days', value: revenue, format: fm, hint: 'Paid purchases', to: '/admin/payments', dept: 'superadmin', series: revenueSeries },
      { key: 'enrolments', label: 'Enrolments', period: '30 days', value: courses?.enrolments?.inWindow, format: num, hint: courses ? `${(courses.enrolments?.total ?? 0).toLocaleString()} all time` : '', to: '/admin/course-insights', dept: 'marketing', series: enrolSeries },
      { key: 'reports', label: 'Open reports', value: openReports, format: num, hint: openReports ? 'Waiting for review' : 'All clear', to: '/admin/moderation', dept: 'admin' },
    ];

    const figureFor = {
      management: summary && { value: summary.users?.newInWindow, format: num, label: `New learners, last 30 days · ${num(summary.users?.total ?? 0)} in total` },
      superadmin: summary && { value: revenue, format: fm, label: 'Revenue, last 30 days' },
      admin: reports && { value: openReports, format: num, label: openReports ? 'Reports waiting for review' : 'Reports waiting · all clear' },
      it: sim && { value: sim.totalActiveTrades, format: num, label: `Practice trades running · ${num(sim.totalUsers ?? 0)} ${sim.totalUsers === 1 ? 'trader' : 'traders'}` },
      marketing: courses && { value: courses.enrolments?.inWindow, format: num, label: `Enrolments, last 30 days · ${num(courses.catalogue?.published ?? 0)} courses live` },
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
    };
  }, [admin, role, summary, series, courses, reports, sim, today]);
}
