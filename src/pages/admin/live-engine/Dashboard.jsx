import { useState, useEffect } from 'react';
import { Activity, Database, Key, TrendingUp, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import { useCachedState, hasCached } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';

export default function LiveEngineDashboard() {
  // Cached so coming back to this page shows the last numbers at once while
  // they refresh. Health and token stats load separately, so each section
  // shows as soon as its own request returns.
  const [health, setHealth] = useCachedState('live-engine-dashboard:health', null);
  const [stats, setStats] = useCachedState('live-engine-dashboard:stats', []);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const showHealthSkeleton = loadingHealth && !hasCached('live-engine-dashboard:health');
  const showStatsSkeleton = loadingStats && !hasCached('live-engine-dashboard:stats');
  const isRefreshingStats = loadingStats && !showStatsSkeleton;

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchHealth = async (isRefresh) => {
    if (!isRefresh) setLoadingHealth(true);
    try {
      setHealth(await api.get('/live-engine/health'));
    } catch {
      toast.error('Failed to fetch live engine health');
    } finally {
      setLoadingHealth(false);
    }
  };

  const fetchStats = async (isRefresh) => {
    if (!isRefresh) setLoadingStats(true);
    try {
      setStats(await api.get('/live-engine/tokens/stats'));
    } catch {
      toast.error('Failed to fetch token stats');
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    await Promise.all([fetchHealth(isRefresh), fetchStats(isRefresh)]);
    setRefreshing(false);
  };

  const handleRefresh = () => {
    fetchData(true);
  };

  const healthyTokens = stats.filter((s) => s.is_healthy).length;
  const totalRequests = stats.reduce((sum, s) => sum + s.daily_requests, 0);
  const totalBandwidth = stats.reduce((sum, s) => sum + s.monthly_bandwidth_mb, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--ff-text-1)]"><PageIcon />
            Live Engine Dashboard
          </h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">
            Monitor your data engine performance and token usage
          </p>
        </div>
        <Button
          onClick={handleRefresh}
          disabled={refreshing}
          className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white shadow-sm flex items-center gap-2 px-3 sm:px-4 h-9 sm:h-10 text-sm sm:text-base flex-shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">{refreshing ? 'Refreshing...' : 'Refresh'}</span>
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Key}
          label="Active Tokens"
          value={`${healthyTokens} / ${stats.length}`}
          color="blue"
          loading={showStatsSkeleton}
        />
        <StatCard
          icon={Activity}
          label="Requests Today"
          value={totalRequests.toLocaleString()}
          color="green"
          loading={showStatsSkeleton}
        />
        <StatCard
          icon={TrendingUp}
          label="Bandwidth (Month)"
          value={`${totalBandwidth.toFixed(1)} MB`}
          color="purple"
          loading={showStatsSkeleton}
        />
        <StatCard
          icon={Database}
          label="Database"
          value={health?.database?.postgresql === 'connected' ? 'Connected' : 'Disconnected'}
          color={health?.database?.postgresql === 'connected' ? 'green' : 'red'}
          loading={showHealthSkeleton}
        />
      </div>

      {/* Collection Status */}
      <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
        <CardContent className="p-5">
          <h2 className="text-lg font-semibold text-[var(--ff-text-1)] mb-4">
            Collection Status
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {showHealthSkeleton ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[62px] rounded-lg" />)
            ) : (
              <>
                <CollectionStatus asset="Bitcoin" enabled={health?.collection?.bitcoin} />
                <CollectionStatus asset="Gold" enabled={health?.collection?.gold} />
                <CollectionStatus asset="Silver" enabled={health?.collection?.silver} />
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Token Usage */}
      <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
        <CardContent className="p-5">
          <h2 className="text-lg font-semibold text-[var(--ff-text-1)] mb-4">
            Token Usage
          </h2>
          <div className={`space-y-4 transition-opacity ${isRefreshingStats ? 'opacity-60' : ''}`}>
            {showStatsSkeleton ? (
              Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)
            ) : stats.length === 0 ? (
              <p className="text-[var(--ff-text-2)] text-center py-8">
                No tokens configured
              </p>
            ) : (
              stats.map((token) => <TokenUsageBar key={token.token_id} token={token} />)
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

const StatCard = ({ icon: Icon, label, value, color, loading = false }) => {
  const colors = {
    blue: 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]',
    green: 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]',
    purple: 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]',
    red: 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]',
  };

  return (
    <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
      <CardContent className="p-5">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-lg ${colors[color]}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm text-[var(--ff-text-2)]">{label}</p>
            {loading ? (
              <Skeleton className="h-6 w-20 mt-1" />
            ) : (
              <p className="text-xl font-bold text-[var(--ff-text-1)]">{value}</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const CollectionStatus = ({ asset, enabled }) => (
  <div className="flex items-center justify-between p-4 bg-[var(--ff-sunken)] rounded-lg">
    <span className="font-medium text-[var(--ff-text-1)]">{asset}</span>
    <span
      className={`px-3 py-1 rounded-full text-sm font-medium ${
        enabled
          ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-on-profit-soft)]'
          : 'bg-[var(--ff-border-strong)] text-[var(--ff-text-2)]'
      }`}
    >
      {enabled ? 'Active' : 'Inactive'}
    </span>
  </div>
);

const TokenUsageBar = ({ token }) => {
  const getColor = (percentage) => {
    if (percentage >= 90) return 'bg-[var(--ff-loss-fill)]';
    if (percentage >= 70) return 'bg-[var(--ff-reward)]';
    return 'bg-[var(--ff-profit)]';
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[var(--ff-text-1)]">{token.name}</span>
          {token.assigned_to && (
            <span className="text-sm text-[var(--ff-text-2)]">
              ({token.assigned_to})
            </span>
          )}
        </div>
        <span
          className={`px-2 py-1 rounded text-xs font-medium ${
            token.is_healthy
              ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-on-profit-soft)]'
              : 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]'
          }`}
        >
          {token.is_healthy ? 'Healthy' : 'Limited'}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <div>
          <div className="flex justify-between mb-1 text-[var(--ff-text-2)]">
            <span>Hourly</span>
            <span className="font-medium text-[var(--ff-text-1)]">
              {token.hourly_requests}/{token.hourly_limit}
            </span>
          </div>
          <div className="w-full bg-[var(--ff-border-strong)] rounded-full h-2">
            <div
              className={`h-2 rounded-full ${getColor(token.hourly_percentage)}`}
              style={{ width: `${Math.min(token.hourly_percentage, 100)}%` }}
            />
          </div>
        </div>
        <div>
          <div className="flex justify-between mb-1 text-[var(--ff-text-2)]">
            <span>Daily</span>
            <span className="font-medium text-[var(--ff-text-1)]">
              {token.daily_requests}/{token.daily_limit}
            </span>
          </div>
          <div className="w-full bg-[var(--ff-border-strong)] rounded-full h-2">
            <div
              className={`h-2 rounded-full ${getColor(token.daily_percentage)}`}
              style={{ width: `${Math.min(token.daily_percentage, 100)}%` }}
            />
          </div>
        </div>
        <div>
          <div className="flex justify-between mb-1 text-[var(--ff-text-2)]">
            <span>Bandwidth</span>
            <span className="font-medium text-[var(--ff-text-1)]">
              {token.monthly_bandwidth_mb.toFixed(0)}/
              {token.monthly_bandwidth_limit_mb.toFixed(0)} MB
            </span>
          </div>
          <div className="w-full bg-[var(--ff-border-strong)] rounded-full h-2">
            <div
              className={`h-2 rounded-full ${getColor(token.bandwidth_percentage)}`}
              style={{ width: `${Math.min(token.bandwidth_percentage, 100)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
