import { useEffect, useState, useCallback, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Loader2, Plus, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import { funcoinTransactionCreateSchema } from '@/lib/validation/schemas';
import FieldError from '@/components/shared/FieldError';
import { formatNumber, formatShortDateTime } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import { Pager, SkeletonRows } from '@/components/admin/payments/PurchaseTable';

const PAGE_SIZE = 20;

function CreateForm({ categories, categoriesError, onCreated }) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(funcoinTransactionCreateSchema),
    mode: 'onChange',
    defaultValues: {
      userId: '',
      kind: 'earn',
      categoryCode: '',
      coins: '',
      referenceType: '',
      referenceId: '',
      referenceTitle: '',
      notes: '',
    },
  });

  const kind = watch('kind');
  const filteredCategories = categories.filter((c) => c.kind === kind && c.isActive);

  // If the selected category's kind no longer matches, clear it so the
  // admin has to re-pick. This avoids a backend 400 "kind must match".
  useEffect(() => {
    setValue('categoryCode', '');
  }, [kind, setValue]);

  const onSubmit = async (values) => {
    try {
      const payload = {
        userId: values.userId.trim(),
        kind: values.kind,
        categoryCode: values.categoryCode,
        coins: Number(values.coins),
      };
      if (values.referenceType?.trim()) payload.referenceType = values.referenceType.trim();
      if (values.referenceId?.trim()) payload.referenceId = values.referenceId.trim();
      if (values.referenceTitle?.trim()) payload.referenceTitle = values.referenceTitle.trim();
      if (values.notes?.trim()) payload.notes = values.notes.trim();

      const res = await api.post('/funcoin/transactions', payload);
      toast.success(
        `${kind === 'earn' ? 'Credited' : 'Debited'} ${res.coins} coins — balance ${res.balanceAfter}`,
      );
      reset({ ...values, coins: '', referenceType: '', referenceId: '', referenceTitle: '', notes: '' });
      onCreated();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to record transaction');
    }
  };

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4">
        <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">
          Record adjustment
        </h3>
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <div className="md:col-span-2">
            <input
              {...register('userId')}
              placeholder="User ID (MongoDB _id)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono"
            />
            <FieldError error={errors.userId} />
          </div>
          <div>
            <select
              {...register('kind')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              <option value="earn">Earn</option>
              <option value="spend">Spend</option>
            </select>
          </div>
          <div>
            <select
              {...register('categoryCode')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              <option value="">{categoriesError && !categories.length ? 'Couldn’t load the categories' : 'Select category…'}</option>
              {filteredCategories.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            <FieldError error={errors.categoryCode} />
          </div>
          <div>
            <input
              type="number"
              {...register('coins', { valueAsNumber: true })}
              placeholder="Coins"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.coins} />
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
              Record
            </button>
          </div>

          <div className="md:col-span-2">
            <input
              {...register('referenceType')}
              placeholder="Reference type (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <input
              {...register('referenceId')}
              placeholder="Reference id (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <input
              {...register('referenceTitle')}
              placeholder="Reference title (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>

          <div className="md:col-span-6">
            <input
              {...register('notes')}
              placeholder="Notes (why are you adjusting?)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.notes} />
          </div>
        </form>
        <p className="text-[11px] text-[var(--ff-text-2)] mt-3">
          These adjustments go through the same wallet service as regular events, so
          the balance is always consistent.
        </p>
      </CardContent>
    </Card>
  );
}

function KindIcon({ kind }) {
  if (kind === 'earn') return <ArrowDownCircle className="w-4 h-4 text-[var(--ff-profit)]" />;
  return <ArrowUpCircle className="w-4 h-4 text-[var(--ff-loss)]" />;
}

