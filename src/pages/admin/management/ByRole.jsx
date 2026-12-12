import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GraduationCap, ShieldCheck, UserPlus, Users, Archive } from 'lucide-react';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { parseServerDate } from '@/lib/format';
import { Rise, stagger } from '@/components/console/motion';
import { PageHeader, C, Kpi, Panel, PillToggle, ShareList, num } from '../analytics/kit';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';
import { Donut, RankBars } from '../analytics/charts';

/**
 * Management → By role: FunFin's people by what they do. Staff accounts by role, mentors and the
 * courses they teach, and learners by app role.
 * One read-only endpoint: GET /management/by-role.
 */

const TABS = [
  { key: 'staff', label: 'Staff' },
  { key: 'mentors', label: 'Mentors' },
  { key: 'learners', label: 'Learners' },
];

// Four brand series at most (DESIGN.md §8); counsellors fold into "other".
const staffRoles = () => [
  { key: 'superadmin', label: 'Super admins', color: C.sapphire },
  { key: 'admin', label: 'Admins', color: C.teal },
  { key: 'marketing', label: 'Marketing', color: C.violet },
  { key: 'mentor', label: 'Mentors', color: C.gold },
  { key: 'counsilor', label: 'Counsellors', color: C.slate },
];

const LEARNER_ROLES = { user: 'Learners', mentor: 'Mentors (app)', it: 'IT testers' };

const fmtDate = (v) => parseServerDate(v)?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) || '—';

export default function ByRole() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'staff';
  const [data, setData] = useCachedState('by-role:data', null);
  // A failed load: with figures on screen they stay (a stale note says so); with none, an error state.
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api.get('/management/by-role')
      .then((res) => { if (alive) { setData(res); setError(false); } })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [setData, tries]);

  const retry = () => setTries((t) => t + 1);

  const staff = data?.staff;
  const learners = data?.learners;
  const mentors = data?.mentors || [];

  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader title="By role" icon={Users} description={<>FunFin&apos;s people by what they do.</>}>
        <PillToggle label="Role" options={TABS} value={tab} onChange={(k) => setParams({ tab: k }, { replace: true })} />
      </PageHeader>

      {error && data && <StaleNote onRetry={retry} what="the last figures" />}

      {!data && error ? (
        <ErrorState card what="people by role" onRetry={retry} retrying={loading} tries={tries} />
      ) : !data ? (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="ff-card h-[150px] animate-pulse rounded-2xl" />)}</div>
      ) : (
        <motion.div key={tab} variants={stagger} initial="hidden" animate="show" className="space-y-3">
          {tab === 'staff' && (
            <>
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                <Rise className="xl:col-span-12">
                  <Panel className="h-full" title="Staff accounts" sub={`${num(staff.total)} in total`}>
                    <Donut rows={staffRoles().map((r) => ({ name: r.label, value: staff.counts[r.key] || 0, color: r.color }))} centre={[num(staff.total), 'staff']} />
                  </Panel>
                </Rise>
              </div>
              <Rise>
                <Panel title="Accounts" sub="Newest first" action={<Link to="/admin/admins" className="text-[12px] font-medium text-[var(--ff-link)] hover:underline">Manage staff</Link>} bodyClass="p-0">
                  {staff.accounts.length ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-[13px]">
                        <thead>
                          <tr className="border-b border-[var(--ff-border)] text-left text-[12px] text-[var(--ff-text-2)]">
                            <th className="px-5 py-2.5 font-medium">Name</th>
                            <th className="px-3 py-2.5 font-medium">Role</th>
                            <th className="px-3 py-2.5 font-medium">Status</th>
                            <th className="px-5 py-2.5 font-medium">Added</th>
                          </tr>
                        </thead>
                        <tbody>
                          {staff.accounts.map((a) => (
                            <tr key={a.id} className="border-b border-[var(--ff-border)] last:border-0">
                              <td className="px-5 py-2.5">
                                <p className="font-medium text-[var(--ff-text-1)]">{a.name}</p>
                                <p className="text-[12px] text-[var(--ff-text-2)]">{a.email}</p>
                              </td>
                              <td className="px-3 py-2.5 capitalize text-[var(--ff-text-2)]">{a.role}</td>
                              <td className="px-3 py-2.5">{a.isActive ? 'Active' : <span className="text-[var(--ff-text-3)]">Inactive</span>}</td>
                              <td className="px-5 py-2.5 text-[var(--ff-text-2)]">{fmtDate(a.createdAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <StatePanel compact art="people" title="No staff accounts yet" text="Add staff under Staff and roles." action={{ label: 'Manage staff', to: '/admin/admins' }} />
                  )}
                </Panel>
              </Rise>
            </>
          )}

          {tab === 'mentors' && (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <Rise><Kpi id="r-m" icon={GraduationCap} label="Mentors" value={mentors.length} sub={`${num(mentors.filter((m) => m.isActive).length)} active`} kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="r-c" icon={ShieldCheck} label="Courses by mentors" value={mentors.reduce((n, m) => n + m.courses, 0)} sub={`${num(mentors.reduce((n, m) => n + m.published, 0))} published`} kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="r-e" icon={Users} label="Enrolments" value={mentors.reduce((n, m) => n + m.enrolments, 0)} sub="In mentors' courses" kind="none" className="h-full" /></Rise>
              </div>
              <Rise>
                <Panel title="Mentors by enrolments" sub="Learners in the courses each mentor created">
                  {mentors.length ? (
                    <RankBars rows={mentors.slice(0, 10).map((m) => ({ id: m.id, name: m.name, value: m.enrolments, extra: `${m.published}/${m.courses} courses live` }))} />
                  ) : (
                    <StatePanel compact art="people" title="No mentors yet" text="Mentors show here with their enrolments once they're added." action={{ label: 'Add a mentor', to: '/admin/mentors' }} />
                  )}
                </Panel>
              </Rise>
            </>
          )}

          {tab === 'learners' && (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <Rise><Kpi id="r-l" icon={Users} label="Learners" value={learners.total} sub="Active accounts" kind="none" className="h-full" /></Rise>
                <Rise><Kpi id="r-n" icon={UserPlus} label="New in 30 days" value={learners.newIn30Days} sub={learners.total ? `${((learners.newIn30Days / learners.total) * 100).toFixed(0)}% of all learners` : ''} kind="ring" pct={learners.total ? (learners.newIn30Days / learners.total) * 100 : 0} artH={64} color={C.sapphire} className="h-full" /></Rise>
                <Rise><Kpi id="r-a" icon={Archive} label="Deleted accounts" value={learners.archived} sub="Archived, waiting to be purged" kind="none" className="h-full" /></Rise>
              </div>
              <Rise>
                <Panel title="Learners by app role" sub="An account can hold more than one role" action={<Link to="/admin/students" className="text-[12px] font-medium text-[var(--ff-link)] hover:underline">Students</Link>}>
                  <ShareList rows={Object.entries(learners.byRole).map(([k, v], i) => ({ name: LEARNER_ROLES[k] || k, value: v, color: [C.sapphire, C.teal, C.violet, C.slate][Math.min(i, 3)] }))} total={learners.total} />
                </Panel>
              </Rise>
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}
