import { useState, useEffect } from 'react';
import { Search, Edit, Trash, Eye, KeyRound, Plus, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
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
import { useAuth } from '@/context/AuthContext';
import { adminCreateSchema, adminUpdateSchema } from '@/lib/validation/schemas';
import { applyServerErrors } from '@/lib/validation/serverErrors';
import { formatShortDate } from '@/lib/format';
import FieldError from '@/components/shared/FieldError';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { PageHeader } from '../analytics/kit';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

const initials = (name) => (name || 'Staff').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const ROLE_FILTER_OPTIONS = ['All', 'admin', 'superadmin', 'marketing'];

const ADD_DEFAULTS = {
  fullName: '',
  email: '',
  password: '',
  role: 'admin',
  isActive: true,
};

const EDIT_DEFAULTS = {
  fullName: '',
  email: '',
  role: 'admin',
  isActive: true,
  password: '',
};
const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'name:asc', label: 'Name A-Z' },
  { value: 'name:desc', label: 'Name Z-A' },
];

export default function AdminManagement() {
  const { admin: currentAdmin } = useAuth();
  const isSuperAdmin = String(currentAdmin?.role || '').toLowerCase() === 'superadmin';
  // Admins hold the same staff responsibilities as super admins, except over super admin accounts
  // (the server enforces the same rule).
  const canManage = isSuperAdmin || String(currentAdmin?.role || '').toLowerCase() === 'admin';
  const canTouch = (row) => isSuperAdmin || String(row?.role || '').toLowerCase() !== 'superadmin';

  // List, filters and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [admins, setAdmins] = useCachedState('admins:rows', []);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useCachedState('admins:search', '');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [filterRole, setFilterRole] = useCachedState('admins:role', '');
  const [sortBy, setSortBy] = useCachedState('admins:sortBy', 'createdAt');
  const [sortOrder, setSortOrder] = useCachedState('admins:sortOrder', 'desc');
  const [skip, setSkip] = useCachedState('admins:skip', 0);
  const [total, setTotal] = useCachedState('admins:total', 0);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = isLoading && !hasCached('admins:rows');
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
  const filterKey = [filterRole, sortBy, sortOrder, debouncedSearch].join('|');
  const [shownKey, setShownKey] = useCachedState('admins:shownKey', null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [currentRow, setCurrentRow] = useState(null);

  // Separate rhf instances so add/edit state don't trample each other if
  // both modals are briefly open during a transition.
  const addForm = useForm({
    resolver: yupResolver(adminCreateSchema),
    mode: 'onChange',
    defaultValues: ADD_DEFAULTS,
  });
  const editForm = useForm({
    resolver: yupResolver(adminUpdateSchema),
    mode: 'onChange',
    defaultValues: EDIT_DEFAULTS,
  });

  const fetchAdmins = async (nextSkip = skip) => {
    const id = request.begin();
    const key = filterKey;
    try {
      setIsLoading(true);
      const params = {
        role: filterRole || undefined,
        // Mentors have their own page. Excluding them on the server keeps
        // each page full and the total correct.
        excludeRole: filterRole ? undefined : 'mentor',
        q: debouncedSearch || undefined,
        sortBy,
        sortOrder,
        skip: nextSkip,
        limit: PAGE_SIZE,
      };
      const res = await api.get('/admins', { params });
      if (!request.isLatest(id)) return;
      const rows = res.admins || [];
      const count = res.total || 0;
      // A page left empty (its last row was deleted): show the last page that has rows.
      if (!rows.length && nextSkip > 0) {
        fetchAdmins(count > 0 ? Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE : 0);
        return;
      }
      setAdmins(rows);
      setTotal(count);
      setSkip(nextSkip);
      setLoadError(false);
      setShownKey(key);
    } catch {
      if (!request.isLatest(id)) return;
      if (shownKey !== key) {
        setAdmins([]);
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
    fetchAdmins(restorePage(skip, [filterRole, sortBy, sortOrder, debouncedSearch]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterRole, sortBy, sortOrder, debouncedSearch]);

  const retry = () => {
    setTries((t) => t + 1);
    fetchAdmins();
  };
  const filtersActive = Boolean(debouncedSearch || (filterRole && filterRole !== 'All'));
  const resetAllFilters = () => {
    setSearchQuery('');
    setFilterRole('');
  };
  const q = debouncedSearch.trim();

  const onSearchSubmit = (e) => {
    e.preventDefault();
    fetchAdmins(0);
  };

  const openAddModal = () => {
    if (!canManage) {
      toast.error('Only admins and super admins can add staff accounts');
      return;
    }
    addForm.reset(ADD_DEFAULTS);
    setIsAddModalOpen(true);
  };

  const openViewModal = (admin) => {
    setCurrentRow(admin);
    setIsViewModalOpen(true);
  };

  const openEditModal = (admin) => {
    if (!canTouch(admin)) {
      toast.error('Only a super admin can change a super admin account');
      return;
    }
    setCurrentRow(admin);
    editForm.reset({
      fullName: admin.fullName || '',
      email: admin.email || '',
      role: admin.role || 'admin',
      isActive: Boolean(admin.isActive),
      password: '',
    });
    setIsEditModalOpen(true);
  };

  const submitAdd = async (values) => {
    const confirm = await Swal.fire({
      title: 'Create admin account?',
      text: 'A new admin user will be created.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Create',
      confirmButtonColor: 'var(--ff-primary)',
      cancelButtonText: 'Cancel',
    });
    if (!confirm.isConfirmed) return;

    try {
      await api.post('/admins', values);
      setIsAddModalOpen(false);
      fetchAdmins();
      toast.success('Admin created successfully');
    } catch (err) {
      const fallback = applyServerErrors(addForm, err, 'Failed to create admin');
      if (fallback) toast.error(fallback);
    }
  };

  const submitEdit = async (values) => {
    // Only send fields that actually changed so optional backend fields
    // aren't overwritten with no-ops.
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
    if (canManage) {
      if (values.role && values.role !== currentRow?.role) {
        payload.role = values.role;
      }
      const trimmed = (values.password || '').trim();
      if (trimmed) payload.password = trimmed;
    }
    if (Object.keys(payload).length === 0) {
      setIsEditModalOpen(false);
      return;
    }

    try {
      await api.patch(`/admins/${currentRow.id}`, payload);
      setIsEditModalOpen(false);
      fetchAdmins();
      toast.success('Admin updated successfully');
    } catch (err) {
      const fallback = applyServerErrors(editForm, err, 'Failed to update admin');
      if (fallback) toast.error(fallback);
    }
  };

  const handlePasswordReset = async (row) => {
    if (!canManage || !canTouch(row)) return;

    const passwordPrompt = await Swal.fire({
      title: `Set new password for ${row.fullName}?`,
      input: 'password',
      inputPlaceholder: 'Enter new password',
      inputAttributes: { autocapitalize: 'off', autocorrect: 'off' },
      showCancelButton: true,
      confirmButtonText: 'Update password',
      preConfirm: (value) => {
        if (!value || value.length < 8) {
          Swal.showValidationMessage('Password must be at least 8 characters');
          return false;
        }
        return value;
      },
    });

    if (!passwordPrompt.isConfirmed) return;

    try {
      await api.patch(`/admins/${row.id}`, { password: passwordPrompt.value });
      toast.success('Password updated successfully');
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Failed to update password');
    }
  };

  const handleDelete = async (id) => {
    if (!canManage) {
      toast.error('Only admins and super admins can delete staff accounts');
      return;
    }

    const result = await Swal.fire({
      title: 'Delete admin account?',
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
      fetchAdmins();
      toast.success('Admin removed');
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Failed to remove admin');
    } finally {
      setBusyId(null);
    }
  };

  // The state that stands in for the list (or null when there are rows to show).
  const listState = admins.length > 0 ? null : loadError ? (
    <ErrorState what="the staff accounts" onRetry={retry} retrying={isLoading} tries={tries} />
  ) : filtersActive ? (
    <StatePanel
      art="results"
      title="No staff account matches"
      text={q ? `Nothing matches “${q}”. Try another word or clear the filters.` : 'Nothing in this filter. Try another one.'}
      secondary={{ label: 'Clear filters', onClick: resetAllFilters }}
    />
  ) : (
    <StatePanel
      art="people"
      title="No staff accounts yet"
      text="Add staff to give them a console account with the role they need."
      action={canManage ? { label: 'Add staff', icon: Plus, onClick: openAddModal } : undefined}
    />
  );

  const inputClass = ' mt-1';

  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader title="Staff and roles" icon={ShieldCheck} description="Staff accounts, the role each holds, and what that role may do.">
        {canManage ? (
          <Button onClick={openAddModal} className="flex h-10 items-center gap-2 rounded-xl bg-[var(--ff-primary)] px-4 text-white shadow-sm hover:bg-[var(--ff-primary-pressed)]">
            <Plus className="w-4 h-4" /> Add staff
          </Button>
        ) : null}
      </PageHeader>

      {loadError && admins.length > 0 && <StaleNote onRetry={retry} />}

      <Card className="ff-card overflow-hidden rounded-2xl pb-2">
        <CardContent className="p-0">
          <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:justify-between lg:items-center gap-3">
            <form onSubmit={onSearchSubmit} className="relative w-full lg:w-[340px]">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-[13px] bg-[var(--ff-surface)] border border-transparent focus:border-[var(--ff-border)] focus:bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-primary-soft)] transition-all placeholder:text-[var(--ff-text-3)]"
              />
            </form>

            <div className="flex items-center gap-2 w-full lg:w-auto flex-wrap">
              <FilterDropdown options={ROLE_FILTER_OPTIONS} value={filterRole} onChange={setFilterRole} />
              <select
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [by, order] = e.target.value.split(':');
                  setSortBy(by);
                  setSortOrder(order);
                }}
                className="h-9 px-3 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)]"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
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
            ) : admins.map((person) => {
              const badgeClass = person.isActive
                ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-on-profit-soft)]'
                : 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]';
              return (
                <div key={person.id} className="rounded-xl border border-[var(--ff-border)] p-3 flex items-center gap-3">
                  <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ff-primary-soft)] text-[13px] font-semibold text-[var(--ff-on-primary-soft)]">{initials(person.fullName)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--ff-text-1)] truncate">{person.fullName}</p>
                    <p className="text-xs text-[var(--ff-text-2)] truncate">{person.email}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--ff-sunken)] text-[var(--ff-text-2)] uppercase">{person.role}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badgeClass}`}>{person.isActive ? 'Active' : 'Inactive'}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    {canTouch(person) && (
                      <button onClick={() => openEditModal(person)} className="w-8 h-8 rounded-lg bg-[var(--ff-sunken)] hover:bg-[var(--ff-hover)] text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)] flex items-center justify-center" aria-label="Edit">
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canManage && canTouch(person) && (
                      <button onClick={() => handleDelete(person.id)} disabled={busyId === person.id} className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] flex items-center justify-center disabled:opacity-50" aria-label="Delete">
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
                  <th className="px-4 py-2.5 text-xs font-medium text-[var(--ff-text-2)]">Name</th>
                  <th className="px-4 py-2.5 text-xs font-medium text-[var(--ff-text-2)]">Email</th>
                  <th className="px-4 py-2.5 text-xs font-medium text-[var(--ff-text-2)]">Role</th>
                  <th className="px-4 py-2.5 text-xs font-medium text-[var(--ff-text-2)]">Joined</th>
                  <th className="px-4 py-2.5 text-xs font-medium text-[var(--ff-text-2)]">Status</th>
                  <th className="px-4 py-2.5 text-xs font-medium text-[var(--ff-text-2)] text-right">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-divider)] text-[var(--ff-text-2)] font-medium transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton ? (
                  <TableSkeleton rows={5} cols={6} />
                ) : listState ? (
                  <TableState colSpan={6}>{listState}</TableState>
                ) : admins.map((person) => {
                  const statusText = person.isActive ? 'Active' : 'Inactive';
                  const badgeClass = person.isActive
                    ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-on-profit-soft)]'
                    : 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]';

                  return (
                    <tr key={person.id} className="hover:bg-[var(--ff-hover)] group transition-colors">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ff-primary-soft)] text-[12px] font-semibold text-[var(--ff-on-primary-soft)]">{initials(person.fullName)}</span>
                          <div>
                            <p className="font-semibold text-[var(--ff-text-1)] group-hover:text-[var(--ff-link)] transition-colors">{person.fullName}</p>
                            <p className="text-[11px] text-[var(--ff-text-3)] font-normal">#{person.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-2)]">{person.email}</td>
                      <td className="px-4 py-2.5 capitalize text-[var(--ff-text-2)]">{person.role}</td>
                      <td className="px-4 py-2.5">{formatShortDate(person.createdAt)}</td>
                      <td className="px-4 py-2.5">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${badgeClass}`}>{statusText}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button aria-label="View" title="View" onClick={() => openViewModal(person)} className="w-8 h-8 rounded-lg bg-[var(--ff-sunken)] hover:bg-[var(--ff-hover)] text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)] transition-colors flex items-center justify-center">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canTouch(person) && (
                            <button aria-label="Edit" title="Edit" onClick={() => openEditModal(person)} className="w-8 h-8 rounded-lg bg-[var(--ff-sunken)] hover:bg-[var(--ff-hover)] text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)] transition-colors flex items-center justify-center">
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canManage && canTouch(person) && (
                            <button aria-label="Reset password" title="Reset password" onClick={() => handlePasswordReset(person)} className="w-8 h-8 rounded-lg bg-[var(--ff-sunken)] hover:bg-[var(--ff-hover)] text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)] transition-colors flex items-center justify-center">
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canManage && canTouch(person) && (
                            <button aria-label="Delete" title="Delete" onClick={() => handleDelete(person.id)} disabled={busyId === person.id} className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] hover:bg-[var(--ff-loss-soft)] transition-colors flex items-center justify-center disabled:opacity-50">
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
                  onClick={() => fetchAdmins(Math.max(0, skip - PAGE_SIZE))}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="text-xs text-[var(--ff-text-2)]">{Math.floor(skip / PAGE_SIZE) + 1} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
                <button
                  type="button"
                  disabled={skip + PAGE_SIZE >= total || isLoading}
                  onClick={() => fetchAdmins(skip + PAGE_SIZE)}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add new admin">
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
          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">Role</label>
            <select
              {...addForm.register('role')}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1"
            >
              <option value="admin">Admin</option>
              {isSuperAdmin && <option value="superadmin">Superadmin</option>}
              <option value="marketing">Marketing (courses only)</option>
            </select>
            <FieldError error={addForm.formState.errors.role} />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActiveAdd"
              className="accent-[var(--ff-primary)]"
              {...addForm.register('isActive')}
            />
            <label htmlFor="isActiveAdd" className="text-sm">Account active</label>
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={addForm.formState.isSubmitting} className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white">
              {addForm.formState.isSubmitting ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isViewModalOpen} onClose={() => setIsViewModalOpen(false)} title="Admin details">
        <div className="space-y-3 text-sm">
          <p><span className="font-semibold">Full name:</span> {currentRow?.fullName || '-'}</p>
          <p><span className="font-semibold">Email:</span> {currentRow?.email || '-'}</p>
          <p><span className="font-semibold">Role:</span> {currentRow?.role || '-'}</p>
          <p><span className="font-semibold">Status:</span> {currentRow?.isActive ? 'Active' : 'Inactive'}</p>
          <p><span className="font-semibold">Joined:</span> {formatShortDate(currentRow?.createdAt)}</p>
          <p className="text-xs text-[var(--ff-text-2)]">Password is hidden for security and cannot be viewed.</p>
        </div>
      </Modal>

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit admin">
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
          {canManage && (
            <div>
              <label className="text-sm font-medium text-[var(--ff-text-1)]">Role</label>
              <select
                {...editForm.register('role')}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1"
              >
                <option value="admin">Admin</option>
                {isSuperAdmin && <option value="superadmin">Superadmin</option>}
                <option value="marketing">Marketing (courses only)</option>
              </select>
              <FieldError error={editForm.formState.errors.role} />
            </div>
          )}
          {canManage && (
            <div>
              <label className="text-sm font-medium text-[var(--ff-text-1)]">Set new password (optional)</label>
              <Input
                type="password"
                placeholder="Leave blank to keep current"
                className={inputClass}
                {...editForm.register('password')}
              />
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActiveEdit"
              className="accent-[var(--ff-primary)]"
              {...editForm.register('isActive')}
            />
            <label htmlFor="isActiveEdit" className="text-sm">Account active</label>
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
