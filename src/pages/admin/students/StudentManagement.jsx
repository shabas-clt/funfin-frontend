import { useState, useEffect } from 'react';
import { Search, Trash, Eye, ArrowUpDown, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { TableSkeleton } from '@/components/ui/skeleton';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { Modal } from '@/components/ui/modal';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import { formatShortDate, parseServerDate } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

const FILTER_OPTIONS = ['All', 'user', 'mentor', 'it'];
const PAGE_SIZE = 12;
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name-asc', label: 'Name A-Z' },
  { value: 'name-desc', label: 'Name Z-A' },
];

// Deleted accounts can be restored for 30 days; after that the purge job
// erases them (backend P10-1). The backend says which applies to each row.
const DAY_MS = 24 * 60 * 60 * 1000;
const graceInfo = (student) => {
  if (student.purgedAt) {
    return { label: 'Erased', tone: 'slate', canRecover: false };
  }
  if (student.canRecover && student.purgeAfter) {
    const days = Math.max(1, Math.ceil((parseServerDate(student.purgeAfter) - Date.now()) / DAY_MS));
    return { label: `${days} day${days === 1 ? '' : 's'} left to restore`, tone: 'amber', canRecover: true };
  }
  return { label: 'Erasing soon', tone: 'rose', canRecover: false };
};

const GRACE_TONES = {
  slate: 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]',
  amber: 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]',
  rose: 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]',
};

