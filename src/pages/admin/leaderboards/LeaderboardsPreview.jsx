import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { clientApi } from '@/api/axios';
import { useAuth } from '../../../context/AuthContext';
import LeaderboardTable from '../../../components/admin/leaderboards/LeaderboardTable';
import { useCachedState } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';

function BoardSkeleton() {
  return (
    <div className="ff-card rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-[var(--ff-border)]">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-32 mt-2" />
      </div>
      <div className="p-6 space-y-3">
        {Array.from({ length: 5 }).map((_, j) => (
          <div key={j} className="flex items-center gap-4">
            <Skeleton className="w-8 h-8 rounded-full" />
            <Skeleton className="w-10 h-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="w-24 h-6" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LeaderboardsPreview() {
  const { isAuthenticated } = useAuth();
  // Cached so coming back to this page shows the last boards at once while
  // they refresh. Each board loads on its own and shows as soon as it lands.
  const [loadingCoins, setLoadingCoins] = useState(true);
  const [loadingSimulation, setLoadingSimulation] = useState(true);
  const [coinsLeaderboard, setCoinsLeaderboard] = useCachedState('leaderboards-preview:coins', null);
  const [winRateLeaderboard, setWinRateLeaderboard] = useCachedState('leaderboards-preview:simulation', null);
  const loading = loadingCoins || loadingSimulation;
  const showCoinsSkeleton = loadingCoins && !coinsLeaderboard;
  const showSimulationSkeleton = loadingSimulation && !winRateLeaderboard;

  // Note: These endpoints are on the client API but now accept both user and admin tokens
  const loadCoins = async (isRefresh) => {
    if (!isRefresh) setLoadingCoins(true);
    try {
      const coinsData = await clientApi.get('/leaderboard/all-time/coins', { params: { limit: 20 } });
      setCoinsLeaderboard({ ...coinsData, type: 'coins' });
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to load coins leaderboard';
      toast.error(message);
      console.error('Coins leaderboard fetch error:', error);
    } finally {
      setLoadingCoins(false);
    }
  };

  const loadSimulation = async (isRefresh) => {
    if (!isRefresh) setLoadingSimulation(true);
    try {
      const simulationData = await clientApi.get('/simulation/leaderboard/global', { params: { limit: 20, week: 'current' } });

      // Transform simulation leaderboard to match expected format
      const transformedSimulation = {
        type: 'simulation',
        range: 'current-week',
        entries: simulationData.leaderboard.map(entry => ({
          rank: entry.rank,
          userId: entry.userId,
          fullName: entry.username,
          totalProfitLoss: entry.totalProfitLoss,
          totalTrades: entry.totalTrades,
          winRate: entry.winRate
        })),
        total: simulationData.total,
        weekNumber: simulationData.weekNumber,
        weekYear: simulationData.weekYear
      };
      
      setWinRateLeaderboard(transformedSimulation);
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to load simulation leaderboard';
      toast.error(message);
      console.error('Simulation leaderboard fetch error:', error);
    } finally {
      setLoadingSimulation(false);
    }
  };

  const loadLeaderboards = (isRefresh = false) => {
    if (!isAuthenticated) return;
    loadCoins(isRefresh);
    loadSimulation(isRefresh);
  };

  useEffect(() => {
    loadLeaderboards();
  }, [isAuthenticated]);

  const handleRefresh = () => {
    loadLeaderboards(true);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--ff-text-1)]"><PageIcon />Leaderboards Preview</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">View all-time leaderboards for coins and win rates</p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ff-primary)] text-white rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {showCoinsSkeleton ? (
          <BoardSkeleton />
        ) : (
          <div className={`transition-opacity ${loadingCoins ? 'opacity-60' : ''}`}>
            <LeaderboardTable 
              leaderboard={coinsLeaderboard} 
              title="All-Time Coins Earned" 
            />
          </div>
        )}
        {showSimulationSkeleton ? (
          <BoardSkeleton />
        ) : (
          <div className={`transition-opacity ${loadingSimulation ? 'opacity-60' : ''}`}>
            <LeaderboardTable 
              leaderboard={winRateLeaderboard} 
              title="Simulation Trading Leaderboard (Current Week)" 
            />
          </div>
        )}
      </div>

      <div className="bg-[var(--ff-primary-soft)] border border-[var(--ff-border)] rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-[var(--ff-link)] mb-2">Calculation Methods</h3>
        <div className="text-sm text-[var(--ff-link)] space-y-1">
          <p><strong>Coins Leaderboard:</strong> Total coins earned across all activities</p>
          <p><strong>Simulation Trading Leaderboard:</strong> Ranked by total profit/loss in the current week. Win rate = (Profitable trades ÷ Total trades) × 100</p>
        </div>
      </div>
    </div>
  );
}
