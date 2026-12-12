import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useCachedState } from '@/lib/pageCache';
import { api } from '@/api/axios';
import { formatShortDateTime } from '@/lib/format';
import { CountUp, Rise, stagger } from '@/components/console/motion';
import { C, Panel, ShareList, cx, num } from '../analytics/kit';
import { ErrorState, StaleNote, StatePanel } from '@/components/console/StatePanel';
import { useGrowth } from '../growth/useGrowth';
import {
  BestWorst, Change, CompareCard, GrowthStale, GrowthState, PLATFORMS, PlatformBars, RetentionGrid, SectionHead, TRACKED, TrackingNote,
} from '../growth/parts';
import { exploreTo } from '../growth/metrics';

/**
 * Management → Overview → Users: who uses FunFin, on which app, and who comes back.
 *
 *   reach      daily, weekly and monthly active users against the period before, and stickiness
 *   figures    all accounts over time, new users and daily active users, each over the previous period
 *   by app     new and active users per day, stacked by Android, iOS and web
 *   retention  each sign-up week and the share of it that used the app in the weeks after
 *   newest     the latest accounts, linking to Students
 *
 * Growth figures come from GET /dashboard/growth; roles and the newest accounts from their own
 * endpoints. The period (daily, weekly, monthly or all) is the one chosen on the Overview page.
 */

const ROLE_NAMES = { user: 'Learners', it: 'IT testers', mentor: 'Mentors', admin: 'Admins' };
const ROLE_COLORS = () => [C.sapphire, C.teal, C.violet, C.slate];