function GraceBadge({ student }) {
  const info = graceInfo(student);
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${GRACE_TONES[info.tone]}`}>
      {info.label}
    </span>
  );
}

function RecoverButton({ student, onRecover, size, busy = false }) {
  const info = graceInfo(student);
  return (
    <button
      onClick={() => onRecover(student.id)}
      disabled={!info.canRecover || busy}
      title={info.canRecover ? 'Restore account' : 'Past the 30-day restore window'}
      className={`${size} rounded-lg bg-[var(--ff-profit-soft)] hover:bg-[var(--ff-profit-soft)] transition-colors flex items-center justify-center disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] disabled:cursor-not-allowed`}
      aria-label="Recover"
    >
      <RotateCcw className="w-3.5 h-3.5 text-[var(--ff-profit)]" />
    </button>
  );
}

const roleList = (roles) => (Array.isArray(roles) ? roles.map((r) => String(r).toLowerCase()) : []);

// IT testers skip ahead in course lessons in the app, to check a course's flow (switched on below).
const isItStaff = (roles) => roleList(roles).includes('it');

const primaryRole = (roles) => {
  const list = roleList(roles);
  if (list.includes('it')) return 'it';
  if (list.includes('mentor')) return 'mentor';
  return list[0] || 'user';
};

// DESIGN.md chips: mentor = selected (primary-soft), IT tester = warning, learner = neutral.
const roleBadgeClass = (role) => {
  if (role === 'mentor') return 'bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]';
  if (role === 'it') return 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]';
  return 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]';
};

export default function StudentManagement() {
  // List, filters and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [students, setStudents] = useCachedState('students:rows', []);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useCachedState('students:search', '');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [filterRole, setFilterRole] = useCachedState('students:role', '');
  const [sortBy, setSortBy] = useCachedState('students:sort', 'newest');
  const [skip, setSkip] = useCachedState('students:skip', 0);
  const [total, setTotal] = useCachedState('students:total', 0);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [view, setView] = useCachedState('students:view', 'active'); // 'active' | 'archived'
  const isArchived = view === 'archived';
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = isLoading && !hasCached('students:rows');
  const isRefreshing = isLoading && !showSkeleton;
  const request = useLatestRequest();
  const restorePage = usePageRestore();
  // A failed load: with rows on screen they stay (a stale note says so); with none, an error state.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  // Row whose erase or restore is in flight, so its buttons can't be pressed twice.
  const [busyId, setBusyId] = useState(null);
  // The filters behind the rows on screen. A failed load for other filters clears the rows rather
  // than leave a list that doesn't match them; a failed refresh or page turn keeps them.
  const filterKey = [debouncedSearch, filterRole, sortBy, view].join('|');
  const [shownKey, setShownKey] = useCachedState('students:shownKey', null);

  const fetchStudents = async (nextSkip = skip) => {
    const id = request.begin();
    const key = filterKey;
    try {
      setIsLoading(true);
      const sortMap = {
        newest: { sortBy: 'createdAt', sortOrder: 'desc' },
        oldest: { sortBy: 'createdAt', sortOrder: 'asc' },
        'name-asc': { sortBy: 'name', sortOrder: 'asc' },
        'name-desc': { sortBy: 'name', sortOrder: 'desc' },
      };
      const sortCfg = sortMap[sortBy] || sortMap.newest;
      const endpoint = isArchived ? '/students/archived' : '/students';
      const params = isArchived
        ? { skip: nextSkip, limit: PAGE_SIZE, q: debouncedSearch || undefined }
        : {
            skip: nextSkip,
            limit: PAGE_SIZE,
            q: debouncedSearch || undefined,
            role: filterRole || undefined,
            sortBy: sortCfg.sortBy,
            sortOrder: sortCfg.sortOrder,
          };
      const res = await api.get(endpoint, { params });
      if (!request.isLatest(id)) return;
      const rows = res.students || [];
      const count = res.total || 0;
      // A page left empty (its last row was erased or restored): show the last page that has rows.
      if (!rows.length && nextSkip > 0) {
        fetchStudents(count > 0 ? Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE : 0);
        return;
      }
      setStudents(rows);
      setTotal(count);
      setSkip(nextSkip);
      setLoadError(false);
      setShownKey(key);
    } catch {
      if (!request.isLatest(id)) return;
      if (shownKey !== key) {
        setStudents([]);
        setTotal(0);
        setShownKey(key);
      }
      setLoadError(true);
    } finally {
      if (request.isLatest(id)) setIsLoading(false);
    }
  };

  useEffect(() => {
    // On open, refresh the page the admin was on; after a filter or search
    // change, go back to the first page.
    fetchStudents(restorePage(skip, [debouncedSearch, filterRole, sortBy, view]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, filterRole, sortBy, view]);

  const retry = () => {
    setTries((t) => t + 1);
    fetchStudents();
  };
  const filtersActive = Boolean(debouncedSearch || (!isArchived && filterRole));
  const resetAllFilters = () => {
    setSearchQuery('');
    setFilterRole('');
  };
  const q = debouncedSearch.trim();
  // The state that stands in for the list (or null when there are rows to show).
  const listState = students.length > 0 ? null : loadError ? (
    <ErrorState what="the students" onRetry={retry} retrying={isLoading} tries={tries} />
  ) : filtersActive ? (
    <StatePanel
      art="results"
      title={isArchived ? 'No deleted account matches' : 'No student matches'}
      text={q ? `Nothing matches “${q}”. Try another word or clear the filters.` : 'Nothing in this filter. Try another one.'}
      secondary={{ label: 'Clear filters', onClick: resetAllFilters }}
    />
  ) : isArchived ? (
    <StatePanel art="clear" title="No deleted accounts" text="Accounts you erase stay here for 30 days, so you can restore them." />
  ) : (
    <StatePanel art="people" title="No students yet" text="Learners appear here when they sign up in the app." />
  );

  const [savingItRole, setSavingItRole] = useState(false);

  // IT testers check a course's flow in the app without watching each lesson to the end.
  const handleItRole = async (student, enabled) => {
    setSavingItRole(true);
    try {
      const res = await api.post(`/students/${student.id}/it-role`, { enabled });
      const updated = res.student;
      setStudents((rows) => rows.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)));
      setSelectedStudent((current) => (current?.id === updated.id ? { ...current, ...updated } : current));
      toast.success(enabled ? 'Test mode on: they can skip ahead in lessons' : 'Test mode off');
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Could not change test mode');
    } finally {
      setSavingItRole(false);
    }
  };

  const handleRecover = async (id) => {
    const result = await Swal.fire({
      title: 'Recover account?',
      text: 'The user will be able to log in again.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-primary)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Yes, recover',
    });
    if (!result.isConfirmed) return;
    setBusyId(id);
    try {
      await api.post(`/students/${id}/recover`);
      fetchStudents();
      toast.success('Account recovered');
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Failed to recover account');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: 'Erase student account?',
      text: 'This signs them out everywhere and permanently erases their profile, posts, comments and payout bank details now. Purchase and payout records are kept without their name, for tax law. This cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-loss-fill)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Yes, erase',
      cancelButtonText: 'Cancel',
    });

    if (!result.isConfirmed) return;

    setBusyId(id);
    try {
      await api.delete(`/students/${id}`);
      fetchStudents();
      toast.success('Student account erased');
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Failed to erase student');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Students</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">
            Student accounts are created through client-side signup. Admins can review, inspect, and erase them here. Deleted accounts can be restored for 30 days.
          </p>
        </div>
        <div role="group" aria-label="Accounts" className="inline-flex rounded-lg border border-[var(--ff-border)] p-0.5 bg-[var(--ff-sunken)] self-start">
          {['active', 'archived'].map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`px-3.5 py-1.5 rounded-md text-sm font-medium capitalize transition-colors ${
                view === v
                  ? 'bg-[var(--ff-surface)] text-[var(--ff-link)] shadow-sm'
                  : 'text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {loadError && students.length > 0 && <StaleNote onRetry={retry} />}

      <Card className="border-0 ff-card rounded-2xl overflow-hidden pb-4">
        <CardContent className="p-0">
          <div className="p-4 sm:p-5 flex flex-col md:flex-row md:justify-between md:items-center gap-3">
            <div className="relative w-full md:w-[340px]">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-[13px] bg-[var(--ff-surface)] border border-transparent focus:border-[var(--ff-border)] focus:bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-border)] transition-all placeholder:text-[var(--ff-text-3)]"
              />
            </div>
            <div className="flex items-center gap-3 w-full md:w-auto">
              <FilterDropdown options={FILTER_OPTIONS} value={filterRole} onChange={setFilterRole} />
              <div className="relative">
                <ArrowUpDown className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-9 pl-8 pr-3 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)]"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className={`md:hidden px-3 pb-3 space-y-2 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
            {showSkeleton ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-20 bg-[var(--ff-sunken)] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : listState ? (
              listState
            ) : students.map((student) => {
              const role = primaryRole(student.roles);
              const roleClass = roleBadgeClass(role);
              return (
                <div
                  key={student.id}
                  className="rounded-xl border border-[var(--ff-border)] p-3 flex items-center gap-3"
                >
                  <img
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(student.fullName || 'User')}&background=6366f1&color=fff&rounded=true`}
                    alt="avatar"
                    className="w-10 h-10 rounded-full shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--ff-text-1)] truncate">
                      {student.fullName || 'Unknown user'}
                    </p>
                    <p className="text-xs text-[var(--ff-text-2)] truncate">{student.email || '-'}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${roleClass}`}>{role}</span>
                      <span className="text-[10px] text-[var(--ff-text-3)]">{formatShortDate(student.createdAt)}</span>
                      {isArchived && <GraceBadge student={student} />}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setSelectedStudent(student)}
                      className="w-8 h-8 rounded-lg bg-[var(--ff-primary-soft)] flex items-center justify-center"
                      aria-label="View"
                    >
                      <Eye className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                    </button>
                    {isArchived ? (
                      <RecoverButton student={student} onRecover={handleRecover} busy={busyId === student.id} size="w-8 h-8" />
                    ) : (
                      <button
                        onClick={() => handleDelete(student.id)}
                        disabled={busyId === student.id}
                        className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] flex items-center justify-center disabled:opacity-50"
                        aria-label="Delete"
                      >
                        <Trash className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto px-2">
            <table className="w-full text-[13px] text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-[var(--ff-border)]">
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Name</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Email</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] hidden lg:table-cell font-medium">Country</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Role</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] hidden lg:table-cell font-medium">Joined</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton ? (
                  <TableSkeleton rows={6} cols={6} />
                ) : listState ? (
                  <TableState colSpan={6}>{listState}</TableState>
                ) : students.map((student) => {
                  const role = primaryRole(student.roles);
                  const roleClass = roleBadgeClass(role);

                  return (
                    <tr key={student.id} className="hover:bg-[var(--ff-hover)] group transition-colors">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(student.fullName || 'User')}&background=6366f1&color=fff&rounded=true`}
                            alt="avatar"
                            className="w-9 h-9 rounded-full shadow-sm"
                          />
                          <div>
                            <p className="font-semibold text-[var(--ff-text-1)] group-hover:text-[var(--ff-link)] transition-colors">{student.fullName || 'Unknown user'}</p>
                            <p className="text-[11px] text-[var(--ff-text-3)] font-normal">#{student.id}</p>
                            {isArchived && <div className="mt-1"><GraceBadge student={student} /></div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-2)]">{student.email || '-'}</td>
                      <td className="px-4 py-2.5 hidden lg:table-cell">{student.country || '-'}</td>
                      <td className="px-4 py-2.5">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${roleClass}`}>{role}</span>
                      </td>
                      <td className="px-4 py-2.5 hidden lg:table-cell">{formatShortDate(student.createdAt)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button aria-label="View" title="View"
                            onClick={() => setSelectedStudent(student)}
                            className="w-8 h-8 rounded-lg bg-[var(--ff-primary-soft)] hover:bg-[var(--ff-primary-soft)] transition-colors flex items-center justify-center"
                          >
                            <Eye className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                          </button>
                          {isArchived ? (
                            <RecoverButton student={student} onRecover={handleRecover} busy={busyId === student.id} size="w-8 h-8" />
                          ) : (
                            <button aria-label="Delete" title="Delete"
                              onClick={() => handleDelete(student.id)}
                              disabled={busyId === student.id}
                              className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] hover:bg-[var(--ff-loss-soft)] transition-colors flex items-center justify-center disabled:opacity-50"
                            >
                              <Trash className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!showSkeleton && total > PAGE_SIZE && (
            <div className="px-5 pt-2 flex items-center justify-between">
              <p className="text-xs text-[var(--ff-text-2)]">
                Showing {skip + 1}-{Math.min(skip + PAGE_SIZE, total)} of {total}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={skip <= 0 || isLoading}
                  onClick={() => fetchStudents(Math.max(0, skip - PAGE_SIZE))}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="text-xs text-[var(--ff-text-2)]">{Math.floor(skip / PAGE_SIZE) + 1} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
                <button
                  type="button"
                  disabled={skip + PAGE_SIZE >= total || isLoading}
                  onClick={() => fetchStudents(skip + PAGE_SIZE)}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal isOpen={Boolean(selectedStudent)} onClose={() => setSelectedStudent(null)} title="Student details">
        <div className="space-y-2 text-sm">
          <p><span className="font-semibold">Full name:</span> {selectedStudent?.fullName || '-'}</p>
          <p><span className="font-semibold">Email:</span> {selectedStudent?.email || '-'}</p>
          <p><span className="font-semibold">Phone:</span> {selectedStudent?.phone || '-'}</p>
          <p><span className="font-semibold">Country:</span> {selectedStudent?.country || '-'}</p>
          <p><span className="font-semibold">Role:</span> {primaryRole(selectedStudent?.roles)}</p>
          <p><span className="font-semibold">Joined:</span> {formatShortDate(selectedStudent?.createdAt)}</p>
          <p><span className="font-semibold">User ID:</span> <span className="font-mono text-xs">{selectedStudent?.id || '-'}</span></p>
          {selectedStudent && !selectedStudent.isArchived && (
            <div className="mt-4 flex items-start justify-between gap-4 border-t border-[var(--ff-divider)] pt-4">
              <div>
                <p className="font-semibold text-[var(--ff-text-1)]">Course test mode (IT tester)</p>
                <p className="mt-0.5 text-xs text-[var(--ff-text-2)]">
                  Lets this account skip ahead in course lessons in the app, to check a course's flow without watching
                  each lesson to the end. Takes effect the next time they open a course.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isItStaff(selectedStudent.roles)}
                aria-label="Course test mode"
                disabled={savingItRole}
                onClick={() => handleItRole(selectedStudent, !isItStaff(selectedStudent.roles))}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:bg-[var(--ff-disabled-fill)] ${
                  isItStaff(selectedStudent.roles) ? 'bg-[var(--ff-primary)]' : 'bg-[var(--ff-border-strong)]'
                }`}
              >
                <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${isItStaff(selectedStudent.roles) ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
