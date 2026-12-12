import { useEffect, useState, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Loader2, Plus, Save, Edit2, X, Award, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import FieldError from '@/components/shared/FieldError';
import { badgeCreateSchema } from '@/lib/validation/schemas';
import { useCachedState, hasCached } from '@/lib/pageCache';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

function CreateForm({ onCreated }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(badgeCreateSchema),
    mode: 'onChange',
    defaultValues: {
      code: '',
      name: '',
      description: '',
      iconUrl: '',
      isActive: true,
    },
  });

  const onSubmit = async (values) => {
    try {
      const payload = {
        code: values.code.trim(),
        name: values.name.trim(),
        isActive: values.isActive,
      };
      if (values.description?.trim()) payload.description = values.description.trim();
      if (values.iconUrl?.trim()) payload.iconUrl = values.iconUrl.trim();
      const res = await api.post('/admin/gamification/badges', payload);
      toast.success('Badge created');
      reset();
      onCreated(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to create badge');
    }
  };

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4">
        <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">New badge</h3>
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Code *</label>
            <input
              {...register('code')}
              placeholder="badge_code"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono"
            />
            <FieldError error={errors.code} />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Name *</label>
            <input
              {...register('name')}
              placeholder="Display name"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.name} />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Icon URL</label>
            <input
              {...register('iconUrl')}
              placeholder="Icon URL (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.iconUrl} />
          </div>
          <div className="pt-[22px]">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Add
            </button>
          </div>
          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Description</label>
            <input
              {...register('description')}
              placeholder="Description (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function EditCard({ badge, onSaved, onCancel }) {
  const [name, setName] = useState(badge.name);
  const [description, setDescription] = useState(badge.description || '');
  const [iconUrl, setIconUrl] = useState(badge.iconUrl || '');
  const [isActive, setIsActive] = useState(badge.isActive);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if ((name || '').length < 2) return toast.error('Name must be at least 2 characters');
    setSaving(true);
    try {
      const diff = {};
      if (name !== badge.name) diff.name = name;
      if (description !== (badge.description || '')) diff.description = description;
      if (iconUrl !== (badge.iconUrl || '')) diff.iconUrl = iconUrl;
      if (isActive !== badge.isActive) diff.isActive = isActive;
      if (Object.keys(diff).length === 0) {
        toast.info('No changes to save');
        setSaving(false);
        return;
      }
      const res = await api.patch(`/admin/gamification/badges/${badge.id}`, diff);
      onSaved(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update badge');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 border rounded-xl border-[var(--ff-border)] bg-[var(--ff-sunken)] space-y-2">
      <div className="flex items-center justify-between">
        <div className="font-mono text-xs text-[var(--ff-text-2)]">{badge.code}</div>
        <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-2)]">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Active
        </label>
      </div>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name"
        className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
      />
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Description"
        className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
      />
      <input
        value={iconUrl}
        onChange={(e) => setIconUrl(e.target.value)}
        placeholder="Icon URL"
        className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
      />
      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--ff-sunken)] text-[var(--ff-text-2)] text-xs"
        >
          <X className="w-3 h-3" /> Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={saving}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white text-xs"
        >
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
          Save
        </button>
      </div>
    </div>
  );
}

export default function BadgesTab() {
  // Cached so reopening this tab shows the last list at once while it
  // refreshes in the background.
  const [rows, setRows] = useCachedState('gamification-badges:rows', []);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useCachedState('gamification-badges:search', '');
  // Set when the last list load failed; cleared once a load succeeds. While a
  // retry runs the error panel stays up with its own "Trying again" state.
  const [loadError, setLoadError] = useState(false);
  const showSkeleton = loading && !loadError && !hasCached('gamification-badges:rows');
  // Not while the error panel is up: it shows its own retry progress.
  const isRefreshing = loading && !showSkeleton && !(loadError && rows.length === 0);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/gamification/badges');
      setRows(res.badges || []);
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
      <CreateForm onCreated={(b) => setRows((prev) => [...prev, b])} />
      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-3">
          <div className="relative w-full max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search badges"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
        </CardContent>
      </Card>

      {loadError && rows.length > 0 && <StaleNote onRetry={load} />}

      <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
        {showSkeleton &&
          [0, 1, 2].map((i) => (
            <div key={i} aria-hidden="true" className="p-4 space-y-3 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--ff-sunken)]" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-[var(--ff-sunken)]" />
                </div>
              </div>
              <div className="h-3 w-full animate-pulse rounded bg-[var(--ff-sunken)]" />
            </div>
          ))}
        {!showSkeleton && loadError && rows.length === 0 && (
          <div className="col-span-full">
            <ErrorState card what="the badges" onRetry={load} retrying={loading} />
          </div>
        )}
        {!showSkeleton && !loadError && rows.length === 0 && (
          <div className="col-span-full">
            <StatePanel card art="box" title="No badges yet" text="Create the first badge above." />
          </div>
        )}
        {!showSkeleton && rows.length > 0 && filteredRows.length === 0 && (
          <div className="col-span-full">
            <StatePanel
              card
              art="results"
              title="No badge matches"
              text={`Nothing matches “${q}”. Try another word or clear the search.`}
              secondary={{ label: 'Clear search', onClick: () => setSearchQuery('') }}
            />
          </div>
        )}
        {!showSkeleton &&
          filteredRows.map((badge) =>
            editingId === badge.id ? (
              <EditCard
                key={badge.id}
                badge={badge}
                onSaved={(updated) => {
                  setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                  setEditingId(null);
                }}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <Card key={badge.id} className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--ff-warning-soft)] flex items-center justify-center overflow-hidden">
                      {badge.iconUrl ? (
                        <img src={badge.iconUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Award className="w-5 h-5 text-[var(--ff-star)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--ff-text-1)] truncate">
                        {badge.name}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--ff-text-2)]">{badge.code}</div>
                    </div>
                    {badge.isActive ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]">
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--ff-sunken)] text-[var(--ff-text-2)]">
                        Inactive
                      </span>
                    )}
                  </div>
                  {badge.description && (
                    <p className="text-xs text-[var(--ff-text-2)]">{badge.description}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingId(badge.id)}
                    className="inline-flex items-center gap-1 text-xs text-[var(--ff-link)]"
                  >
                    <Edit2 className="w-3 h-3" /> Edit
                  </button>
                </CardContent>
              </Card>
            ),
          )}
      </div>
    </div>
  );
}
