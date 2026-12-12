import { useEffect, useState } from 'react';
import { Search, Filter, RefreshCw, TrendingUp, TrendingDown, Clock } from 'lucide-react';
import { simulationApi, US_STOCK_LIST, INDIAN_STOCK_LIST, UK_STOCK_LIST, TRADE_STATUS } from '../../../api/simulationApi';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState, StaleNote, StatePanel, TableState } from '@/components/console/StatePanel';

// Combined stock list
const ALL_STOCKS = [...US_STOCK_LIST, ...INDIAN_STOCK_LIST, ...UK_STOCK_LIST];

const SimulationTrades = () => {
  // List, filters and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [trades, setTrades] = useCachedState('simulation-trades:rows', []);
  const [total, setTotal] = useCachedState('simulation-trades:total', 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useCachedState('simulation-trades:page', 1);
  const [limit] = useState(20);
  const [filters, setFilters] = useCachedState('simulation-trades:filters', {
    status: '',
    stock: '',
    user_id: '',
  });
  const [searchTerm, setSearchTerm] = useCachedState('simulation-trades:search', '');
  const showSkeleton = loading && !hasCached('simulation-trades:rows');
  const isRefreshing = loading && !showSkeleton;
  const request = useLatestRequest();

  const loadTrades = async () => {
    const id = request.begin();
    setLoading(true);
    setError('');
    try {
      const params = {
        skip: (page - 1) * limit,
        limit: limit,
      };
      if (filters.status) params.status = filters.status;
      if (filters.stock) params.stock = filters.stock;
      if (filters.user_id) params.user_id = filters.user_id;

      const data = await simulationApi.getTrades(params);
      if (!request.isLatest(id)) return;
      setTrades(data.trades || []);
      setTotal(data.total || 0);
    } catch (err) {
      if (!request.isLatest(id)) return;
      console.error('Error loading trades:', err);
      setError(typeof err === 'string' ? err : 'Failed to load trades');
    } finally {
      if (request.isLatest(id)) setLoading(false);
    }
  };

  useEffect(() => {
    loadTrades();
  }, [filters, page]);

  // A new filter starts from the first page, so a later page never reads as "no match".
  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const handleSearch = () => {
    setPage(1);
    if (searchTerm.trim()) {
      setFilters((prev) => ({ ...prev, user_id: searchTerm.trim() }));
    } else {
      setFilters((prev) => ({ ...prev, user_id: '' }));
    }
  };

  const clearFilters = () => {
    setFilters({ status: '', stock: '', user_id: '' });
    setSearchTerm('');
    setPage(1);
  };

  const filteredTrades = trades;

  const totalPages = Math.ceil(total / limit);

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatCurrency = (value) => {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    return Number(value).toFixed(2);
  };
  const money = (value) => (formatCurrency(value) === '—' ? '—' : `$${formatCurrency(value)}`);
  const coins = (value) => (value == null || !Number.isFinite(Number(value)) ? '—' : `${Number(value).toLocaleString()} coins`);

  // States, in order: couldn't load with nothing cached, nothing matches the filters, no trades.
  const filtered = Boolean(filters.status || filters.stock || filters.user_id);
  const loadFailed = Boolean(error) && !hasCached('simulation-trades:rows');
  const stale = Boolean(error) && !loadFailed;
  const listState = loadFailed ? (
    <ErrorState what="the trades" onRetry={loadTrades} retrying={loading} />
  ) : filteredTrades.length > 0 ? null : filtered ? (
    <StatePanel art="results" title="No trade matches" text="Nothing matches these filters. Try another status, stock or user ID." secondary={{ label: 'Clear filters', onClick: clearFilters }} />
  ) : (
    <StatePanel art="data" title="No trades yet" text="Practice trades show here once learners place them." />
  );

  return (
    <div className="space-y-3 pb-6 pt-1">
      {/* Header */}
      <div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
              Simulation trades
            </h1>
            <p className="text-sm text-[var(--ff-text-2)]">
              Monitor all simulation trading activity
            </p>
          </div>
          <button
            onClick={loadTrades}
            disabled={loading}
            className="flex h-9 items-center gap-2 rounded-lg bg-[var(--ff-primary)] px-4 text-sm font-medium text-white hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Filters */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Search by User ID */}
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search by user ID"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="h-9 flex-1 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] px-3 text-sm text-[var(--ff-text-1)] placeholder:text-[var(--ff-text-3)] focus:border-[var(--ff-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--ff-focus)]"
            />
            <button
              type="button"
              aria-label="Search"
              onClick={handleSearch}
              className="flex h-9 items-center rounded-lg bg-[var(--ff-sunken)] px-3 text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>

          {/* Status Filter */}
          <select
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
            className="h-9 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] px-3 text-sm text-[var(--ff-text-1)] focus:border-[var(--ff-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--ff-focus)]"
          >
            <option value="">All status</option>
            <option value={TRADE_STATUS.OPEN}>Open</option>
            <option value={TRADE_STATUS.CLOSED}>Closed</option>
          </select>

          {/* Stock Filter */}
          <select
            value={filters.stock}
            onChange={(e) => handleFilterChange('stock', e.target.value)}
            className="h-9 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] px-3 text-sm text-[var(--ff-text-1)] focus:border-[var(--ff-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--ff-focus)]"
          >
            <option value="">All stocks</option>
            {ALL_STOCKS.map((stock) => (
              <option key={stock.symbol} value={stock.symbol}>
                {stock.symbol} - {stock.name}
              </option>
            ))}
          </select>

          {/* Clear Filters */}
          <button
            onClick={clearFilters}
            className="flex h-9 items-center justify-center gap-2 rounded-lg bg-[var(--ff-sunken)] px-4 text-sm font-medium text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]"
          >
            <Filter className="h-4 w-4" />
            Clear filters
          </button>
        </div>

        {stale && <StaleNote className="mt-3" onRetry={loadTrades} what="the last list" />}
      </div>

      {/* Trades Table */}
      <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[var(--ff-border)] bg-[var(--ff-panel-head)] font-medium">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Trade ID
                </th>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Username
                </th>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Stock
                </th>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Type
                </th>
                <th className="px-4 py-2.5 text-right text-xs text-[var(--ff-text-2)] font-medium">
                  Stake
                </th>
                <th className="px-4 py-2.5 text-right text-xs text-[var(--ff-text-2)] font-medium">
                  Leverage
                </th>
                <th className="px-4 py-2.5 text-right text-xs text-[var(--ff-text-2)] font-medium">
                  Entry price
                </th>
                <th className="px-4 py-2.5 text-right text-xs text-[var(--ff-text-2)] font-medium">
                  Exit / Current
                </th>
                <th className="px-4 py-2.5 text-right text-xs text-[var(--ff-text-2)] font-medium">
                  P&L
                </th>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Status
                </th>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Opened at
                </th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
              {showSkeleton ? (
                Array.from({ length: 6 }, (_, i) => (
                  <tr key={i} aria-busy="true">
                    {Array.from({ length: 11 }, (__, j) => (
                      <td key={j} className="px-4 py-3"><div className={`h-4 animate-pulse rounded bg-[var(--ff-sunken)] ${j === 1 ? 'w-24' : 'w-14'}`} /></td>
                    ))}
                  </tr>
                ))
              ) : listState ? (
                <TableState colSpan={11}>{listState}</TableState>
              ) : (
                filteredTrades.map((trade) => {
                  const pnl = trade.profitLoss || 0;
                  const isOpen = trade.status === TRADE_STATUS.OPEN;
                  // Open trades: the backend sends what closing now would net
                  // (same settlement math the app shows the user). No price
                  // (feed down) means no P&L to show.
                  const hasLivePnl = isOpen && trade.currentPrice != null;
                  const priceNote = trade.marketOpen === false ? 'last close' : 'now';
                  const pnlColor = pnl >= 0 ? 'text-[var(--ff-profit)]' : 'text-[var(--ff-loss)]';
                  const PnlIcon = pnl >= 0 ? TrendingUp : TrendingDown;

                  return (
                    <tr key={trade.tradeId} className="hover:bg-[var(--ff-hover)]">
                      <td className="px-4 py-3 text-sm font-mono text-[var(--ff-text-1)]">
                        {trade.tradeId?.substring(0, 8)}...
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--ff-text-1)]">
                        {trade.username || 'Unknown'}
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-[var(--ff-text-1)]">
                        {trade.stockSymbol || '—'}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
                            trade.direction === 'buy'
                              ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-on-profit-soft)]'
                              : 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]'
                          }`}
                        >
                          {trade.direction === 'buy' ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                          {String(trade.direction || '—').toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-medium text-[var(--ff-text-1)]">
                        {coins(trade.stakeCoins)}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-[var(--ff-text-2)]">
                        {trade.leverage ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-[var(--ff-text-1)]">
                        {money(trade.entryPrice)}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-[var(--ff-text-1)]">
                        {trade.exitPrice ? (
                          money(trade.exitPrice)
                        ) : hasLivePnl ? (
                          <span className="inline-flex flex-col items-end leading-tight">
                            <span>{money(trade.currentPrice)}</span>
                            <span className="text-[11px] text-[var(--ff-text-2)]">{priceNote}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm font-semibold ${pnlColor}`}>
                        {trade.status === TRADE_STATUS.CLOSED ? (
                          <span className="inline-flex items-center gap-1">
                            <PnlIcon className="h-3 w-3" />
                            {pnl >= 0 ? '+' : ''}{pnl} coins
                          </span>
                        ) : hasLivePnl ? (
                          <span
                            className="inline-flex flex-col items-end leading-tight"
                            title={`Unrealised: what this trade would net if closed at the ${priceNote === 'now' ? 'current' : 'last close'} price`}
                          >
                            <span className="inline-flex items-center gap-1">
                              <PnlIcon className="h-3 w-3" />
                              {pnl >= 0 ? '+' : ''}{pnl} coins
                            </span>
                            <span className="text-[11px] font-medium opacity-80">
                              {(trade.profitLossPercentage ?? 0) >= 0 ? '+' : ''}
                              {Number(trade.profitLossPercentage ?? 0).toFixed(2)}% · live
                            </span>
                          </span>
                        ) : (
                          <span className="text-[var(--ff-text-3)]" title="No live price right now">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
                            trade.status === TRADE_STATUS.OPEN
                              ? 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]'
                              : 'bg-[var(--ff-sunken)] text-[var(--ff-text-1)]'
                          }`}
                        >
                          {trade.status === TRADE_STATUS.OPEN && <Clock className="h-3 w-3" />}
                          {String(trade.status || '—').toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--ff-text-2)]">
                        {formatDate(trade.openedAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t border-[var(--ff-border)] px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="text-sm text-[var(--ff-text-2)]">
                Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} trades
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1}
                  className="h-8 rounded-lg border border-[var(--ff-border-strong)] bg-[var(--ff-surface)] px-3 text-sm font-medium text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <div className="flex items-center gap-1">
                  {[...Array(totalPages)].map((_, i) => {
                    const pageNum = i + 1;
                    // Show first page, last page, current page, and pages around current
                    if (
                      pageNum === 1 ||
                      pageNum === totalPages ||
                      (pageNum >= page - 1 && pageNum <= page + 1)
                    ) {
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setPage(pageNum)}
                          className={`h-8 rounded-lg px-3 text-sm font-medium ${
                            page === pageNum
                              ? 'bg-[var(--ff-primary)] text-white'
                              : 'border border-[var(--ff-border-strong)] bg-[var(--ff-surface)] text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)]'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    } else if (pageNum === page - 2 || pageNum === page + 2) {
                      return <span key={pageNum} className="px-2 text-[var(--ff-text-3)]">...</span>;
                    }
                    return null;
                  })}
                </div>
                <button
                  onClick={() => setPage(page + 1)}
                  disabled={page === totalPages}
                  className="h-8 rounded-lg border border-[var(--ff-border-strong)] bg-[var(--ff-surface)] px-3 text-sm font-medium text-[var(--ff-text-1)] hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SimulationTrades;
