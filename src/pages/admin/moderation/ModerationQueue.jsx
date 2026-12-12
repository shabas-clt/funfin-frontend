import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Pager } from '@/components/admin/payments/PurchaseTable';
import { selectClass } from '@/components/admin/payments/badges';
import { formatServerDateTime } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import ReportDetailModal from '@/components/admin/moderation/ReportDetailModal';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import {
  moderationApi,
  REASON_LABELS,
  TARGET_LABELS,
  STATUS_LABELS,
  SLA_HOURS,
  formatAge,
} from '@/api/moderationApi';

const PAGE_SIZE = 20;

function Stat({ label, value, tone = 'slate' }) {
  const tones = {
    slate: 'text-[var(--ff-text-1)]',
    amber: 'text-[var(--ff-on-warning-soft)]',
    rose: 'text-[var(--ff-loss)]',
  };
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">{label}</p>
        <p className={`text-[28px] font-bold leading-tight tracking-tight tabular-nums mt-1 ${tones[tone]}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

// Reports users file from the app (reels, comments, memes). Oldest first,
// because the 24-hour clock runs from when the report was filed.
export default function ModerationQueue() {
  // Summary, list, filters and page are cached, so coming back to this page
  // shows the last queue at once and refreshes it in the background.
  const [summary, setSummary] = useCachedState('moderation:summary', null);
  const [status, setStatus] = useCachedState('moderation:status', 'open');
  const [targetType, setTargetType] = useCachedState('moderation:targetType', '');
  const [reason, setReason] = useCachedState('moderation:reason', '');
  const [rows, setRows] = useCachedState('moderation:rows', []);
  const [total, setTotal] = useCachedState('moderation:total', 0);
  const [skip, setSkip] = useCachedState('moderation:skip', 0);
  const [loading, setLoading] = useState(true);
  // Set when the last list or summary load failed; cleared once one succeeds.
  // While a retry runs the error panel stays up with its own "Trying again" state.
  const [loadError, setLoadError] = useState(false);
  const [summaryError, setSummaryError] = useState(false);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = loading && !loadError && !hasCached('moderation:rows');
  // Not while the error panel is up: it shows its own retry progress.
  const isRefreshing = loading && !showSkeleton && !(loadError && rows.length === 0);
  const { begin: beginRequest, isLatest: isLatestRequest } = useLatestRequest();
  const restorePage = usePageRestore();
  const [selected, setSelected] = useState(null);

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await moderationApi.summary());
      setSummaryError(false);
    } catch {
      setSummaryError(true);
    }
  }, [setSummary]);

  const load = useCallback(
    async (nextSkip = 0) => {
      const id = beginRequest();
      setLoading(true);
      try {
        const res = await moderationApi.reports({
          status: status === 'open' ? undefined : status,
          targetType: targetType || undefined,
          reason: reason || undefined,
          skip: nextSkip,
          limit: PAGE_SIZE,
        });
        if (!isLatestRequest(id)) return;
        setRows(res.reports || []);
        setTotal(res.total || 0);
        setSkip(nextSkip);
        setLoadError(false);
      } catch {
        if (!isLatestRequest(id)) return;
        setLoadError(true);
      } finally {
        if (isLatestRequest(id)) setLoading(false);
      }
    },
    [status, targetType, reason, beginRequest, isLatestRequest, setRows, setTotal, setSkip],
  );

  useEffect(() => {
    // On open, refresh the page the admin was on; after a filter change, go
    // back to the first page.
    load(restorePage(skip, [load]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const refresh = () => {
    load(skip);
    loadSummary();
  };

  const breaching = summary?.breachingSlaCount || 0;

  // "Open" with no type or reason is the default view of the queue.
  const anyFilter = status !== 'open' || Boolean(targetType || reason);
  // Only the status is narrowed, to one that still means "waiting".
  const waitingStatusOnly = ['pending', 'reviewing'].includes(status) && !targetType && !reason;
  const clearFilters = () => {
    setStatus('open');
    setTargetType('');
    setReason('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Moderation</h1>
          <p className="text-sm text-[var(--ff-text-2)] mt-1">
            Reports on reels, comments and memes from the app. Review each within {SLA_HOURS} hours: dismiss it,
            remove the content, or remove it and suspend the author.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[var(--ff-text-2)] border border-[var(--ff-border)] hover:bg-[var(--ff-hover)] self-start disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {summaryError && summary && <StaleNote onRetry={loadSummary} what="the last summary" />}
      {summaryError && !summary && (
        <p role="status" className="text-[12px] text-[var(--ff-text-2)]">
          Couldn’t load the queue summary.{' '}
          <button type="button" onClick={loadSummary} className="font-semibold text-[var(--ff-link)] hover:underline">
            Try again
          </button>
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Pending" value={summary ? summary.pending : '—'} tone={summary?.pending ? 'amber' : 'slate'} />
        <Stat label={`Over ${SLA_HOURS} h`} value={summary ? breaching : '—'} tone={breaching ? 'rose' : 'slate'} />
        <Stat label="Oldest open" value={summary ? formatAge(summary.oldestPendingHours) : '—'} />
        <Stat
          label="Resolved"
          value={summary ? (summary.actioned || 0) + (summary.dismissed || 0) : '—'}
        />
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass} aria-label="Status">
              <option value="open">Open (pending + reviewing)</option>
              {Object.entries(STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
            <select value={targetType} onChange={(e) => setTargetType(e.target.value)} className={selectClass} aria-label="Type">
              <option value="">All types</option>
              {Object.entries(TARGET_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
            <select value={reason} onChange={(e) => setReason(e.target.value)} className={selectClass} aria-label="Reason">
              <option value="">All reasons</option>
              {Object.entries(REASON_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          {loadError && rows.length > 0 && <StaleNote onRetry={() => load(skip)} />}

          <div className="overflow-x-auto -mx-4">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
                <tr>
                  <th className="px-4 py-2.5 font-medium text-xs">Waiting</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Type</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Reason</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Author</th>
                  <th className="px-4 py-2.5 font-medium hidden lg:table-cell text-xs">Reporter</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Status</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <tr key={i} aria-hidden="true">
                      {['w-12', 'w-14', 'w-24', 'w-28', 'w-24', 'w-16'].map((w, j) => (
                        <td key={j} className={`px-4 py-3 ${j === 4 ? 'hidden lg:table-cell' : ''}`}>
                          <div className={`h-3.5 ${w} animate-pulse rounded bg-[var(--ff-sunken)]`} />
                        </td>
                      ))}
                    </tr>
                  ))}
                {!showSkeleton && rows.length === 0 && (
                  <TableState colSpan={6}>
                    {loadError ? (
                      <ErrorState what="the reports" onRetry={() => load(skip)} retrying={loading} />
                    ) : skip > 0 ? (
                      <StatePanel
                        art="results"
                        title="Nothing on this page"
                        text="This page is past the end of the list. Go back to the first page."
                        action={{ label: 'Go to first page', onClick: () => load(0), disabled: loading }}
                      />
                    ) : !anyFilter ? (
                      <StatePanel art="clear" title="All clear" text="No report is waiting for review." />
                    ) : waitingStatusOnly ? (
                      <StatePanel
                        art="clear"
                        title="All clear"
                        text={status === 'pending' ? 'No report is pending right now.' : 'No report is in review right now.'}
                        secondary={{ label: 'Show all open reports', onClick: clearFilters }}
                      />
                    ) : (
                      <StatePanel
                        art="results"
                        title="No report matches"
                        text="Nothing in this filter. Try another one."
                        secondary={{ label: 'Clear filters', onClick: clearFilters }}
                      />
                    )}
                  </TableState>
                )}
                {!showSkeleton &&
                  rows.map((row) => {
                    const open = ['pending', 'reviewing'].includes(row.status);
                    const late = open && row.ageHours >= SLA_HOURS;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelected(row.id)}
                        className="cursor-pointer hover:bg-[var(--ff-hover)]"
                      >
                        <td className={`px-4 py-2.5 whitespace-nowrap ${late ? 'text-[var(--ff-loss)] font-semibold' : 'text-[var(--ff-text-2)]'}`}>
                          {formatAge(row.ageHours)}
                          <div className="text-[11px] font-normal text-[var(--ff-text-3)]">{formatServerDateTime(row.createdAt)}</div>
                        </td>
                        <td className="px-4 py-2.5">{TARGET_LABELS[row.targetType] || row.targetType}</td>
                        <td className="px-4 py-2.5">
                          {REASON_LABELS[row.reason] || row.reason}
                          {row.details && (
                            <div className="text-[11px] text-[var(--ff-text-2)] max-w-xs truncate">{row.details}</div>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-[var(--ff-text-1)]">{row.author?.fullName || '—'}</div>
                          <div className="text-[11px] text-[var(--ff-text-2)]">{row.author?.email}</div>
                        </td>
                        <td className="px-4 py-2.5 hidden lg:table-cell text-[var(--ff-text-2)]">
                          {row.reporter?.fullName || (row.source === 'auto_filter' ? 'Automatic filter' : '—')}
                        </td>
                        <td className="px-4 py-2.5 text-[var(--ff-text-2)]">{STATUS_LABELS[row.status] || row.status}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <Pager skip={skip} total={total} pageSize={PAGE_SIZE} loading={loading} onPage={load} />
        </CardContent>
      </Card>

      <ReportDetailModal reportId={selected} onClose={() => setSelected(null)} onChanged={refresh} />
    </div>
  );
}
