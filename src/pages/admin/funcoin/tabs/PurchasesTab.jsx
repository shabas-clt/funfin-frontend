import { useEffect, useState, useCallback, useRef } from 'react';
import { Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import { formatInr, formatUsd, formatNumber, formatShortDateTime } from '@/lib/format';
import PaymentInstrument from '@/components/shared/PaymentInstrument';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import { Pager, SkeletonRows } from '@/components/admin/payments/PurchaseTable';

const PAGE_SIZE = 20;

// Backend returns flat `paymentMethod` / `cardNetwork` / `cardLast4` / ... fields
// on FuncoinAdminPurchaseItem rather than a nested `paymentInstrument` object.
// Adapt to the PaymentInstrument component's expected shape so the visual is
// identical to the dashboard's recent-transactions table.
function toInstrument(row) {
  if (!row) return null;
  if (!row.paymentMethod && !row.vpa && !row.bank && !row.wallet) return null;
  return {
    method: row.paymentMethod,
    cardNetwork: row.cardNetwork,
    cardLast4: row.cardLast4,
    cardIssuer: row.cardIssuer,
    bank: row.bank,
    wallet: row.wallet,
    vpa: row.vpa,
  };
}

function StatusBadge({ status }) {
  const map = {
    paid: 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]',
    created: 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]',
    failed: 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]',
  };
  const cls = map[status] || 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize ${cls}`}>
      {status}
    </span>
  );
}

export default function PurchasesTab() {
  // List, page and filters are cached so reopening this tab shows the last
  // page at once while it refreshes in the background.
  const [rows, setRows] = useCachedState('funcoin-purchases:rows', []);
  const [total, setTotal] = useCachedState('funcoin-purchases:total', 0);
  const [skip, setSkip] = useCachedState('funcoin-purchases:skip', 0);
  const [loading, setLoading] = useState(true);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);

  const [statusFilter, setStatusFilter] = useCachedState('funcoin-purchases:status', '');
  const [usernameInput, setUsernameInput] = useCachedState('funcoin-purchases:usernameInput', '');
  const [usernameFilter, setUsernameFilter] = useCachedState('funcoin-purchases:username', '');
  const [fromDate, setFromDate] = useCachedState('funcoin-purchases:fromDate', '');
  const [toDate, setToDate] = useCachedState('funcoin-purchases:toDate', '');
  const [sortBy, setSortBy] = useCachedState('funcoin-purchases:sortBy', 'createdAt');
  const [sortOrder, setSortOrder] = useCachedState('funcoin-purchases:sortOrder', 'desc');
  const showSkeleton = loading && !hasCached('funcoin-purchases:rows');
  const isRefreshing = loading && !showSkeleton;
  // Stable functions; a slower response for an older page or filter is dropped.
  const { begin, isLatest } = useLatestRequest();
  // The filters the shown page belongs to, and the page restored on open.
  const filterKey = [statusFilter, usernameFilter, fromDate, toDate, sortBy, sortOrder].join('|');
  const pageFilterKey = useRef(filterKey);
  const restoredSkip = useRef(skip);

  const load = useCallback(
    async (nextSkip = 0) => {
      const id = begin();
      try {
        setLoading(true);
        const params = { skip: nextSkip, limit: PAGE_SIZE, sortBy, sortOrder };
        if (statusFilter) params.status = statusFilter;
        if (usernameFilter) params.username = usernameFilter;
        if (fromDate) params.fromDate = fromDate;
        if (toDate) params.toDate = toDate;
        const res = await api.get('/funcoin/purchases', { params });
        if (!isLatest(id)) return;
        const list = res.purchases || [];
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
        toast.error(typeof err === 'string' ? err : 'Couldn’t load the coin purchases');
      } finally {
        if (isLatest(id)) setLoading(false);
      }
    },
    [statusFilter, usernameFilter, fromDate, toDate, sortBy, sortOrder, begin, isLatest, setRows, setTotal, setSkip],
  );

  useEffect(() => {
    // On open, refresh the page the admin was on; after a filter or sort
    // change, go back to the first page.
    const keepPage = pageFilterKey.current === filterKey;
    pageFilterKey.current = filterKey;
    load(keepPage ? restoredSkip.current : 0);
  }, [load, filterKey]);

  // Sort order is not a filter: it never hides a purchase.
  const filtered = !!(statusFilter || usernameFilter || fromDate || toDate);
  const resetAllFilters = () => {
    setStatusFilter('');
    setUsernameInput('');
    setUsernameFilter('');
    setFromDate('');
    setToDate('');
  };
  const retry = () => load(skip);

  return (
    <div className="space-y-3">
      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setUsernameFilter(usernameInput.trim());
              }}
              className="relative flex-1 min-w-[180px]"
            >
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
              <input
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="Search user name or email"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              />
            </form>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              <option value="">All statuses</option>
              <option value="created">Created</option>
              <option value="paid">Paid</option>
              <option value="failed">Failed</option>
            </select>
            <input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [by, ord] = e.target.value.split(':');
                setSortBy(by);
                setSortOrder(ord);
              }}
              className="px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="createdAt:asc">Oldest first</option>
              <option value="amountInr:desc">Amount: high → low</option>
              <option value="amountInr:asc">Amount: low → high</option>
            </select>
          </div>

          {loadError && rows.length > 0 && <StaleNote onRetry={retry} />}
          <div className="overflow-x-auto -mx-4">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
                <tr>
                  <th className="px-4 py-2.5 font-medium text-xs">When</th>
                  <th className="px-4 py-2.5 font-medium text-xs">User</th>
                  <th className="px-4 py-2.5 font-medium text-right text-xs">Coins</th>
                  <th className="px-4 py-2.5 font-medium text-right text-xs">Amount</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Rate</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Payment</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Status</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton && !loadError && <SkeletonRows cols={7} />}
                {(!showSkeleton || loadError) && rows.length === 0 && (
                  <TableState colSpan={7}>
                    {loadError ? (
                      <ErrorState compact what="the coin purchases" onRetry={retry} retrying={loading} tries={tries} />
                    ) : filtered ? (
                      <StatePanel
                        compact
                        art="results"
                        title="No purchase matches"
                        text={
                          usernameFilter
                            ? `Nothing matches “${usernameFilter}”. Try another word or clear the filters.`
                            : 'Nothing in this filter. Try another one.'
                        }
                        secondary={{ label: 'Clear filters', onClick: resetAllFilters }}
                      />
                    ) : (
                      <StatePanel compact art="payments" title="No coin purchases yet" text="Coin packs bought in the app show up here." />
                    )}
                  </TableState>
                )}
                {!showSkeleton &&
                  rows.map((row) => {
                    const instrument = toInstrument(row);
                    return (
                      <tr key={row.id} className="hover:bg-[var(--ff-hover)]">
                        <td className="px-4 py-2.5 text-[var(--ff-text-2)] whitespace-nowrap">
                          {formatShortDateTime(row.createdAt)}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-[var(--ff-text-1)]">
                            {row.userName || '—'}
                          </div>
                          <div className="text-[11px] text-[var(--ff-text-2)]">
                            {row.userEmail || row.userId}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right text-[var(--ff-text-1)]">
                          {formatNumber(row.coins)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[var(--ff-text-1)]">
                          {row.amountUsd != null ? formatUsd(row.amountUsd) : '—'}
                          <span className="block text-[11px] font-normal text-[var(--ff-text-3)]">
                            {formatInr(row.amountInr)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-[var(--ff-text-2)] text-xs">
                          {row.rateAtPurchase != null ? formatInr(row.rateAtPurchase) : '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          {row.status === 'paid' && instrument ? (
                            <PaymentInstrument instrument={instrument} channel="razorpay" test={row.testPurchase} />
                          ) : (
                            <span className="text-xs text-[var(--ff-text-3)]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={row.status} />
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          <Pager skip={skip} total={total} pageSize={PAGE_SIZE} loading={loading} onPage={load} />
        </CardContent>
      </Card>
    </div>
  );
}
