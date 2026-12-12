import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import {
  ChevronLeft, ChevronRight, Wallet, Clock, CheckCircle, XCircle, BadgeCheck, Eye,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { TableSkeleton } from '@/components/ui/skeleton';
import { referralApi } from '@/api/referralApi';
import { useAuth } from '../../../context/AuthContext';
import { formatUsd, formatShortDateTime } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import RiskBadge from '../../../components/admin/referrals/RiskBadge';
import PayoutDetailModal from '../../../components/admin/referrals/PayoutDetailModal';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

const PAGE_SIZE = 20;

const STATUS_TABS = [
  { value: 'pending_review', label: 'Pending review', icon: Clock },
  { value: 'paid', label: 'Paid', icon: CheckCircle },
  { value: 'rejected', label: 'Rejected', icon: XCircle },
  { value: '', label: 'All', icon: Wallet },
];

const STATUS_BADGE = {
  pending_review: { label: 'Pending', class: 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]', icon: Clock },
  paid: { label: 'Paid', class: 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]', icon: CheckCircle },
  rejected: { label: 'Rejected', class: 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]', icon: XCircle },
};

function StatusBadge({ status }) {
  const config = STATUS_BADGE[status] || STATUS_BADGE.pending_review;
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${config.class}`}>
      <Icon className="w-3 h-3" />
      {config.label}
    </span>
  );
}

export default function ReferralPayouts() {
  const { isAuthenticated } = useAuth();
  // List, tab and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [payouts, setPayouts] = useCachedState('referral-payouts:rows', []);
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useCachedState('referral-payouts:status', 'pending_review');
  const [skip, setSkip] = useCachedState('referral-payouts:skip', 0);
  const [total, setTotal] = useCachedState('referral-payouts:total', 0);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = isLoading && !hasCached('referral-payouts:rows');
  const isRefreshing = isLoading && !showSkeleton;
  const { begin: beginRequest, isLatest: isLatestRequest } = useLatestRequest();
  const restorePage = usePageRestore();
  const [selectedId, setSelectedId] = useState(null);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);

  const fetchPayouts = useCallback(async (nextSkip = 0, nextStatus = status) => {
    if (!isAuthenticated) return;
    const id = beginRequest();
    setIsLoading(true);
    try {
      const res = await referralApi.getPayouts({
        skip: nextSkip,
        limit: PAGE_SIZE,
        status: nextStatus || undefined,
      });
      if (!isLatestRequest(id)) return;
      const list = res.payouts || [];
      const count = res.total || 0;
      // A page past the end: go to the last real page.
      if (!list.length && nextSkip > 0 && count > 0) {
        fetchPayouts(Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE, nextStatus);
        return;
      }
      setPayouts(list);
      setTotal(count);
      setSkip(nextSkip);
      setLoadError(false);
    } catch (error) {
      if (!isLatestRequest(id)) return;
      // Keep the rows already on screen; a failed refresh says so above the list.
      setLoadError(true);
      setTries((n) => n + 1);
      toast.error(typeof error === 'string' ? error : 'Couldn’t load the payouts');
    } finally {
      if (isLatestRequest(id)) setIsLoading(false);
    }
  }, [isAuthenticated, status, beginRequest, isLatestRequest, setPayouts, setTotal, setSkip]);

  useEffect(() => {
    // On open, refresh the page the admin was on; after a tab change, go
    // back to the first page.
    fetchPayouts(restorePage(skip, [status]), status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, status]);

  // Reflect an action taken in the detail modal back into the row.
  const handleUpdated = (updated) => {
    setPayouts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
  };

  const retry = () => fetchPayouts(skip, status);
  const tabLabel = (STATUS_TABS.find((t) => t.value === status)?.label || '').toLowerCase();

  // What the list shows when it has no rows: the load failed, nothing waits
  // for review (the default tab), nothing at all, or nothing in this tab.
  let emptyState;
  if (loadError && payouts.length === 0) {
    emptyState = <ErrorState compact what="the payouts" onRetry={retry} retrying={isLoading} tries={tries} />;
  } else if (status === 'pending_review') {
    emptyState = (
      <StatePanel compact art="clear" title="No payouts to review" text="Withdrawal requests waiting for a decision show up here." />
    );
  } else if (status === '') {
    emptyState = (
      <StatePanel compact art="payments" title="No payouts yet" text="Referral withdrawals show up here once someone asks for one." />
    );
  } else {
    emptyState = (
      <StatePanel
        compact
        art="results"
        title={`No ${tabLabel} payouts`}
        text="Nothing in this filter. Try another one."
        secondary={{ label: 'Show all payouts', onClick: () => setStatus('') }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Payout review</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">
            Verify bank details, review fraud risk, and approve or reject referral withdrawals
          </p>
        </div>
      </div>

      <Card className="border-0 ff-card rounded-2xl overflow-hidden pb-4">
        <CardContent className="p-0">
          {/* Status tabs */}
          <div className="p-4 sm:p-5 flex flex-wrap items-center gap-2 border-b border-[var(--ff-border)]">
            {STATUS_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = status === tab.value;
              return (
                <button
                  key={tab.value || 'all'}
                  onClick={() => setStatus(tab.value)}
                  className={`inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--ff-primary)] text-white'
                      : 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
            {!showSkeleton && !(loadError && payouts.length === 0) && (
              <span className="ml-auto text-xs text-[var(--ff-text-2)]">{total} total</span>
            )}
          </div>

          {loadError && payouts.length > 0 && <StaleNote onRetry={retry} className="px-4 sm:px-5 pt-3" />}

          {/* Mobile cards */}
          <div className={`md:hidden px-3 py-3 space-y-2 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
            {showSkeleton && !loadError ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-28 bg-[var(--ff-sunken)] rounded-xl animate-pulse" />
              ))
            ) : payouts.length === 0 ? (
              emptyState
            ) : payouts.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className="w-full text-left rounded-xl border border-[var(--ff-border)] p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--ff-text-1)] text-sm truncate">{p.userName}</p>
                    <p className="text-xs text-[var(--ff-text-2)] truncate">{p.userEmail}</p>
                  </div>
                  <p className="font-bold text-[var(--ff-text-1)]">{formatUsd(p.amount)}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge status={p.status} />
                  {p.status === 'pending_review' && <RiskBadge level={p.riskLevel} score={p.riskScore} showLabel={false} />}
                  {p.bankVerified && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ff-profit)]">
                      <BadgeCheck className="w-3 h-3" /> Bank verified
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[var(--ff-text-3)]">{formatShortDateTime(p.requestedAt)}</p>
              </button>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto px-2">
            <table className="w-full text-[13px] text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-[var(--ff-border)]">
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">User</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Amount</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Bank</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Risk</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Status</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Requested</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton && !loadError ? (
                  <TableSkeleton rows={8} cols={7} />
                ) : payouts.length === 0 ? (
                  <TableState colSpan={7}>{emptyState}</TableState>
                ) : payouts.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className="hover:bg-[var(--ff-hover)] group transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(p.userName || '?')}&background=6366f1&color=fff&rounded=true`}
                          alt="user"
                          className="w-9 h-9 rounded-full shadow-sm"
                        />
                        <div>
                          <p className="font-semibold text-[var(--ff-text-1)]">{p.userName}</p>
                          <p className="text-[11px] text-[var(--ff-text-3)] font-normal">{p.userEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-bold text-[var(--ff-text-1)]">{formatUsd(p.amount)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs">{p.bankAccountLast4 ? `•••• ${p.bankAccountLast4}` : '—'}</span>
                        {p.bankVerified && <BadgeCheck className="w-4 h-4 text-[var(--ff-profit)]" title="Bank verified" />}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      {p.status === 'pending_review'
                        ? <RiskBadge level={p.riskLevel} score={p.riskScore} showLabel={false} />
                        : <span className="text-[var(--ff-text-3)]">—</span>}
                    </td>
                    <td className="px-4 py-2.5"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-2.5 text-[var(--ff-text-2)]">{formatShortDateTime(p.requestedAt)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className="inline-flex items-center gap-1 text-[var(--ff-link)] font-semibold text-xs">
                        <Eye className="w-3.5 h-3.5" /> Review
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!showSkeleton && total > PAGE_SIZE && (
            <div className="px-5 pt-2 flex items-center justify-between">
              <p className="text-xs text-[var(--ff-text-2)]">
                Showing {skip + 1}-{Math.min(skip + PAGE_SIZE, total)} of {total}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={skip <= 0 || isLoading}
                  onClick={() => fetchPayouts(Math.max(0, skip - PAGE_SIZE), status)}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="text-xs text-[var(--ff-text-2)]">
                  {Math.floor(skip / PAGE_SIZE) + 1} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}
                </span>
                <button
                  type="button"
                  disabled={skip + PAGE_SIZE >= total || isLoading}
                  onClick={() => fetchPayouts(skip + PAGE_SIZE, status)}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedId && (
        <PayoutDetailModal
          payoutId={selectedId}
          initialPayout={payouts.find((p) => p.id === selectedId) || null}
          onClose={() => setSelectedId(null)}
          onUpdated={handleUpdated}
        />
      )}
    </div>
  );
}
