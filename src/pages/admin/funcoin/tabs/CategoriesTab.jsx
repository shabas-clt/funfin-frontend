import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Loader2, Plus, Save, X, Edit2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import {
  funcoinCategoryCreateSchema,
  funcoinCategoryUpdateSchema,
} from '@/lib/validation/schemas';
import FieldError from '@/components/shared/FieldError';
import { useCachedState, hasCached } from '@/lib/pageCache';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import { SkeletonRows } from '@/components/admin/payments/PurchaseTable';

function KindBadge({ kind }) {
  const cls =
    kind === 'earn'
      ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
      : 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${cls}`}>
      {kind}
    </span>
  );
}

function EditRow({ category, onSaved, onCancel }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(funcoinCategoryUpdateSchema),
    mode: 'onChange',
    defaultValues: {
      name: category.name,
      kind: category.kind,
      description: category.description || '',
      isActive: category.isActive,
      sortOrder: category.sortOrder ?? 0,
    },
  });

  const onSubmit = async (values) => {
    // Only send fields that actually changed so we don't overwrite fields
    // the admin didn't touch.
    const diff = {};
    if (values.name !== category.name) diff.name = values.name;
    if (values.kind !== category.kind) diff.kind = values.kind;
    if ((values.description || '') !== (category.description || '')) {
      diff.description = values.description || '';
    }
    if (values.isActive !== category.isActive) diff.isActive = values.isActive;
    if (Number(values.sortOrder) !== (category.sortOrder ?? 0)) {
      diff.sortOrder = Number(values.sortOrder);
    }
    if (Object.keys(diff).length === 0) {
      toast.info('No changes to save');
      return;
    }
    try {
      const res = await api.patch(`/funcoin/categories/${category.code}`, diff);
      toast.success('Category updated');
      onSaved(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update category');
    }
  };

  return (
    <tr className="bg-[var(--ff-primary-soft)]">
      <td className="px-3 py-2 align-top text-xs font-mono text-[var(--ff-text-2)]">
        {category.code}
      </td>
      <td className="px-3 py-2 align-top">
        <input
          {...register('name')}
          className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        />
        <FieldError error={errors.name} />
      </td>
      <td className="px-3 py-2 align-top">
        <select
          {...register('kind')}
          className="px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        >
          <option value="earn">earn</option>
          <option value="spend">spend</option>
        </select>
      </td>
      <td className="px-3 py-2 align-top">
        <input
          {...register('description')}
          className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
          placeholder="(optional)"
        />
      </td>
      <td className="px-3 py-2 align-top">
        <input
          type="number"
          {...register('sortOrder', { valueAsNumber: true })}
          className="w-20 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        />
      </td>
      <td className="px-3 py-2 align-top">
        <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-2)]">
          <input type="checkbox" {...register('isActive')} />
          Active
        </label>
      </td>
      <td className="px-3 py-2 align-top">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting}
            className="inline-flex h-8 items-center gap-1 px-2.5 rounded bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white text-xs disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Save className="w-3 h-3" />
            )}
            Save
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="inline-flex h-8 items-center gap-1 px-2.5 rounded bg-[var(--ff-sunken)] text-[var(--ff-text-2)] text-xs disabled:opacity-60"
          >
            <X className="w-3 h-3" /> Cancel
          </button>
        </div>
      </td>
    </tr>
  );
}

function CreateForm({ onCreated }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(funcoinCategoryCreateSchema),
    mode: 'onChange',
    defaultValues: {
      code: '',
      name: '',
      kind: 'earn',
      description: '',
      isActive: true,
      sortOrder: 0,
    },
  });

  const onSubmit = async (values) => {
    try {
      const res = await api.post('/funcoin/categories', {
        ...values,
        description: values.description?.trim() || undefined,
        sortOrder: Number(values.sortOrder) || 0,
      });
      toast.success('Category created');
      reset();
      onCreated(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to create category');
    }
  };

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4">
        <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">
          New category
        </h3>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="grid grid-cols-1 md:grid-cols-6 gap-3"
        >
          <div className="md:col-span-1">
            <input
              {...register('code')}
              placeholder="code"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono"
            />
            <FieldError error={errors.code} />
          </div>
          <div className="md:col-span-2">
            <input
              {...register('name')}
              placeholder="Display name"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.name} />
          </div>
          <div>
            <select
              {...register('kind')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              <option value="earn">earn</option>
              <option value="spend">spend</option>
            </select>
          </div>
          <div>
            <input
              type="number"
              {...register('sortOrder', { valueAsNumber: true })}
              placeholder="Order"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Add
            </button>
          </div>
          <div className="md:col-span-6">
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

export default function CategoriesTab() {
  // Cached so reopening this tab shows the last list at once while it
  // refreshes in the background.
  const [rows, setRows] = useCachedState('funcoin-categories:rows', []);
  const [loading, setLoading] = useState(true);
  const [editingCode, setEditingCode] = useState(null);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  const showSkeleton = loading && !hasCached('funcoin-categories:rows');
  const isRefreshing = loading && !showSkeleton;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/funcoin/categories');
      setRows(res.categories || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
      setTries((n) => n + 1);
      toast.error('Couldn’t load the categories');
    } finally {
      setLoading(false);
    }
  }, [setRows]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreated = (newRow) => {
    setRows((prev) => {
      // Keep order stable-ish by sortOrder then name.
      const next = [...prev, newRow];
      next.sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          String(a.name).localeCompare(String(b.name)),
      );
      return next;
    });
  };

  const handleSaved = (updated) => {
    setRows((prev) => prev.map((r) => (r.code === updated.code ? updated : r)));
    setEditingCode(null);
  };

  return (
    <div className="space-y-3">
      <CreateForm onCreated={handleCreated} />

      {loadError && rows.length > 0 && <StaleNote onRetry={load} />}
      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-0 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
              <tr>
                <th className="px-3 py-2.5 font-medium text-xs">Code</th>
                <th className="px-3 py-2.5 font-medium text-xs">Name</th>
                <th className="px-3 py-2.5 font-medium text-xs">Kind</th>
                <th className="px-3 py-2.5 font-medium text-xs">Description</th>
                <th className="px-3 py-2.5 font-medium text-xs">Order</th>
                <th className="px-3 py-2.5 font-medium text-xs">Status</th>
                <th className="px-3 py-2.5 font-medium text-xs">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
              {showSkeleton && !loadError && <SkeletonRows cols={7} rows={5} />}
              {(!showSkeleton || loadError) && rows.length === 0 && (
                <TableState colSpan={7}>
                  {loadError ? (
                    <ErrorState compact what="the categories" onRetry={load} retrying={loading} tries={tries} />
                  ) : (
                    <StatePanel
                      compact
                      art="box"
                      title="No categories yet"
                      text="Add the first earn or spend category with the form above."
                    />
                  )}
                </TableState>
              )}
              {!showSkeleton &&
                rows.map((row) =>
                  editingCode === row.code ? (
                    <EditRow
                      key={row.code}
                      category={row}
                      onSaved={handleSaved}
                      onCancel={() => setEditingCode(null)}
                    />
                  ) : (
                    <tr key={row.code} className="hover:bg-[var(--ff-hover)]">
                      <td className="px-3 py-2.5 font-mono text-xs text-[var(--ff-text-2)]">{row.code}</td>
                      <td className="px-3 py-2.5 text-[var(--ff-text-1)]">{row.name}</td>
                      <td className="px-3 py-2.5">
                        <KindBadge kind={row.kind} />
                      </td>
                      <td className="px-3 py-2.5 text-[var(--ff-text-2)]">
                        {row.description || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--ff-text-2)]">
                        {row.sortOrder ?? 0}
                      </td>
                      <td className="px-3 py-2.5">
                        {row.isActive ? (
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
                          onClick={() => setEditingCode(row.code)}
                          className="inline-flex items-center gap-1 text-xs text-[var(--ff-link)] hover:underline"
                        >
                          <Edit2 className="w-3 h-3" />
                          Edit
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
