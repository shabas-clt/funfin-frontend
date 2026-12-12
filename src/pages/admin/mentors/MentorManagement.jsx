import { useState, useEffect } from 'react';
import { Search, Edit, Trash, Eye, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import { mentorCreateSchema, mentorUpdateSchema } from '@/lib/validation/schemas';
import { applyServerErrors } from '@/lib/validation/serverErrors';
import { formatShortDate } from '@/lib/format';
import FieldError from '@/components/shared/FieldError';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

const STATUS_FILTER_OPTIONS = ['All', 'Active', 'Inactive'];

const ADD_DEFAULTS = { fullName: '', email: '', password: '', isActive: true };
const EDIT_DEFAULTS = { fullName: '', email: '', password: '', isActive: true };
const PAGE_SIZE = 12;

export default function MentorManagement() {
  // List, filters and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [mentors, setMentors] = useCachedState('mentors:rows', []);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useCachedState('mentors:search', '');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [filterStatus, setFilterStatus] = useCachedState('mentors:status', '');
  const [skip, setSkip] = useCachedState('mentors:skip', 0);
  const [total, setTotal] = useCachedState('mentors:total', 0);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = isLoading && !hasCached('mentors:rows');
  const isRefreshing = isLoading && !showSkeleton;
  const request = useLatestRequest();
  const restorePage = usePageRestore();
  // A failed load: with rows on screen they stay (a stale note says so); with none, an error state.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  // Row whose delete is in flight, so it can't be pressed twice.
  const [busyId, setBusyId] = useState(null);
  // The filters behind the rows on screen. A failed load for other filters clears the rows rather
  // than leave a list that doesn't match them; a failed refresh or page turn keeps them.
  const filterKey = [debouncedSearch, filterStatus].join('|');
  const [shownKey, setShownKey] = useCachedState('mentors:shownKey', null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [currentRow, setCurrentRow] = useState(null);

  const addForm = useForm({
    resolver: yupResolver(mentorCreateSchema),
    mode: 'onChange',
    defaultValues: ADD_DEFAULTS,
  });
  const editForm = useForm({
    resolver: yupResolver(mentorUpdateSchema),
    mode: 'onChange',
    defaultValues: EDIT_DEFAULTS,
  });

  const fetchMentors = async (nextSkip = skip) => {
    const id = request.begin();
    const key = filterKey;
    try {
      setIsLoading(true);
      const res = await api.get('/admins', {
        params: {
          role: 'mentor',
          isActive: filterStatus === 'All' || !filterStatus ? undefined : filterStatus === 'Active',
          q: debouncedSearch || undefined,
          skip: nextSkip,
          limit: PAGE_SIZE,
        },
      });
      if (!request.isLatest(id)) return;
      const rows = res.admins || [];
      const count = res.total || 0;
      // A page left empty (its last row was deleted): show the last page that has rows.
      if (!rows.length && nextSkip > 0) {
        fetchMentors(count > 0 ? Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE : 0);
        return;
      }
      setMentors(rows);
      setTotal(count);
      setSkip(nextSkip);
      setLoadError(false);
      setShownKey(key);
    } catch {
      if (!request.isLatest(id)) return;
      if (shownKey !== key) {
        setMentors([]);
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
    fetchMentors(restorePage(skip, [debouncedSearch, filterStatus]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, filterStatus]);

  const retry = () => {
    setTries((t) => t + 1);
    fetchMentors();
  };
  const filtersActive = Boolean(debouncedSearch || (filterStatus && filterStatus !== 'All'));
  const resetAllFilters = () => {
    setSearchQuery('');
    setFilterStatus('');
  };
  const q = debouncedSearch.trim();

  const openAddModal = () => {
    addForm.reset(ADD_DEFAULTS);
    setIsAddModalOpen(true);
  };

  const openEditModal = (mentor) => {
    setCurrentRow(mentor);
    editForm.reset({
      fullName: mentor.fullName || '',
      email: mentor.email || '',
      password: '',
      isActive: Boolean(mentor.isActive),
    });
    setIsEditModalOpen(true);
  };

  const openViewModal = (mentor) => {
    setCurrentRow(mentor);
    setIsViewModalOpen(true);
  };

  const submitAdd = async (values) => {
    const confirm = await Swal.fire({
      title: 'Add new mentor?',
      text: 'This creates a mentor panel account.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-primary)',
      confirmButtonText: 'Create',
    });
    if (!confirm.isConfirmed) return;

    try {
      await api.post('/admins', { ...values, role: 'mentor' });
      setIsAddModalOpen(false);
      fetchMentors();
      toast.success('Mentor created successfully');
    } catch (err) {
      const fallback = applyServerErrors(addForm, err, 'Failed to create mentor');
      if (fallback) toast.error(fallback);
    }
  };

  const submitEdit = async (values) => {
    const payload = {};
    if (values.fullName && values.fullName !== currentRow?.fullName) {
      payload.fullName = values.fullName;
    }
    if (values.email && values.email !== currentRow?.email) {
      payload.email = values.email;
    }
    if (typeof values.isActive === 'boolean' && values.isActive !== currentRow?.isActive) {
      payload.isActive = values.isActive;
    }
    const trimmed = (values.password || '').trim();
    if (trimmed) payload.password = trimmed;

    if (Object.keys(payload).length === 0) {
      setIsEditModalOpen(false);
      return;
    }

    try {
      await api.patch(`/admins/${currentRow.id}`, payload);
      setIsEditModalOpen(false);
      fetchMentors();
      toast.success('Mentor updated successfully');
    } catch (err) {
      const fallback = applyServerErrors(editForm, err, 'Failed to update mentor');
      if (fallback) toast.error(fallback);
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: 'Delete mentor account?',
      text: 'This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-loss-fill)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
    });

    if (!result.isConfirmed) return;

    setBusyId(id);
    try {
      await api.delete(`/admins/${id}`);
      fetchMentors();
      toast.success('Mentor removed');
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Failed to remove mentor');
    } finally {
      setBusyId(null);
    }
  };

  // The state that stands in for the list (or null when there are rows to show).
  const listState = mentors.length > 0 ? null : loadError ? (
    <ErrorState what="the mentors" onRetry={retry} retrying={isLoading} tries={tries} />
  ) : filtersActive ? (
    <StatePanel
      art="results"
      title="No mentor matches"
      text={q ? `Nothing matches “${q}”. Try another word or clear the filters.` : 'Nothing in this filter. Try another one.'}
      secondary={{ label: 'Clear filters', onClick: resetAllFilters }}
    />
  ) : (
    <StatePanel
      art="people"
      title="No mentors yet"
      text="Add a mentor to give them a mentor panel account for their courses."
      action={{ label: 'Add mentor', icon: Plus, onClick: openAddModal }}
    />
  );

  const inputClass = ' mt-1';

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Mentor management</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">Admins and superadmins can add, edit, view, and delete mentor accounts</p>
        </div>
        <Button onClick={openAddModal} className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white shadow-sm flex items-center gap-2 px-4 h-10 w-full sm:w-auto justify-center">
          <Plus className="w-4 h-4" /> Add mentor
        </Button>
      </div>

      {loadError && mentors.length > 0 && <StaleNote onRetry={retry} />}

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
              <FilterDropdown options={STATUS_FILTER_OPTIONS} value={filterStatus} onChange={setFilterStatus} />
            </div>
          </div>

          {/* Phone (<md): card stack */}
          <div className={`md:hidden px-3 pb-3 space-y-2 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
            {showSkeleton ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-20 bg-[var(--ff-sunken)] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : listState ? (
              listState
            ) : mentors.map((person) => {
              const badgeClass = person.isActive
                ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
                : 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]';
              return (
                <div key={person.id} className="rounded-xl border border-[var(--ff-border)] p-3 flex items-center gap-3">
                  <img
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(person.fullName || 'Mentor')}&background=6366f1&color=fff&rounded=true`}
                    alt="avatar"
                    className="w-10 h-10 rounded-full shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--ff-text-1)] truncate">{person.fullName}</p>
                    <p className="text-xs text-[var(--ff-text-2)] truncate">{person.email}</p>
                    <div className="mt-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badgeClass}`}>{person.isActive ? 'Active' : 'Inactive'}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button onClick={() => openEditModal(person)} className="w-8 h-8 rounded-lg bg-[var(--ff-profit-soft)] flex items-center justify-center" aria-label="Edit">
                      <Edit className="w-3.5 h-3.5 text-[var(--ff-profit)]" />
                    </button>
                    <button onClick={() => handleDelete(person.id)} disabled={busyId === person.id} className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] flex items-center justify-center disabled:opacity-50" aria-label="Delete">
                      <Trash className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                    </button>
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
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Joined</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Status</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton ? (
                  <TableSkeleton rows={5} cols={5} />
                ) : listState ? (
                  <TableState colSpan={5}>{listState}</TableState>
                ) : mentors.map((person) => {
                  const statusText = person.isActive ? 'Active' : 'Inactive';
                  const badgeClass = person.isActive
                    ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
                    : 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]';

                  return (
                    <tr key={person.id} className="hover:bg-[var(--ff-hover)] group transition-colors">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={`https://ui-avatars.com/api/?name=${person.fullName}&background=6366f1&color=fff&rounded=true`}
                            alt="avatar"
                            className="w-9 h-9 rounded-full shadow-sm"
                          />
                          <div>
                            <p className="font-semibold text-[var(--ff-text-1)] group-hover:text-[var(--ff-link)] transition-colors">{person.fullName}</p>
                            <p className="text-[11px] text-[var(--ff-text-3)] font-normal">#{person.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-2)]">{person.email}</td>
                      <td className="px-4 py-2.5">{formatShortDate(person.createdAt)}</td>
                      <td className="px-4 py-2.5">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${badgeClass}`}>{statusText}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button aria-label="View" title="View" onClick={() => openViewModal(person)} className="w-8 h-8 rounded-lg bg-[var(--ff-primary-soft)] hover:bg-[var(--ff-primary-soft)] transition-colors flex items-center justify-center">
                            <Eye className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                          </button>
                          <button aria-label="Edit" title="Edit" onClick={() => openEditModal(person)} className="w-8 h-8 rounded-lg bg-[var(--ff-profit-soft)] hover:bg-[var(--ff-profit-soft)] transition-colors flex items-center justify-center">
                            <Edit className="w-3.5 h-3.5 text-[var(--ff-profit)]" />
                          </button>
                          <button aria-label="Delete" title="Delete" onClick={() => handleDelete(person.id)} disabled={busyId === person.id} className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] hover:bg-[var(--ff-loss-soft)] transition-colors flex items-center justify-center disabled:opacity-50">
                            <Trash className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                          </button>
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
                  onClick={() => fetchMentors(Math.max(0, skip - PAGE_SIZE))}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="text-xs text-[var(--ff-text-2)]">{Math.floor(skip / PAGE_SIZE) + 1} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
                <button
                  type="button"
                  disabled={skip + PAGE_SIZE >= total || isLoading}
                  onClick={() => fetchMentors(skip + PAGE_SIZE)}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add new mentor">
        <form onSubmit={addForm.handleSubmit(submitAdd)} noValidate className="space-y-4">
          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">Full name</label>
            <Input {...addForm.register('fullName')} className={inputClass} />
            <FieldError error={addForm.formState.errors.fullName} />
          </div>
          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">Email</label>
            <Input type="email" {...addForm.register('email')} className={inputClass} />
            <FieldError error={addForm.formState.errors.email} />
          </div>
          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">Temporary password</label>
            <Input type="password" {...addForm.register('password')} className={inputClass} />
            <FieldError error={addForm.formState.errors.password} />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="mentorIsActiveAdd" className="accent-[var(--ff-primary)]" {...addForm.register('isActive')} />
            <label htmlFor="mentorIsActiveAdd" className="text-sm">Account active</label>
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={addForm.formState.isSubmitting} className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white">
              {addForm.formState.isSubmitting ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isViewModalOpen} onClose={() => setIsViewModalOpen(false)} title="Mentor details">
        <div className="space-y-3 text-sm">
          <p><span className="font-semibold">Full name:</span> {currentRow?.fullName || '-'}</p>
          <p><span className="font-semibold">Email:</span> {currentRow?.email || '-'}</p>
          <p><span className="font-semibold">Status:</span> {currentRow?.isActive ? 'Active' : 'Inactive'}</p>
          <p><span className="font-semibold">Joined:</span> {formatShortDate(currentRow?.createdAt)}</p>
          <p className="text-xs text-[var(--ff-text-2)]">Password is hidden for security and cannot be viewed.</p>
        </div>
      </Modal>

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit mentor">
        <form onSubmit={editForm.handleSubmit(submitEdit)} noValidate className="space-y-4">
          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">Full name</label>
            <Input {...editForm.register('fullName')} className={inputClass} />
            <FieldError error={editForm.formState.errors.fullName} />
          </div>
          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">Email</label>
            <Input type="email" {...editForm.register('email')} className={inputClass} />
            <FieldError error={editForm.formState.errors.email} />
          </div>
          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">Set new password (optional)</label>
            <Input type="password" placeholder="Leave blank to keep current" className={inputClass} {...editForm.register('password')} />
            <FieldError error={editForm.formState.errors.password} />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="mentorIsActiveEdit" className="accent-[var(--ff-primary)]" {...editForm.register('isActive')} />
            <label htmlFor="mentorIsActiveEdit" className="text-sm">Account active</label>
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={editForm.formState.isSubmitting} className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white">
              {editForm.formState.isSubmitting ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
