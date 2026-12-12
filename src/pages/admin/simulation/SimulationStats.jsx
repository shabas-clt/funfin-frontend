import { useEffect, useState } from 'react';
import { RefreshCw, TrendingUp, TrendingDown, Users, DollarSign, Activity, Trophy } from 'lucide-react';
import { simulationApi } from '../../../api/simulationApi';
import { useCachedState, hasCached } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState, StaleNote, StatePanel, TableState } from '@/components/console/StatePanel';

const SimulationStats = () => {
  // Cached so coming back to this page shows the last numbers at once while
  // they refresh. Stats and leaderboard load on their own, so each shows as
  // soon as its own request returns.
  const [stats, setStats] = useCachedState('simulation-stats:stats', null);
  const [leaderboard, setLeaderboard] = useCachedState('simulation-stats:leaderboard', []);
  const [loadingStats, setLoadingStats] = useState(false);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [error, setError] = useState('');
  const [leaderboardError, setLeaderboardError] = useState('');
  const loading = loadingStats || loadingLeaderboard;
  const showLeaderboardSkeleton = loadingLeaderboard && !hasCached('simulation-stats:leaderboard');
  const isRefreshingLeaderboard = loadingLeaderboard && !showLeaderboardSkeleton;

  const loadStats = async () => {
    setLoadingStats(true);
    setError('');
    try {
      setStats(await simulationApi.getStats());
    } catch (err) {
      console.error('Error loading stats:', err);
      setError(typeof err === 'string' ? err : 'Failed to load statistics');
    } finally {
      setLoadingStats(false);
    }
  };

  const loadLeaderboard = async () => {
    setLoadingLeaderboard(true);
    setLeaderboardError('');
    try {
      const leaderboardData = await simulationApi.getLeaderboard({ limit: 10 });
      setLeaderboard(leaderboardData.leaderboard || []);
    } catch (err) {
      console.error('Error loading leaderboard:', err);
      setLeaderboardError(typeof err === 'string' ? err : 'Failed to load leaderboard');
    } finally {
      setLoadingLeaderboard(false);
    }
  };

  const loadData = () => {
    loadStats();
    loadLeaderboard();
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const formatNumber = (value) => {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    return Number(value).toLocaleString();
  };
  const pct = (v) => (v == null || !Number.isFinite(Number(v)) ? '—' : `${Number(v).toFixed(1)}%`);

  // Nothing to show for a section: its read failed and nothing older is cached.
  const statsMissing = Boolean(error) && !stats;
  const leaderboardMissing = Boolean(leaderboardError) && !hasCached('simulation-stats:leaderboard');
  const stale = (Boolean(error) && !statsMissing) || (Boolean(leaderboardError) && !leaderboardMissing);

  const StatCard = ({ title, value, icon: Icon, color, subtitle }) => (
    <div className="ff-card rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">{title}</p>
          <p className="mt-2 text-[28px] font-bold leading-tight tracking-tight tabular-nums text-[var(--ff-text-1)]">{value}</p>
          {subtitle && (
            <p className="mt-1 text-xs text-[var(--ff-text-2)]">{subtitle}</p>
          )}
        </div>
        <div className={`rounded-full p-3 ${color}`}>
          <Icon className="h-6 w-6 text-white" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-3 pb-6 pt-1">
      {/* Header */}
      <div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
              Simulation trading statistics
            </h1>
            <p className="text-sm text-[var(--ff-text-2)]">
              Overview of simulation trading activity and performance
            </p>
          </div>
          <button
            onClick={loadData}
            disabled={loading}
            className="flex h-9 items-center gap-2 rounded-lg bg-[var(--ff-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {stale && <StaleNote className="mt-2" onRetry={loadData} what="the last figures" />}
      </div>

      {/* Stats: skeleton on the first load, Couldn't load when there is nothing to show. */}
      {!stats && loadingStats && (
        <div className="mb-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ff-card space-y-3 rounded-2xl p-4">
              <div className="h-3 w-24 animate-pulse rounded bg-[var(--ff-sunken)]" />
              <div className="h-8 w-28 animate-pulse rounded bg-[var(--ff-sunken)]" />
              <div className="h-3 w-32 animate-pulse rounded bg-[var(--ff-sunken)]" />
            </div>
          ))}
        </div>
      )}
      {statsMissing && !loadingStats && (
        <ErrorState card what="the trading figures" onRetry={loadStats} retrying={loadingStats} />
      )}

      {/* Stats Grid */}
      {stats && (
        <div className={`mb-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 transition-opacity ${loadingStats ? 'opacity-60' : ''}`}>
          <StatCard
            title="Active trades"
            value={formatNumber(stats.totalActiveTrades)}
            icon={Activity}
            color="bg-[var(--ff-primary)]"
            subtitle="Currently open positions"
          />
          <StatCard
            title="Active users"
            value={formatNumber(stats.totalUsers)}
            icon={Users}
            color="bg-[var(--ff-profit)]"
            subtitle="Users trading"
          />
          <StatCard
            title="Total volume"
            value={stats.totalVolume == null ? '—' : `${formatNumber(stats.totalVolume)} coins`}
            icon={DollarSign}
            color="bg-[var(--ff-primary)]"
            subtitle="FunCoins in open trades"
          />
          <StatCard
            title="Net P&L"
            value={stats.totalProfitLoss == null ? '—' : `${stats.totalProfitLoss >= 0 ? '+' : ''}${formatNumber(stats.totalProfitLoss)} coins`}
            icon={stats.totalProfitLoss >= 0 ? TrendingUp : TrendingDown}
            color={stats.totalProfitLoss >= 0 ? 'bg-[var(--ff-profit)]' : 'bg-[var(--ff-loss-fill)]'}
            subtitle="Total profit/loss"
          />
        </div>
      )}

      {/* Most Traded Stock */}
      {stats && stats.mostTradedStock && (
        <div className="mb-3 rounded-2xl ff-card p-6">
          <h2 className="mb-2 text-[16px] font-semibold text-[var(--ff-text-1)]">
            Most traded stock
          </h2>
          <p className="text-[28px] font-bold leading-tight tracking-tight tabular-nums text-[var(--ff-text-1)]">
            {stats.mostTradedStock}
          </p>
        </div>
      )}

      {/* Top Traders Leaderboard */}
      <div className="rounded-2xl ff-card p-6">
        <div className="mb-4 flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[var(--ff-star)]" />
          <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)]">
            Top traders (this week)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[var(--ff-border)] font-medium">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Rank
                </th>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Username
                </th>
                <th className="px-4 py-2.5 text-left text-xs text-[var(--ff-text-2)] font-medium">
                  Country
                </th>
                <th className="px-4 py-2.5 text-right text-xs text-[var(--ff-text-2)] font-medium">
                  Total trades
                </th>
                <th className="px-4 py-2.5 text-right text-xs text-[var(--ff-text-2)] font-medium">
                  Win rate
                </th>
                <th className="px-4 py-2.5 text-right text-xs text-[var(--ff-text-2)] font-medium">
                  Total P&L
                </th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshingLeaderboard ? 'opacity-60' : ''}`}>
              {showLeaderboardSkeleton ? (
                Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} aria-busy="true">
                    <td className="px-4 py-3"><div className="h-8 w-8 animate-pulse rounded-full bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-32 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-16 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-3"><div className="ml-auto h-4 w-10 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-3"><div className="ml-auto h-4 w-12 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                    <td className="px-4 py-3"><div className="ml-auto h-4 w-20 animate-pulse rounded bg-[var(--ff-sunken)]" /></td>
                  </tr>
                ))
              ) : leaderboardMissing ? (
                <TableState colSpan={6}><ErrorState compact what="the top traders" onRetry={loadLeaderboard} retrying={loadingLeaderboard} /></TableState>
              ) : leaderboard.length === 0 ? (
                <TableState colSpan={6}><StatePanel compact art="podium" title="No traders this week" text="Learners show here once they close a practice trade." /></TableState>
              ) : (
                leaderboard.map((trader) => {
                  const pnl = trader.totalProfitLoss || 0;
                  const pnlColor = pnl >= 0 ? 'text-[var(--ff-profit)]' : 'text-[var(--ff-loss)]';

                  return (
                    <tr key={trader.userId} className="hover:bg-[var(--ff-hover)]">
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full font-bold ${
                            trader.rank === 1
                              ? 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]'
                              : trader.rank === 2
                              ? 'bg-[var(--ff-sunken)] text-[var(--ff-text-1)]'
                              : trader.rank === 3
                              ? 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]'
                              : 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]'
                          }`}
                        >
                          {trader.rank}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-[var(--ff-text-1)]">
                        {trader.username || '—'}
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--ff-text-2)]">
                        {trader.country || '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-[var(--ff-text-1)]">
                        {formatNumber(trader.totalTrades)}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-[var(--ff-text-1)]">
                        {pct(trader.winRate)}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm font-semibold ${pnlColor}`}>
                        {pnl >= 0 ? '+' : ''}{formatNumber(pnl)} coins
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SimulationStats;