export default function TransactionsTab() {
  // Ledger page, filters and categories are cached so reopening this tab
  // shows the last page at once while it refreshes in the background.
  const [rows, setRows] = useCachedState('funcoin-transactions:rows', []);
  const [total, setTotal] = useCachedState('funcoin-transactions:total', 0);
  const [skip, setSkip] = useCachedState('funcoin-transactions:skip', 0);
  const [kindFilter, setKindFilter] = useCachedState('funcoin-transactions:kind', '');
  const [userIdFilter, setUserIdFilter] = useCachedState('funcoin-transactions:userId', '');
  const [userIdInput, setUserIdInput] = useCachedState('funcoin-transactions:userIdInput', '');
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useCachedState('funcoin-transactions:categories', []);
  const [categoriesError, setCategoriesError] = useState(false);
  // Set when the last ledger load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  const showSkeleton = loading && !hasCached('funcoin-transactions:rows');
  const isRefreshing = loading && !showSkeleton;
  // Stable functions; a slower response for an older page or filter is dropped.
  const { begin, isLatest } = useLatestRequest();
  // The filters the shown page belongs to, and the page restored on open.
  const filterKey = `${kindFilter}|${userIdFilter}`;
  const pageFilterKey = useRef(filterKey);
  const restoredSkip = useRef(skip);

  const load = useCallback(
    async (nextSkip = 0) => {
      const id = begin();
      try {
        setLoading(true);
        const params = { skip: nextSkip, limit: PAGE_SIZE };
        if (kindFilter) params.kind = kindFilter;
        if (userIdFilter) params.user_id = userIdFilter;
        const res = await api.get('/funcoin/transactions', { params });
        if (!isLatest(id)) return;
        const list = res.transactions || [];
        const count = res.total || 0;
        // A page past the end: go to the last real page.
        if (!list.length && nextSkip > 0 && count > 0) {
          load(Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE);
          return;
        }
        setRows(list);
        setTotal(count);
        setSkip(nextSkip);
        setLoadError(false);
      } catch (err) {
        if (!isLatest(id)) return;
        setLoadError(true);
        setTries((n) => n + 1);
        toast.error(typeof err === 'string' ? err : 'Couldn’t load the transactions');
      } finally {
        if (isLatest(id)) setLoading(false);
      }
    },
    [kindFilter, userIdFilter, begin, isLatest, setRows, setTotal, setSkip],
  );

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/funcoin/categories');
        setCategories(res.categories || []);
        setCategoriesError(false);
      } catch {
        // Non-fatal: the ledger still works; the form's category list says it failed.
        setCategoriesError(true);
      }
    })();
  }, [setCategories]);

  useEffect(() => {
    // On open, refresh the page the admin was on; after a filter change, go
    // back to the first page.
    const keepPage = pageFilterKey.current === filterKey;
    pageFilterKey.current = filterKey;
    load(keepPage ? restoredSkip.current : 0);
  }, [load, filterKey]);

  const filtered = !!(kindFilter || userIdFilter);
  const resetAllFilters = () => {
    setKindFilter('');
    setUserIdInput('');
    setUserIdFilter('');
  };
  const retry = () => load(skip);

  return (
    <div className="space-y-3">
      <CreateForm categories={categories} categoriesError={categoriesError} onCreated={() => load(0)} />

      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mr-auto">
              Ledger <span className="text-xs text-[var(--ff-text-2)]">({total})</span>
              {loadError && rows.length > 0 && <StaleNote onRetry={retry} className="mt-0.5 font-normal" />}
            </h3>
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              <option value="">All kinds</option>
              <option value="earn">Earn</option>
              <option value="spend">Spend</option>
            </select>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setUserIdFilter(userIdInput.trim());
              }}
              className="flex gap-2"
            >
              <input
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                placeholder="Filter by user ID"
                className="px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-lg bg-[var(--ff-sunken)] text-[var(--ff-text-1)] text-sm"
              >
                Apply
              </button>
              {userIdFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setUserIdInput('');
                    setUserIdFilter('');
                  }}
                  className="h-9 px-3 rounded-lg text-sm text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]"
                >
                  Clear
                </button>
              )}
            </form>
          </div>

          <div className="overflow-x-auto -mx-4">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
                <tr>
                  <th className="px-4 py-2.5 font-medium text-xs">When</th>
                  <th className="px-4 py-2.5 font-medium text-xs">User</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Kind</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Category</th>
                  <th className="px-4 py-2.5 font-medium text-right text-xs">Coins</th>
                  <th className="px-4 py-2.5 font-medium text-right text-xs">Balance</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Reference</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton && !loadError && <SkeletonRows cols={7} />}
                {(!showSkeleton || loadError) && rows.length === 0 && (
                  <TableState colSpan={7}>
                    {loadError ? (
                      <ErrorState compact what="the transactions" onRetry={retry} retrying={loading} tries={tries} />
                    ) : filtered ? (
                      <StatePanel
                        compact
                        art="results"
                        title="No transaction matches"
                        text={
                          userIdFilter
                            ? `Nothing matches “${userIdFilter}”. Try another user id or clear the filters.`
                            : 'Nothing in this filter. Try another one.'
                        }
                        secondary={{ label: 'Clear filters', onClick: resetAllFilters }}
                      />
                    ) : (
                      <StatePanel
                        compact
                        art="payments"
                        title="No transactions yet"
                        text="Coins earned and spent in the app, and adjustments you record above, show up here."
                      />
                    )}
                  </TableState>
                )}
                {!showSkeleton &&
                  rows.map((row) => (
                    <tr key={row.id} className="hover:bg-[var(--ff-hover)]">
                      <td className="px-4 py-2.5 text-[var(--ff-text-2)] whitespace-nowrap">
                        {formatShortDateTime(row.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-mono text-[var(--ff-text-2)]">
                        {row.userId}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="inline-flex items-center gap-1.5">
                          <KindIcon kind={row.kind} />
                          <span className="capitalize">{row.kind}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-1)]">
                        {row.categoryName}
                        <div className="text-[11px] text-[var(--ff-text-3)] font-mono">{row.categoryCode}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        <span
                          className={
                            row.kind === 'earn'
                              ? 'text-[var(--ff-profit)]'
                              : 'text-[var(--ff-loss)]'
                          }
                        >
                          {row.kind === 'earn' ? '+' : '−'}
                          {formatNumber(row.coins)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-[var(--ff-text-1)]">
                        {formatNumber(row.balanceAfter)}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-2)] text-xs">
                        {row.referenceTitle || row.referenceType || '—'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <Pager skip={skip} total={total} pageSize={PAGE_SIZE} loading={loading} onPage={load} />
        </CardContent>
      </Card>
    </div>
  );
}
