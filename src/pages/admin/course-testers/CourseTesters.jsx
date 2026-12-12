import { useCallback, useEffect, useState } from 'react';
import { FlaskConical, Search, UserPlus } from 'lucide-react';
import { toast } from 'react-toastify';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { PageHeader, Panel } from '../analytics/kit';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

/**
 * IT → Course testers: learner accounts with course test mode on. In the app they can skip ahead in
 * lessons (every lesson open, Next straight away, the video can be dragged anywhere) to check a
 * course's flow without watching each lesson to the end. Same switch as on the Students page;
 * uses GET /students and POST /students/{id}/it-role.
 */

const roleList = (roles) => (Array.isArray(roles) ? roles.map((r) => String(r).toLowerCase()) : []);
const isTester = (s) => roleList(s?.roles).includes('it');
const initials = (name) => (name || 'User').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function Switch({ on, busy, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:bg-[var(--ff-disabled-fill)] ${on ? 'bg-[var(--ff-primary)]' : 'bg-[var(--ff-border-strong)]'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}

function PersonRow({ s, busy, onToggle }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ff-primary-soft)] text-[11px] font-semibold text-[var(--ff-on-primary-soft)]">{initials(s.fullName)}</span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-[var(--ff-text-1)]">{s.fullName || 'Unnamed'}</p>
          <p className="truncate text-[12px] text-[var(--ff-text-2)]">{s.email}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {isTester(s) && <span className="hidden rounded-full bg-[var(--ff-warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ff-on-warning-soft)] sm:inline">Test mode on</span>}
        <Switch on={isTester(s)} busy={busy} onChange={(v) => onToggle(s, v)} label={`Course test mode for ${s.fullName || s.email}`} />
      </div>
    </li>
  );
}

export default function CourseTesters() {
  const [testers, setTesters] = useCachedState('course-testers:list', null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tries, setTries] = useState(0);
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query.trim(), 300);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  // Bumped by "Try again" on a failed search, to run the same search once more.
  const [searchTries, setSearchTries] = useState(0);
  const [busyId, setBusyId] = useState(null);

  // The error flag stays until a load succeeds, so a failed retry keeps its error (or stale note).
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/students', { params: { role: 'it', limit: 200, sortBy: 'name', sortOrder: 'asc' } });
      setTesters(res.students || []);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [setTesters]);

  useEffect(() => { load(); }, [load]);

  const retry = () => {
    setTries((t) => t + 1);
    load();
  };

  useEffect(() => {
    if (debounced.length < 2) { setResults([]); setSearchError(false); return undefined; }
    let alive = true;
    setSearching(true);
    api.get('/students', { params: { q: debounced, limit: 8 } })
      .then((res) => { if (alive) { setResults(res.students || []); setSearchError(false); } })
      .catch(() => { if (alive) { setResults([]); setSearchError(true); } })
      .finally(() => { if (alive) setSearching(false); });
    return () => { alive = false; };
  }, [debounced, searchTries]);

  const visibleResults = results.filter((s) => !s.isArchived);

  const toggle = async (student, enabled) => {
    setBusyId(student.id);
    try {
      const res = await api.post(`/students/${student.id}/it-role`, { enabled });
      const updated = res.student;
      setResults((rows) => rows.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
      setTesters((rows) => {
        const rest = (rows || []).filter((r) => r.id !== updated.id);
        return enabled ? [...rest, updated].sort((a, b) => String(a.fullName).localeCompare(String(b.fullName))) : rest;
      });
      toast.success(enabled ? `Test mode on for ${updated.fullName || updated.email}` : `Test mode off for ${updated.fullName || updated.email}`);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Could not change test mode');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader
        title="Course testers"
        icon={FlaskConical}
        description="Accounts that can skip ahead in course lessons in the app, to check a course's flow without watching each lesson to the end."
      />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Panel
          className="xl:col-span-7"
          title="Test mode on"
          sub={testers ? `${testers.length} account${testers.length === 1 ? '' : 's'}` : 'Loading…'}
          minHeight={140}
        >
          {error && !testers ? (
            <ErrorState compact what="the testers" onRetry={retry} retrying={loading} tries={tries} />
          ) : !testers ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />)}</div>
          ) : (
            <>
              {error && <StaleNote onRetry={retry} className="mb-2" />}
              {testers.length ? (
                <ul className="divide-y divide-[var(--ff-divider)]">
                  {testers.map((s) => <PersonRow key={s.id} s={s} busy={busyId === s.id} onToggle={toggle} />)}
                </ul>
              ) : (
                <StatePanel compact art="people" title="No testers yet" text="Find a learner under Add a tester and switch test mode on." />
              )}
            </>
          )}
        </Panel>

        <Panel className="xl:col-span-5" title="Add a tester" sub="Search learner accounts by name or email" minHeight={140}>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ff-text-3)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. tester@funfin.com"
              aria-label="Search learner accounts"
              className="h-9 w-full rounded-xl border border-[var(--ff-border-control)] bg-[var(--ff-surface)] pl-9 pr-3 text-[13px] text-[var(--ff-text-1)] outline-none placeholder:text-[var(--ff-text-3)] focus:border-[var(--ff-focus)] focus:ring-4 focus:ring-[var(--ff-primary-soft)]"
            />
          </label>
          <div className="mt-2">
            {debounced.length < 2 ? (
              <p className="flex items-center gap-2 py-3 text-[12px] text-[var(--ff-text-3)]"><UserPlus className="h-4 w-4" aria-hidden /> Type at least 2 letters.</p>
            ) : searching && !visibleResults.length ? (
              <div className="space-y-2 py-1" aria-label="Searching">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded bg-[var(--ff-sunken)]" />)}</div>
            ) : searchError ? (
              <ErrorState compact what="the learners" onRetry={() => setSearchTries((t) => t + 1)} retrying={searching} tries={searchTries} />
            ) : visibleResults.length ? (
              <ul className="divide-y divide-[var(--ff-divider)]">
                {visibleResults.map((s) => <PersonRow key={s.id} s={s} busy={busyId === s.id} onToggle={toggle} />)}
              </ul>
            ) : (
              <StatePanel
                compact
                art="results"
                title="No learner matches"
                text={`Nothing matches “${debounced}”. Try another name or email.`}
                secondary={{ label: 'Clear search', onClick: () => setQuery('') }}
              />
            )}
          </div>
        </Panel>
      </div>

      <div className="rounded-2xl bg-[var(--ff-primary-soft)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--ff-on-primary-soft)]">
        Takes effect the next time the tester opens a course. Only the app's lesson order is relaxed: paid courses still
        need to be bought or granted. Needs an app build that includes course test mode.
      </div>
    </div>
  );
}
