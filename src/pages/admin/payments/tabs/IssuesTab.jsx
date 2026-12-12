import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Card, CardContent } from '@/components/ui/card';
import { paymentsApi, errorText } from '@/api/paymentsApi';
import { formatNumber, formatShortDateTime } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import ActionDialog from '@/components/admin/payments/ActionDialog';
import { Pager, SkeletonRows } from '@/components/admin/payments/PurchaseTable';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import { ChannelBadge, refundReasonLabel, selectClass } from '@/components/admin/payments/badges';

const PAGE_SIZE = 20;

// A coin purchase was refunded after the user had already spent some of the
// coins, so the refund could not take them all back. Recover takes what the
// user has now; Dismiss accepts the loss.
export default function IssuesTab({ onOpenUser }) {
  // List, filter and page are cached, so coming back to this tab shows the
  // last list at once and refreshes it in the background.
  const [state, setState] = useCachedState('payments-issues:state', 'open');
  const [rows, setRows] = useCachedState('payments-issues:rows', []);
  const [total, setTotal] = useCachedState('payments-issues:total', 0);
  const [skip, setSkip] = useCachedState('payments-issues:skip', 0);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState(null);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  const showSkeleton = loading && !hasCached('payments-issues:rows');
  const isRefreshing = loading && !showSkeleton;
  const { begin: beginRequest, isLatest } = useLatestRequest();
  const restorePage = usePageRestore();

  const load = useCallback(
    async (nextSkip = 0) => {
      const id = beginRequest();
      setLoading(true);
      try {
        const res = await paymentsApi.issues({ state, skip: nextSkip, limit: PAGE_SIZE });
        if (!isLatest(id)) return;
        const list = res.issues || [];
        const count = res.total || 0;
        // Resolving the last issue on a page leaves it empty: go to the last real page.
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
        toast.error(errorText(err, 'Couldn’t load refund issues'));
      } finally {
        if (isLatest(id)) setLoading(false);
      }
    },
    [state, beginRequest, isLatest, setRows, setTotal, setSkip],
  );

  useEffect(() => {
    // On open, refresh the page the admin was on; after a filter change, go
    // back to the first page.
    load(restorePage(skip, [load]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const open = (row, type) => {
    const recover = type === 'recover';
    const take = Math.min(row.walletBalance, row.clawbackShortfall);
    setAction({
      title: recover ? 'Recover coins' : 'Dismiss issue',
      confirmLabel: recover ? `Take ${formatNumber(take)} coins` : 'Dismiss',
      danger: recover,
      description: recover ? (
        <p>
          Takes {formatNumber(take)} of the missing {formatNumber(row.clawbackShortfall)} coins from{' '}
          {row.userName}'s current balance ({formatNumber(row.walletBalance)}).
          {take < row.clawbackShortfall && ' The rest stays open.'}
        </p>
      ) : (
        <p>Closes the issue and accepts the loss of {formatNumber(row.clawbackShortfall)} coins.</p>
      ),
      run: async (reason) => {
        try {
          if (recover) await paymentsApi.recoverIssue(row.id, reason);
          else await paymentsApi.dismissIssue(row.id, reason);
          toast.success(recover ? 'Coins recovered' : 'Issue dismissed');
          load(skip);
        } catch (err) {
          toast.error(errorText(err, 'Action failed'));
          throw err;
        }
      },
    });
  };

  const retry = () => load(skip);

  // What the table shows with no rows: the load failed, nothing is open (the
  // default view), nothing at all, or nothing in the resolved filter.
  let emptyState;
  if (loadError) {
    emptyState = <ErrorState compact what="the refund issues" onRetry={retry} retrying={loading} tries={tries} />;
  } else if (state === 'resolved') {
    emptyState = (
      <StatePanel
        compact
        art="results"
        title="No resolved issues"
        text="Nothing in this filter. Try another one."
        secondary={{ label: 'Show open issues', onClick: () => setState('open') }}
      />
    );
  } else {
    emptyState = (
      <StatePanel
        compact
        art="clear"
        title={state === 'open' ? 'No open payment issues' : 'No payment issues'}
        text="A refunded coin purchase whose coins were already spent shows up here."
      />
    );
  }

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <p className="text-sm text-[var(--ff-text-2)]">
            Coin purchases refunded after the user had spent the coins. Recover takes coins from their
            current balance; Dismiss accepts the loss.
          </p>
          <select value={state} onChange={(e) => setState(e.target.value)} className={selectClass}>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="all">All</option>
          </select>
        </div>

        {loadError && rows.length > 0 && <StaleNote onRetry={retry} />}
        <div className="overflow-x-auto -mx-4">
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
              <tr>
                <th className="px-4 py-2.5 font-medium text-xs">Refunded</th>
                <th className="px-4 py-2.5 font-medium text-xs">User</th>
                <th className="px-4 py-2.5 font-medium text-xs">Purchase</th>
                <th className="px-4 py-2.5 font-medium text-right text-xs">Taken back</th>
                <th className="px-4 py-2.5 font-medium text-right text-xs">Missing</th>
                <th className="px-4 py-2.5 font-medium text-right text-xs">Balance now</th>
                <th className="px-4 py-2.5 font-medium text-right text-xs">Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
              {showSkeleton && !loadError && <SkeletonRows cols={7} />}
              {(!showSkeleton || loadError) && rows.length === 0 && <TableState colSpan={7}>{emptyState}</TableState>}
              {!showSkeleton &&
                rows.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="px-4 py-2.5 text-[var(--ff-text-2)] whitespace-nowrap">
                      {formatShortDateTime(row.refundedAt)}
                      <div className="text-[11px]">{refundReasonLabel(row.refundReason)}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <button type="button" onClick={() => onOpenUser(row.userId)} className="text-left hover:underline">
                        <div className="text-[var(--ff-text-1)]">{row.userName || '—'}</div>
                        <div className="text-[11px] text-[var(--ff-text-2)]">{row.userEmail}</div>
                      </button>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="text-[var(--ff-text-1)]">{row.item}</div>
                      <ChannelBadge channel={row.channel} test={row.testPurchase} />
                    </td>
                    <td className="px-4 py-2.5 text-right">{formatNumber(row.coinsClawedBack)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-[var(--ff-on-warning-soft)]">
                      {formatNumber(row.clawbackShortfall)}
                    </td>
                    <td className="px-4 py-2.5 text-right">{formatNumber(row.walletBalance)}</td>
                    <td className="px-4 py-2.5 text-right">
                      {row.shortfallResolution ? (
                        <span className="text-xs text-[var(--ff-text-2)] capitalize">
                          {row.shortfallResolution} {formatShortDateTime(row.shortfallResolvedAt)}
                        </span>
                      ) : (
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            disabled={row.walletBalance <= 0}
                            title={row.walletBalance <= 0 ? 'The user has no coins right now' : undefined}
                            onClick={() => open(row, 'recover')}
                            className="h-8 px-2.5 rounded-md text-xs font-medium text-[var(--ff-loss)] hover:bg-[var(--ff-loss-soft)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                          >
                            Recover
                          </button>
                          <button
                            type="button"
                            onClick={() => open(row, 'dismiss')}
                            className="h-8 px-2.5 rounded-md text-xs font-medium text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <Pager skip={skip} total={total} pageSize={PAGE_SIZE} loading={loading} onPage={load} />
      </CardContent>
      <ActionDialog action={action} onClose={() => setAction(null)} />
    </Card>
  );
}
