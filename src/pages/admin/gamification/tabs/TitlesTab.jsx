import { useEffect, useState, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Loader2, Plus, Save, Edit2, X, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import FieldError from '@/components/shared/FieldError';
import { titleCreateSchema } from '@/lib/validation/schemas';
import { useCachedState, hasCached } from '@/lib/pageCache';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

function CreateForm({ onCreated }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(titleCreateSchema),
    mode: 'onChange',
    defaultValues: { code: '', name: '', description: '', isActive: true },
  });

  const onSubmit = async (values) => {
    try {
      const payload = {
        code: values.code.trim(),
        name: values.name.trim(),
        isActive: values.isActive,
      };
      if (values.description?.trim()) payload.description = values.description.trim();
      const res = await api.post('/admin/gamification/titles', payload);
      toast.success('Title created');
      reset();
      onCreated(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to create title');
    }
  };

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4">
        <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">New title</h3>
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Code *</label>
            <input
              {...register('code')}
              placeholder="title_code"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono"
            />
            <FieldError error={errors.code} />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Display name *</label>
            <input
              {...register('name')}
              placeholder="Display name"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.name} />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Description</label>
            <input
              {...register('description')}
              placeholder="Description (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div className="md:col-span-5 flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-sm text-[var(--ff-text-1)]">
              <input type="checkbox" {...register('isActive')} />
              Active on creation
            </label>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Add title
            </button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function EditRow({ title, onSaved, onCancel }) {
  const [name, setName] = useState(title.name);
  const [description, setDescription] = useState(title.description || '');
  const [isActive, setIsActive] = useState(title.isActive);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if ((name || '').length < 2) return toast.error('Name must be at least 2 characters');
    setSaving(true);
    try {
      const diff = {};
      if (name !== title.name) diff.name = name;
      if (description !== (title.description || '')) diff.description = description;
      if (isActive !== title.isActive) diff.isActive = isActive;
      if (Object.keys(diff).length === 0) {
        toast.info('No changes to save');
        setSaving(false);
        return;
      }
      const res = await api.patch(`/admin/gamification/titles/${title.id}`, diff);
      onSaved(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update title');
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className="bg-[var(--ff-sunken)]">
      <td className="px-3 py-2 font-mono text-xs text-[var(--ff-text-2)] align-top">{title.code}</td>
      <td className="px-3 py-2 align-top">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        />
      </td>
      <td className="px-3 py-2 align-top">
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        />
      </td>
      <td className="px-3 py-2 align-top">
        <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-2)]">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Active
        </label>
      </td>
      <td className="px-3 py-2 align-top">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white text-xs"
          >
            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
            Save
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--ff-sunken)] text-[var(--ff-text-2)] text-xs"
          >
            <X className="w-3 h-3" /> Cancel
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function TitlesTab() {
  // Cached so reopening this tab shows the last list at once while it
  // refreshes in the background.
  const [rows, setRows] = useCachedState('gamification-titles:rows', []);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useCachedState('gamification-titles:search', '');
  // Set when the last list load failed; cleared once a load succeeds. While a
  // retry runs the error panel stays up with its own "Trying again" state.
  const [loadError, setLoadError] = useState(false);
  const showSkeleton = loading && !loadError && !hasCached('gamification-titles:rows');
  // Not while the error panel is up: it shows its own retry progress.
  const isRefreshing = loading && !showSkeleton && !(loadError && rows.length === 0);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/gamification/titles');
      setRows(res.titles || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [setRows]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      (r.code || '').toLowerCase().includes(q)
      || (r.name || '').toLowerCase().includes(q)
      || (r.description || '').toLowerCase().includes(q),
    );
  }, [rows, searchQuery]);

  const q = searchQuery.trim();

  return (
    <div className="space-y-3">
      <CreateForm onCreated={(t) => setRows((prev) => [...prev, t])} />

      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-0 overflow-x-auto">
          <div className="p-3 border-b border-[var(--ff-border)]">
            <div className="relative w-full max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code, name, description"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              />
            </div>
            {loadError && rows.length > 0 && <StaleNote onRetry={load} className="mt-2" />}
          </div>
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
              <tr>
                <th className="px-3 py-2.5 font-medium text-xs">Code</th>
                <th className="px-3 py-2.5 font-medium text-xs">Name</th>
                <th className="px-3 py-2.5 font-medium text-xs">Description</th>
                <th className="px-3 py-2.5 font-medium text-xs">Status</th>
                <th className="px-3 py-2.5 font-medium text-xs">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
              {showSkeleton &&
                [0, 1, 2, 3, 4].map((i) => (
                  <tr key={i} aria-hidden="true">
                    {['w-20', 'w-28', 'w-40', 'w-14', 'w-10'].map((w) => (
                      <td key={w} className="px-3 py-3">
                        <div className={`h-3.5 ${w} animate-pulse rounded bg-[var(--ff-sunken)]`} />
                      </td>
                    ))}
                  </tr>
                ))}
              {!showSkeleton && loadError && rows.length === 0 && (
                <TableState colSpan={5}>
                  <ErrorState what="the titles" onRetry={load} retrying={loading} />
                </TableState>
              )}
              {!showSkeleton && !loadError && rows.length === 0 && (
                <TableState colSpan={5}>
                  <StatePanel art="box" title="No titles yet" text="Create the first title above." />
                </TableState>
              )}
              {!showSkeleton && rows.length > 0 && filteredRows.length === 0 && (
                <TableState colSpan={5}>
                  <StatePanel
                    art="results"
                    title="No title matches"
                    text={`Nothing matches “${q}”. Try another word or clear the search.`}
                    secondary={{ label: 'Clear search', onClick: () => setSearchQuery('') }}
                  />
                </TableState>
              )}
              {!showSkeleton &&
                filteredRows.map((title) =>
                  editingId === title.id ? (
                    <EditRow
                      key={title.id}
                      title={title}
                      onSaved={(updated) => {
                        setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                        setEditingId(null);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <tr key={title.id} className="hover:bg-[var(--ff-hover)]">
                      <td className="px-3 py-2.5 font-mono text-xs text-[var(--ff-text-2)]">{title.code}</td>
                      <td className="px-3 py-2.5 text-[var(--ff-text-1)]">{title.name}</td>
                      <td className="px-3 py-2.5 text-[var(--ff-text-2)]">
                        {title.description || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        {title.isActive ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--ff-sunken)] text-[var(--ff-text-2)]">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(title.id)}
                          className="inline-flex items-center gap-1 text-xs text-[var(--ff-link)] hover:underline"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                      </td>
                    </tr>
                  ),
                )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
