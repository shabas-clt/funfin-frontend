import { useEffect, useState, useCallback, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Loader2, Save, Coins } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import { funcoinPriceSchema } from '@/lib/validation/schemas';
import { formatInr, formatUsd, formatShortDateTime } from '@/lib/format';
import FieldError from '@/components/shared/FieldError';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';

const PAGE_SIZE = 10;

export default function PricingTab() {
  // Rate and history are cached so reopening this tab shows them at once
  // while they refresh. Each card shows as soon as its own request returns.
  const [current, setCurrent] = useCachedState('funcoin-pricing:current', null);
  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [history, setHistory] = useCachedState('funcoin-pricing:history', []);
  const [historyTotal, setHistoryTotal] = useCachedState('funcoin-pricing:historyTotal', 0);
  const [skip, setSkip] = useCachedState('funcoin-pricing:skip', 0);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const showCurrentSkeleton = loadingCurrent && !hasCached('funcoin-pricing:current');
  const showHistorySkeleton = loadingHistory && !hasCached('funcoin-pricing:history');
  const isRefreshingHistory = loadingHistory && !showHistorySkeleton;
  // Stable functions; a slower response for an older history page is dropped.
  const { begin, isLatest } = useLatestRequest();
  // The history page restored on open.
  const restoredSkip = useRef(skip);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: yupResolver(funcoinPriceSchema),
    mode: 'onChange',
    defaultValues: {
      pricePerCoin: current?.pricePerCoin ?? '',
      pricePerCoinUsd: current?.pricePerCoinUsd ?? '',
      note: '',
    },
  });
  // A background refresh fills the form only while the admin has not typed
  // in it, so it never overwrites a price being entered.
  const isDirtyRef = useRef(false);
  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  const loadCurrent = useCallback(async () => {
    try {
      setLoadingCurrent(true);
      const res = await api.get('/funcoin/price');
      setCurrent(res);
      if (!isDirtyRef.current) {
        reset({
          pricePerCoin: res?.pricePerCoin ?? '',
          pricePerCoinUsd: res?.pricePerCoinUsd ?? '',
          note: '',
        });
      }
    } catch {
      toast.error('Failed to load current price');
    } finally {
      setLoadingCurrent(false);
    }
  }, [reset, setCurrent]);

  const loadHistory = useCallback(async (nextSkip = 0) => {
    const id = begin();
    try {
      setLoadingHistory(true);
      const res = await api.get('/funcoin/pricing-history', {
        params: { skip: nextSkip, limit: PAGE_SIZE },
      });
      if (!isLatest(id)) return;
      setHistory(res.history || []);
      setHistoryTotal(res.total || 0);
      setSkip(nextSkip);
    } catch {
      if (!isLatest(id)) return;
      toast.error('Failed to load pricing history');
    } finally {
      if (isLatest(id)) setLoadingHistory(false);
    }
  }, [begin, isLatest, setHistory, setHistoryTotal, setSkip]);

  useEffect(() => {
    loadCurrent();
    // On open, refresh the history page the admin was on.
    loadHistory(restoredSkip.current);
  }, [loadCurrent, loadHistory]);

  const onSubmit = async (values) => {
    try {
      const body = {
        pricePerCoin: Number(values.pricePerCoin),
        note: values.note?.trim() || undefined,
      };
      // When admin supplies USD, treat as canonical (backend derives INR).
      if (values.pricePerCoinUsd !== '' && values.pricePerCoinUsd != null) {
        body.pricePerCoinUsd = Number(values.pricePerCoinUsd);
      }
      const res = await api.patch('/funcoin/price', body);
      setCurrent(res);
      toast.success('Price updated');
      reset({
        pricePerCoin: res?.pricePerCoin ?? '',
        pricePerCoinUsd: res?.pricePerCoinUsd ?? '',
        note: '',
      });
      // Refresh history from the top because a new row now exists.
      loadHistory(0);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update price');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <Card className="lg:col-span-2 bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--ff-warning-soft)] flex items-center justify-center">
              <Coins className="w-5 h-5 text-[var(--ff-star)]" />
            </div>
            <div>
              <div className="text-sm text-[var(--ff-text-2)]">Current rate</div>
              <div className="text-[28px] font-bold leading-tight tracking-tight tabular-nums text-[var(--ff-text-1)]">
                {showCurrentSkeleton
                  ? '—'
                  : current?.pricePerCoinUsd != null
                  ? formatUsd(current.pricePerCoinUsd)
                  : formatInr(current?.pricePerCoin)}
                <span className="text-sm text-[var(--ff-text-2)] font-medium"> / coin</span>
              </div>
              {!showCurrentSkeleton && current?.pricePerCoinUsd != null && (
                <div className="text-xs text-[var(--ff-text-3)]">≈ {formatInr(current?.pricePerCoin)}</div>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                New price (USD per coin) — canonical
              </label>
              <input
                type="number"
                step="0.0001"
                {...register('pricePerCoinUsd', { valueAsNumber: true })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
                placeholder="e.g. 0.012"
                disabled={isSubmitting}
              />
              <FieldError error={errors.pricePerCoinUsd} />
              <p className="mt-1 text-[11px] text-[var(--ff-text-3)]">
                Leave empty to set INR canonically; backend derives the other.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                New price (INR per coin) — required, derived if USD given
              </label>
              <input
                type="number"
                step="0.01"
                {...register('pricePerCoin', { valueAsNumber: true })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
                placeholder="e.g. 1.00"
                disabled={isSubmitting}
              />
              <FieldError error={errors.pricePerCoin} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                Note (optional)
              </label>
              <input
                type="text"
                {...register('note')}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
                placeholder="Why are you changing it?"
                disabled={isSubmitting}
              />
              <FieldError error={errors.note} />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save price
            </button>
            <p className="text-[11px] text-[var(--ff-text-2)]">
              This is the rate new purchases and course funcoin-equivalents use.
              Existing purchases retain their original rate.
            </p>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3 bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)]">History</h3>
            <div className="text-xs text-[var(--ff-text-2)]">
              {historyTotal} change{historyTotal === 1 ? '' : 's'}
            </div>
          </div>

          {showHistorySkeleton ? (
            <div className="h-40 flex items-center justify-center text-sm text-[var(--ff-text-2)]">
              <Loader2 className="w-4 h-4 animate-spin" /> <span className="ml-2">Loading…</span>
            </div>
          ) : history.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-sm text-[var(--ff-text-2)]">
              No price changes yet.
            </div>
          ) : (
            <div className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshingHistory ? 'opacity-60' : ''}`}>
              {history.map((row) => (
                <div key={row.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[var(--ff-text-1)]">
                      {row.pricePerCoinUsd != null
                        ? formatUsd(row.pricePerCoinUsd)
                        : formatInr(row.pricePerCoin)}
                    </div>
                    {row.pricePerCoinUsd != null && (
                      <div className="text-[11px] text-[var(--ff-text-3)]">≈ {formatInr(row.pricePerCoin)}</div>
                    )}
                    {row.note && (
                      <div className="text-xs text-[var(--ff-text-2)] mt-0.5">
                        {row.note}
                      </div>
                    )}
                  </div>
                  <div className="text-right text-[11px] text-[var(--ff-text-2)] whitespace-nowrap">
                    {formatShortDateTime(row.effectiveAt || row.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {historyTotal > PAGE_SIZE && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={skip === 0 || loadingHistory}
                onClick={() => loadHistory(Math.max(0, skip - PAGE_SIZE))}
                className="text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={skip + PAGE_SIZE >= historyTotal || loadingHistory}
                onClick={() => loadHistory(skip + PAGE_SIZE)}
                className="text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
              >
                Next
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