/** One cached read for a panel: [data, loading, error, reload]. A failed read keeps the last data. */
function useLoad(path, params, key) {
  const [data, setData] = useCachedState(key, null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    api.get(path, { params })
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // key carries what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, tick, setData]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return [data, loading, error, reload];
}

const initials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

export default function UserStats({ period, currency }) {
  const { g, loading, error, stale, retrying, tries, reload } = useGrowth(period, currency);
  const [people, peopleLoading, peopleError, reloadPeople] = useLoad('/management/by-role', undefined, 'userstats:by-role');
  const [newest, newestLoading, newestError, reloadNewest] = useLoad('/students', { skip: 0, limit: 8, sortBy: 'createdAt', sortOrder: 'desc' }, 'userstats:newest');
  const learners = people?.learners;

  const d = useMemo(() => {
    if (!g) return null;
    // All accounts at the end of each bucket: today's total worked back through the sign-ups.
    const total = g.lifetime.users.total;
    const signed = (rows) => rows.reduce((n, r) => n + r.signups.total, 0);
    let running = total - signed(g.cur) - signed(g.prev);
    const totalsPrev = g.prev.map((r) => { running += r.signups.total; return { date: r.date, v: running }; });
    const totalsCur = g.cur.map((r) => { running += r.signups.total; return { date: r.date, v: running }; });
    const roles = Object.entries(learners?.byRole || {})
      .sort((a, b) => b[1] - a[1])
      .map(([role, v], i) => ({ name: ROLE_NAMES[role] || role, value: v, color: ROLE_COLORS()[Math.min(i, 3)] }));
    const apps = PLATFORMS.map((p) => ({ name: p.label, value: g.lifetime.users[p.key] || 0, color: p.color() })).filter((r) => r.value > 0);
    return { totalsCur, totalsPrev, roles, apps };
  }, [g, learners]);

  if (!g || !d) return <GrowthState loading={loading} error={error} reload={reload} retrying={retrying} tries={tries} />;

  const reach = g.reach;
  const stickiness = reach.monthly.now ? (g.now.avgDailyActive / reach.monthly.now) * 100 : null;
  const line = (pick) => g.cur.map((r) => ({ date: r.date, v: pick(r) }));
  const prevLine = (pick) => g.prev.map((r) => ({ date: r.date, v: pick(r) }));
  const rows = newest?.students || [];
  const total = g.lifetime.users.total;

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
      <GrowthStale stale={stale} reload={reload} />
      {/* ── Reach ── */}
      <Rise>
        <section className="ff-card grid grid-cols-2 overflow-hidden rounded-2xl md:grid-cols-4">
          {[
            ['Daily active', reach.daily.now, reach.daily.previous, 'Today, vs. yesterday'],
            ['Weekly active', reach.weekly.now, reach.weekly.previous, 'Last 7 days, vs. the 7 before'],
            ['Monthly active', reach.monthly.now, reach.monthly.previous, 'Last 30 days, vs. the 30 before'],
          ].map(([label, v, was, note], i) => (
            <Link key={label} to={exploreTo('active', { period: ['day', 'week', 'month'][i] })} className={cx('flex min-w-0 flex-col gap-0.5 px-5 py-4 transition-colors hover:bg-[var(--ff-hover)]', i % 2 === 1 && 'border-l border-[var(--ff-divider)]', i > 1 && 'border-t border-[var(--ff-divider)] md:border-t-0', i > 0 && 'md:border-l')}>
              <span className="text-[12px] font-medium text-[var(--ff-text-2)]">{label}</span>
              <span className="text-[24px] font-bold leading-8 tracking-tight tabular-nums text-[var(--ff-text-1)]"><CountUp value={v} /></span>
              <Change now={v} was={was} label="" className="text-[11.5px]" />
              <span className="text-[11px] text-[var(--ff-text-3)]">{note}</span>
            </Link>
          ))}
          <div className="flex min-w-0 flex-col gap-0.5 border-l border-t border-[var(--ff-divider)] bg-[var(--ff-panel-head)] px-5 py-4 md:border-t-0">
            <span className="text-[12px] font-medium text-[var(--ff-text-2)]">Stickiness</span>
            <span className="text-[24px] font-bold leading-8 tracking-tight tabular-nums text-[var(--ff-text-1)]">{stickiness == null ? '—' : `${Math.round(stickiness)}%`}</span>
            <span className="text-[11px] text-[var(--ff-text-3)]">Average daily active ÷ monthly active. Higher means people come back more days.</span>
          </div>
        </section>
      </Rise>

      <SectionHead title="Growth" note={g.text.chart} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="FunFin users" help="Every app account, all time. The change is growth of the total over the period." value={total} was={g.previous ? total - g.now.signups.total : undefined} cur={d.totalsCur} prev={d.totalsPrev} explore={{ to: '/admin/students', state: { department: 'admin' } }} /></Rise>
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="New users" help="App accounts created in the period" value={g.now.signups.total} was={g.previous?.signups.total} cur={line((r) => r.signups.total)} prev={prevLine((r) => r.signups.total)} explore={{ to: exploreTo('signups') }} /></Rise>
        <Rise className="flex"><CompareCard label={g.label} vs={g.text.vs} names={g.text.names} title="Daily active users" help="People who used the app each day. The figure is the period's daily average." value={g.now.avgDailyActive} was={g.previous?.avgDailyActive} format={(v) => (v < 10 ? v.toFixed(1) : num(v))} cur={line((r) => r.active.total)} prev={prevLine((r) => r.active.total)} explore={{ to: exploreTo('active') }} /></Rise>
      </div>

      <SectionHead title="By app" note={`Which app people join and use FunFin on, ${g.unit} by ${g.unit}`} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Rise><Panel action={<Link to={exploreTo('signups', { view: 'app' })} className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">Explore</Link>} title="New users by app" sub={TRACKED.map((p) => `${p.label} ${num(g.now.signups[p.key])}`).join(' · ')} minHeight={260}><PlatformBars label={g.label} rows={g.cur} pick={(r) => r.signups} /></Panel></Rise>
        <Rise><Panel action={<Link to={exploreTo('active', { view: 'app' })} className="text-[12px] font-semibold text-[var(--ff-link)] hover:underline">Explore</Link>} title="Active users by app" sub={TRACKED.map((p) => `${p.label} ${num(g.now.active[p.key])}`).join(' · ')} minHeight={260}><PlatformBars label={g.label} rows={g.cur} pick={(r) => r.active} /></Panel></Rise>
      </div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Rise className="xl:col-span-4"><Panel className="h-full" title="Users by app, all time" sub="The app each account signed up on">{d.apps.length ? <ShareList rows={d.apps} /> : <StatePanel compact art="people" title="No accounts yet" text="Accounts show here once people sign up in the app." />}</Panel></Rise>
        <Rise className="xl:col-span-4"><Panel className="h-full" title="Accounts by role" sub="Active accounts">{d.roles.length ? <ShareList rows={d.roles} /> : peopleLoading && !people ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-6 animate-pulse rounded bg-[var(--ff-sunken)]" />)}</div>
        ) : peopleError && !people ? (
          <ErrorState compact what="accounts by role" onRetry={reloadPeople} retrying={peopleLoading} text="This needs the super admin role. If you have it, check your connection and try again." />
        ) : <StatePanel compact art="people" title="No accounts yet" text="Accounts show here once people sign up in the app." />}</Panel></Rise>
        <Rise className="xl:col-span-4">
          <Panel className="h-full" title="Highs and lows" sub="Sign-ups and active users">
            <div className="space-y-4">
              <div><p className="mb-1.5 text-[12px] font-semibold text-[var(--ff-text-2)]">New users</p><BestWorst label={g.label} rows={g.cur} pick={(r) => r.signups.total} format={num} unit={g.unit} /></div>
              <div><p className="mb-1.5 text-[12px] font-semibold text-[var(--ff-text-2)]">Active users</p><BestWorst label={g.label} rows={g.cur} pick={(r) => r.active.total} format={num} unit={g.unit} /></div>
            </div>
          </Panel>
        </Rise>
      </div>

      <SectionHead title="Who comes back" note="Each row is a week of sign-ups; each cell the share of them who used the app that many weeks later" />
      <Rise><Panel title="Retention by sign-up week" sub="Week 0 is the week they joined" minHeight={240}>{g.retention?.length ? <RetentionGrid rows={g.retention} /> : <StatePanel compact art="data" title="No sign-up weeks yet" text="Retention shows once people have signed up for a week or more." />}</Panel></Rise>

      <Rise>
        <Panel title="Newest users" sub="The latest accounts, newest first" bodyClass="p-0" minHeight={160} action={<Link to="/admin/students" state={{ department: 'admin' }} className="text-[12px] font-medium text-[var(--ff-link)] hover:underline">All students</Link>}>
          {newestLoading && !newest ? (
            <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />)}</div>
          ) : newestError && !newest ? (
            <ErrorState compact what="the newest users" onRetry={reloadNewest} retrying={newestLoading} />
          ) : rows.length === 0 ? (
            <StatePanel compact art="people" title="No users yet" text="New accounts show here as people sign up." />
          ) : (
            <div className="overflow-x-auto">
              {newestError && <StaleNote onRetry={reloadNewest} what="the last list" className="px-4 pt-3" />}
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--ff-text-2)]">
                    <th className="px-4 py-2.5 font-medium">User</th>
                    <th className="px-3 py-2.5 font-medium">Country</th>
                    <th className="px-3 py-2.5 font-medium">Role</th>
                    <th className="px-4 py-2.5 font-medium">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ff-primary-soft)] text-[11px] font-semibold text-[var(--ff-on-primary-soft)]">{initials(u.fullName || 'User')}</span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--ff-text-1)]">{u.fullName || 'Unnamed'}</p>
                            <p className="truncate text-xs text-[var(--ff-text-3)]">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[var(--ff-text-2)]">{u.country || '—'}</td>
                      <td className="px-3 py-2.5 text-[var(--ff-text-2)]">{(u.roles || ['user']).map((r) => ROLE_NAMES[r] || r).join(', ').replace(/s(,|$)/g, '$1')}</td>
                      <td className="px-4 py-2.5 text-xs text-[var(--ff-text-2)]">{formatShortDateTime(u.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </Rise>
      <TrackingNote g={g} />
    </motion.div>
  );
}
