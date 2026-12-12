import { useState, useEffect } from 'react';
import { Search, ArrowUpDown, ChevronLeft, ChevronRight, Users, UserCheck, Clock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { TableSkeleton } from '@/components/ui/skeleton';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import { formatNumber, formatShortDate } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

const FILTER_OPTIONS = ['All', 'pending', 'completed', 'expired'];
const PAGE_SIZE = 20;
const SORT_OPTIONS = [
  { value: 'createdAt-desc', label: 'Newest first' },
  { value: 'createdAt-asc', label: 'Oldest first' },
  { value: 'rewardAmount-desc', label: 'Reward: High to Low' },
  { value: 'rewardAmount-asc', label: 'Reward: Low to High' },
  { value: 'status-asc', label: 'Status: A-Z' },
];

export default function ReferralRecords() {
  // List, filters and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [records, setRecords] = useCachedState('referral-records:rows', []);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useCachedState('referral-records:search', '');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [filterStatus, setFilterStatus] = useCachedState('referral-records:status', '');
  const [sortBy, setSortBy] = useCachedState('referral-records:sort', 'createdAt-desc');
  const [skip, setSkip] = useCachedState('referral-records:skip', 0);
  const [total, setTotal] = useCachedState('referral-records:total', 0);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = isLoading && !hasCached('referral-records:rows');
  const isRefreshing = isLoading && !showSkeleton;
  const request = useLatestRequest();
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  const restorePage = usePageRestore();

  const fetchRecords = async (nextSkip = skip) => {
    const id = request.begin();
    try {
      setIsLoading(true);
      const [sortField, sortOrder] = sortBy.split('-');
      
      const res = await api.get('/admin/referral/records', {
        params: {
          skip: nextSkip,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
          status: filterStatus && filterStatus !== 'All' ? filterStatus : undefined,
          sortBy: sortField,
          sortOrder: sortOrder,
        },
      });
      if (!request.isLatest(id)) return;

      const list = res.records || [];
      const count = res.total || 0;
      // A page past the end: go to the last real page.
      if (!list.length && nextSkip > 0 && count > 0) {
        fetchRecords(Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE);
        return;
      }
      setRecords(list);
      setTotal(count);
      setSkip(nextSkip);
      setLoadError(false);
    } catch (error) {
      if (!request.isLatest(id)) return;
      // Keep the rows already on screen; a failed refresh says so above the list.
      setLoadError(true);
      setTries((n) => n + 1);
      toast.error(typeof error === 'string' ? error : 'Couldn’t load the referral records');
    } finally {
      if (request.isLatest(id)) setIsLoading(false);
    }
  };

  useEffect(() => {
    // On open, refresh the page the admin was on; after a filter or search
    // change, go back to the first page.
    fetchRecords(restorePage(skip, [debouncedSearch, filterStatus, sortBy]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, filterStatus, sortBy]);

  const retry = () => fetchRecords(skip);
  const statusActive = !!filterStatus && filterStatus !== 'All';
  const filtered = !!debouncedSearch || statusActive;
  const resetAllFilters = () => {
    setSearchQuery('');
    setFilterStatus('');
  };
  // Figures stay as dashes until a list has loaded once.
  const hasData = hasCached('referral-records:rows');
  const stat = (n) => (hasData ? formatNumber(n) : '—');

  // What the list shows when it has no rows.
  let emptyState = null;
  if (loadError && records.length === 0) {
    emptyState = <ErrorState compact what="the referral records" onRetry={retry} retrying={isLoading} tries={tries} />;
  } else if (filtered) {
    emptyState = (
      <StatePanel
        compact
        art="results"
        title="No referral matches"
        text={
          debouncedSearch
            ? `Nothing matches “${debouncedSearch}”. Try another word or clear the filters.`
            : 'Nothing in this filter. Try another one.'
        }
        secondary={{ label: 'Clear filters', onClick: resetAllFilters }}
      />
    );
  } else {
    emptyState = (
      <StatePanel
        compact
        art="people"
        title="No referrals yet"
        text="When someone signs up with a referral code, the pair shows up here."
      />
    );
  }

  const getStatusBadge = (status) => {
    const statusMap = {
      completed: { class: 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]', icon: UserCheck },
      pending: { class: 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]', icon: Clock },
      expired: { class: 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]', icon: Clock },
    };
    const config = statusMap[status] || statusMap.pending;
    const Icon = config.icon;
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${config.class}`}>
        <Icon className="w-3 h-3" />
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Referral records</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">
            View all referral relationships, track rewards, and monitor referral status
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-0 bg-gradient-to-br from-[var(--ff-primary)] to-white rounded-2xl">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">Total referrals</p>
                <p className="text-[28px] font-bold leading-tight tracking-tight tabular-nums mt-1 text-[var(--ff-text-1)]">{stat(total)}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-[var(--ff-primary-soft)] flex items-center justify-center">
                <Users className="w-6 h-6 text-[var(--ff-link)]" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 bg-gradient-to-br from-[var(--ff-profit)] to-white rounded-2xl">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">Completed</p>
                <p className="text-[28px] font-bold leading-tight tracking-tight tabular-nums mt-1 text-[var(--ff-text-1)]">
                  {stat(records.filter(r => r.status === 'completed').length)}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-[var(--ff-profit-soft)] flex items-center justify-center">
                <UserCheck className="w-6 h-6 text-[var(--ff-profit)]" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 bg-gradient-to-br from-[var(--ff-reward)] to-white rounded-2xl">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">Pending</p>
                <p className="text-[28px] font-bold leading-tight tracking-tight tabular-nums mt-1 text-[var(--ff-text-1)]">
                  {stat(records.filter(r => r.status === 'pending').length)}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-[var(--ff-warning-soft)] flex items-center justify-center">
                <Clock className="w-6 h-6 text-[var(--ff-on-warning-soft)]" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 ff-card rounded-2xl overflow-hidden pb-4">
        <CardContent className="p-0">
          <div className="p-4 sm:p-5 flex flex-col md:flex-row md:justify-between md:items-center gap-3">
            <div className="relative w-full md:w-[340px]">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-[13px] bg-[var(--ff-surface)] border border-transparent focus:border-[var(--ff-border)] focus:bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-border)] transition-all placeholder:text-[var(--ff-text-3)]"
              />
            </div>
            <div className="flex items-center gap-3 w-full md:w-auto">
              <FilterDropdown options={FILTER_OPTIONS} value={filterStatus} onChange={setFilterStatus} />
              <div className="relative">
                <ArrowUpDown className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-9 pl-8 pr-3 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)]"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {loadError && records.length > 0 && <StaleNote onRetry={retry} className="px-4 sm:px-5 pb-3" />}

          {/* Mobile View */}
          <div className={`md:hidden px-3 pb-3 space-y-2 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
            {showSkeleton && !loadError ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-24 bg-[var(--ff-sunken)] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : records.length === 0 ? (
              emptyState
            ) : records.map((record) => (
              <div
                key={record.id}
                className="rounded-xl border border-[var(--ff-border)] p-3 space-y-2"
              >
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--ff-text-1)] text-sm">
                      {record.referrerName}
                    </p>
                    <p className="text-xs text-[var(--ff-text-2)] truncate">{record.referrerEmail}</p>
                  </div>
                  {getStatusBadge(record.status)}
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--ff-text-2)]">
                  <span>→</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[var(--ff-text-1)]">{record.refereeName}</p>
                    <p className="truncate">{record.refereeEmail}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--ff-border)]">
                  <span className="text-xs text-[var(--ff-text-2)]">
                    Code: <span className="font-mono font-semibold text-[var(--ff-link)]">{record.referralCode}</span>
                  </span>
                  <span className="text-xs font-semibold text-[var(--ff-profit)]">
                    {formatNumber(record.rewardAmount)} coins
                  </span>
                </div>
                <p className="text-[10px] text-[var(--ff-text-3)]">{formatShortDate(record.createdAt)}</p>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto px-2">
            <table className="w-full text-[13px] text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-[var(--ff-border)]">
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Referrer</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Referee</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Code</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Status</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Reward</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Date</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton && !loadError ? (
                  <TableSkeleton rows={8} cols={6} />
                ) : records.length === 0 ? (
                  <TableState colSpan={6}>{emptyState}</TableState>
                ) : records.map((record) => (
                  <tr key={record.id} className="hover:bg-[var(--ff-hover)] group transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(record.referrerName)}&background=6366f1&color=fff&rounded=true`}
                          alt="referrer"
                          className="w-9 h-9 rounded-full shadow-sm"
                        />
                        <div>
                          <p className="font-semibold text-[var(--ff-text-1)]">{record.referrerName}</p>
                          <p className="text-[11px] text-[var(--ff-text-3)] font-normal">{record.referrerEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(record.refereeName)}&background=10b981&color=fff&rounded=true`}
                          alt="referee"
                          className="w-9 h-9 rounded-full shadow-sm"
                        />
                        <div>
                          <p className="font-semibold text-[var(--ff-text-1)]">{record.refereeName}</p>
                          <p className="text-[11px] text-[var(--ff-text-3)] font-normal">{record.refereeEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono text-xs font-semibold text-[var(--ff-link)] bg-[var(--ff-primary-soft)] px-2 py-1 rounded">
                        {record.referralCode}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {getStatusBadge(record.status)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-[var(--ff-profit)]">
                        {formatNumber(record.rewardAmount)} coins
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                      {formatShortDate(record.createdAt)}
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
                  onClick={() => fetchRecords(Math.max(0, skip - PAGE_SIZE))}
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
                  onClick={() => fetchRecords(skip + PAGE_SIZE)}
                  className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
