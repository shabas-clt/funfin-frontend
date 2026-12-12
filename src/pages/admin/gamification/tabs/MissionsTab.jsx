import { useEffect, useState, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Loader2, Plus, Save, X, Edit2, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import FieldError from '@/components/shared/FieldError';
import { missionCreateSchema } from '@/lib/validation/schemas';
import { formatNumber } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

const MISSION_TYPES = ['daily', 'weekly', 'special'];

function TypeBadge({ type }) {
  const map = {
    daily: 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]',
    weekly: 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]',
    special: 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${map[type] || 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]'}`}>
      {type}
    </span>
  );
}

function CreateForm({ onCreated }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(missionCreateSchema),
    mode: 'onChange',
    defaultValues: {
      code: '',
      title: '',
      description: '',
      missionType: 'daily',
      targetCount: 1,
      rewardCoins: 0,
      isActive: true,
    },
  });

  const onSubmit = async (values) => {
    try {
      const res = await api.post('/admin/gamification/missions', {
        code: values.code.trim(),
        title: values.title.trim(),
        description: values.description.trim(),
        missionType: values.missionType,
        targetCount: Number(values.targetCount) || 1,
        rewardCoins: Number(values.rewardCoins) || 0,
        isActive: values.isActive,
      });
      toast.success('Mission created');
      reset();
      onCreated(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to create mission');
    }
  };

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4">
        <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">New mission</h3>
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Code *</label>
            <input
              {...register('code')}
              placeholder="mission_code"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono"
            />
            <FieldError error={errors.code} />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Title *</label>
            <input
              {...register('title')}
              placeholder="Title"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.title} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Type *</label>
            <select
              {...register('missionType')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              {MISSION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Target count</label>
            <input
              type="number"
              {...register('targetCount', { valueAsNumber: true })}
              placeholder="Target"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Reward coins</label>
            <input
              type="number"
              {...register('rewardCoins', { valueAsNumber: true })}
              placeholder="Coins"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Description *</label>
            <input
              {...register('description')}
              placeholder="Description"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.description} />
          </div>
          <div className="md:col-span-6 flex items-center justify-between">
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
              Create mission
            </button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function EditRow({ mission, onSaved, onCancel }) {
  const [title, setTitle] = useState(mission.title);
  const [description, setDescription] = useState(mission.description);
  const [missionType, setMissionType] = useState(mission.missionType || mission.type || 'daily');
  const [targetCount, setTargetCount] = useState(mission.targetCount ?? 1);
  const [rewardCoins, setRewardCoins] = useState(mission.rewardCoins ?? 0);
  const [isActive, setIsActive] = useState(mission.isActive);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if ((title || '').length < 2) return toast.error('Title must be at least 2 characters');
    if ((description || '').length < 2) return toast.error('Description must be at least 2 characters');
    setSaving(true);
    try {
      const diff = {};
      if (title !== mission.title) diff.title = title;
      if (description !== mission.description) diff.description = description;
      if (missionType !== (mission.missionType || mission.type)) diff.missionType = missionType;
      if (Number(targetCount) !== mission.targetCount) diff.targetCount = Number(targetCount);
      if (Number(rewardCoins) !== mission.rewardCoins) diff.rewardCoins = Number(rewardCoins);
      if (isActive !== mission.isActive) diff.isActive = isActive;
      if (Object.keys(diff).length === 0) {
        toast.info('No changes to save');
        setSaving(false);
        return;
      }
      const res = await api.patch(`/admin/gamification/missions/${mission.id}`, diff);
      toast.success('Mission updated');
      onSaved(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update mission');
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className="bg-[var(--ff-sunken)]">
      <td className="px-3 py-2 font-mono text-xs text-[var(--ff-text-2)] align-top">{mission.code}</td>
      <td className="px-3 py-2 align-top">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full mt-1 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-xs"
        />
      </td>
      <td className="px-3 py-2 align-top">
        <select
          value={missionType}
          onChange={(e) => setMissionType(e.target.value)}
          className="px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        >
          {MISSION_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </td>
      <td className="px-3 py-2 align-top">
        <input
          type="number"
          value={targetCount}
          onChange={(e) => setTargetCount(Number(e.target.value) || 1)}
          className="w-20 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        />
      </td>
      <td className="px-3 py-2 align-top">
        <input
          type="number"
          value={rewardCoins}
          onChange={(e) => setRewardCoins(Number(e.target.value) || 0)}
          className="w-20 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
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

export default function MissionsTab() {
  // List and filters are cached so reopening this tab shows the last list at
  // once while it refreshes in the background.
  const [rows, setRows] = useCachedState('gamification-missions:rows', []);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useCachedState('gamification-missions:type', '');
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useCachedState('gamification-missions:search', '');
  // Set when the last list load failed; cleared once a load succeeds. While a
  // retry runs the error panel stays up with its own "Trying again" state.
  const [loadError, setLoadError] = useState(false);
  const showSkeleton = loading && !loadError && !hasCached('gamification-missions:rows');
  // Not while the error panel is up: it shows its own retry progress.
  const isRefreshing = loading && !showSkeleton && !(loadError && rows.length === 0);
  // Stable functions; a slower response for an older filter is dropped.
  const { begin, isLatest } = useLatestRequest();

  const load = useCallback(async () => {
    const id = begin();
    try {
      setLoading(true);
      const params = {};
      if (filter) params.missionType = filter;
      const res = await api.get('/admin/gamification/missions', { params });
      if (!isLatest(id)) return;
      setRows(res.missions || []);
      setLoadError(false);
    } catch {
      if (!isLatest(id)) return;
      setLoadError(true);
    } finally {
      if (isLatest(id)) setLoading(false);
    }
  }, [filter, begin, isLatest, setRows]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      (r.code || '').toLowerCase().includes(q)
      || (r.title || '').toLowerCase().includes(q)
      || (r.description || '').toLowerCase().includes(q),
    );
  }, [rows, searchQuery]);

  const q = searchQuery.trim();
  const anyFilter = Boolean(q || filter);
  const clearFilters = () => {
    setSearchQuery('');
    setFilter('');
  };

  return (
    <div className="space-y-3">
      <CreateForm onCreated={(m) => setRows((prev) => [m, ...prev])} />

      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)]">
              Missions <span className="text-xs text-[var(--ff-text-2)]">({filteredRows.length})</span>
            </h3>
            <div className="flex items-center gap-2">
              <div className="relative w-56">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search missions"
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
                />
              </div>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              >
                <option value="">All types</option>
                {MISSION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {loadError && rows.length > 0 && <StaleNote onRetry={load} />}

          <div className="overflow-x-auto -mx-4">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
                <tr>
                  <th className="px-3 py-2.5 font-medium text-xs">Code</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Title</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Type</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Target</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Reward</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Status</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <tr key={i} aria-hidden="true">
                      {['w-20', 'w-36', 'w-14', 'w-10', 'w-12', 'w-14', 'w-10'].map((w, j) => (
                        <td key={j} className="px-3 py-3">
                          <div className={`h-3.5 ${w} animate-pulse rounded bg-[var(--ff-sunken)]`} />
                        </td>
                      ))}
                    </tr>
                  ))}
                {!showSkeleton && loadError && rows.length === 0 && (
                  <TableState colSpan={7}>
                    <ErrorState what="the missions" onRetry={load} retrying={loading} />
                  </TableState>
                )}
                {!showSkeleton && !(loadError && rows.length === 0) && filteredRows.length === 0 && !anyFilter && (
                  <TableState colSpan={7}>
                    <StatePanel art="box" title="No missions yet" text="Create the first mission above." />
                  </TableState>
                )}
                {!showSkeleton && !(loadError && rows.length === 0) && filteredRows.length === 0 && anyFilter && (
                  <TableState colSpan={7}>
                    <StatePanel
                      art="results"
                      title="No mission matches"
                      text={q ? `Nothing matches “${q}”. Try another word or clear the filters.` : 'Nothing in this filter. Try another one.'}
                      secondary={{ label: 'Clear filters', onClick: clearFilters }}
                    />
                  </TableState>
                )}
                {!showSkeleton &&
                  filteredRows.map((mission) =>
                    editingId === mission.id ? (
                      <EditRow
                        key={mission.id}
                        mission={mission}
                        onSaved={(updated) => {
                          setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                          setEditingId(null);
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    ) : (
                      <tr key={mission.id} className="hover:bg-[var(--ff-hover)]">
                        <td className="px-3 py-2.5 font-mono text-xs text-[var(--ff-text-2)]">{mission.code}</td>
                        <td className="px-3 py-2.5">
                          <div className="text-[var(--ff-text-1)]">{mission.title}</div>
                          <div className="text-[11px] text-[var(--ff-text-2)]">{mission.description}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <TypeBadge type={mission.missionType || mission.type} />
                        </td>
                        <td className="px-3 py-2.5 text-[var(--ff-text-1)]">
                          {formatNumber(mission.targetCount)}
                        </td>
                        <td className="px-3 py-2.5 text-[var(--ff-text-1)]">
                          {formatNumber(mission.rewardCoins)} coins
                        </td>
                        <td className="px-3 py-2.5">
                          {mission.isActive ? (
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
                            onClick={() => setEditingId(mission.id)}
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
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
