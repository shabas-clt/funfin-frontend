import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Card, CardContent } from '@/components/ui/card';
import { paymentsApi, errorText } from '@/api/paymentsApi';
import { formatNumber, formatShortDateTime } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import { Pager, SkeletonRows } from '@/components/admin/payments/PurchaseTable';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import { KIND_LABELS } from '@/components/admin/payments/badges';

const PAGE_SIZE = 30;

const ACTION_LABELS = {
  refund: 'Refunded',
  revoke: 'Revoked',
  restore: 'Restored',
  grant: 'Granted',
  recover_shortfall: 'Recovered coins',
  dismiss_shortfall: 'Dismissed shortfall',
};

const ACTION_CLASSES = {
  refund: 'text-[var(--ff-loss)]',
  revoke: 'text-[var(--ff-loss)]',
  restore: 'text-[var(--ff-profit)]',
  grant: 'text-[var(--ff-link)]',
};

// One readable line from the stored details.
function detailText(entry) {
  const d = entry.details || {};
  switch (entry.action) {
    case 'grant':
      if (entry.kind === 'course') return d.courseTitle;
      if (entry.kind === 'pro_signal') return d.days != null ? `${formatNumber(d.days)} days` : null;
      return `${formatNumber(d.coins)} coins`;
    case 'refund':
      return d.amount != null && Number.isFinite(Number(d.amount))
        ? `${(Number(d.amount) / 100).toFixed(2)} ${String(d.currency || '').toUpperCase()}`
        : null;
    case 'recover_shortfall':
      return `${formatNumber(d.recovered)} coins, ${formatNumber(d.remaining)} left`;
    case 'dismiss_shortfall':
      return `${formatNumber(d.shortfall)} coins written off`;
    default:
      return d.clawbackShortfall ? `${formatNumber(d.clawbackShortfall)} coins already spent` : null;
  }
}

export default function AuditTab({ onOpenUser }) {
  // Cached so coming back to this tab shows the last page at once and
  // refreshes it in the background.
  const [rows, setRows] = useCachedState('payments-audit:rows', []);
  const [total, setTotal] = useCachedState('payments-audit:total', 0);
  const [skip, setSkip] = useCachedState('payments-audit:skip', 0);
  const [loading, setLoading] = useState(true);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  const showSkeleton = loading && !hasCached('payments-audit:rows');
  const isRefreshing = loading && !showSkeleton;
  const { begin: beginRequest, isLatest } = useLatestRequest();
  const restorePage = usePageRestore();

  const load = useCallback(
    async (nextSkip = 0) => {
      const id = beginRequest();
      setLoading(true);
      try {
        const res = await paymentsApi.audit({ skip: nextSkip, limit: PAGE_SIZE });
        if (!isLatest(id)) return;
        setRows(res.entries || []);
        setTotal(res.total || 0);
        setSkip(nextSkip);
        setLoadError(false);
      } catch (err) {
        if (!isLatest(id)) return;
        setLoadError(true);
        setTries((n) => n + 1);
        toast.error(errorText(err, 'Couldn’t load the audit log'));
      } finally {
        if (isLatest(id)) setLoading(false);
      }
    },
    [beginRequest, isLatest, setRows, setTotal, setSkip],
  );

  useEffect(() => {
    // On open, refresh the page the admin was on.
    load(restorePage(skip, [load]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const retry = () => load(skip);

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4 space-y-3">
        {loadError && rows.length > 0 && <StaleNote onRetry={retry} />}
        <div className="overflow-x-auto -mx-4">
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
              <tr>
                <th className="px-4 py-2.5 font-medium text-xs">When</th>
                <th className="px-4 py-2.5 font-medium text-xs">Admin</th>
                <th className="px-4 py-2.5 font-medium text-xs">Action</th>
                <th className="px-4 py-2.5 font-medium text-xs">User</th>
                <th className="px-4 py-2.5 font-medium text-xs">Reason</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
              {showSkeleton && !loadError && <SkeletonRows cols={5} />}
              {(!showSkeleton || loadError) && rows.length === 0 && (
                <TableState colSpan={5}>
                  {loadError ? (
                    <ErrorState compact what="the audit log" onRetry={retry} retrying={loading} tries={tries} />
                  ) : (
                    <StatePanel
                      compact
                      art="clear"
                      title="No admin actions yet"
                      text="Refunds, revokes, restores and grants are logged here with their reason."
                    />
                  )}
                </TableState>
              )}
              {!showSkeleton &&
                rows.map((e) => (
                  <tr key={e.id} className="align-top">
                    <td className="px-4 py-2.5 text-[var(--ff-text-2)] whitespace-nowrap">{formatShortDateTime(e.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      <div className="text-[var(--ff-text-1)]">{e.adminName}</div>
                      <div className="text-[11px] text-[var(--ff-text-2)]">{e.adminEmail}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className={`font-medium ${ACTION_CLASSES[e.action] || 'text-[var(--ff-text-1)]'}`}>
                        {ACTION_LABELS[e.action] || e.action} {e.kind && KIND_LABELS[e.kind]}
                      </div>
                      {detailText(e) && <div className="text-[11px] text-[var(--ff-text-2)]">{detailText(e)}</div>}
                    </td>
                    <td className="px-4 py-2.5">
                      {e.userId ? (
                        <button type="button" onClick={() => onOpenUser(e.userId)} className="text-left hover:underline">
                          <div className="text-[var(--ff-text-1)]">{e.userName || '—'}</div>
                          <div className="text-[11px] text-[var(--ff-text-2)]">{e.userEmail}</div>
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ff-text-1)] max-w-md">{e.reason}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <Pager skip={skip} total={total} pageSize={PAGE_SIZE} loading={loading} onPage={load} />
      </CardContent>
    </Card>
  );
}
