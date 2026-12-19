import { useState, useEffect } from 'react';
import { Activity, Database, Key, TrendingUp, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/api/axios';
import { useCachedState, hasCached } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState, StaleNote, StatePanel } from '@/components/console/StatePanel';

// Figures from the engine may be missing; never show NaN or undefined.
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const fixed = (v, d = 0) => (v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toFixed(d));

export default function LiveEngineDashboard() {
  // Cached so coming back to this page shows the last numbers at once while
  // they refresh. Health and token stats load separately, so each section
  // shows as soon as its own request returns.
  const [health, setHealth] = useCachedState('live-engine-dashboard:health', null);
  const [stats, setStats] = useCachedState('live-engine-dashboard:stats', []);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [healthError, setHealthError] = useState(false);
  const [statsError, setStatsError] = useState(false);
  const showHealthSkeleton = loadingHealth && !hasCached('live-engine-dashboard:health');
  const showStatsSkeleton = loadingStats && !hasCached('live-engine-dashboard:stats');
  const isRefreshingStats = loadingStats && !showStatsSkeleton;

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchHealth = async (isRefresh) => {
    if (!isRefresh) setLoadingHealth(true);
    setHealthError(false);
    try {
      setHealth(await api.get('/live-engine/health'));
    } catch {
      setHealthError(true);
    } finally {
      setLoadingHealth(false);
    }
  };

  const fetchStats = async (isRefresh) => {
    if (!isRefresh) setLoadingStats(true);
    setStatsError(false);
    try {
      const res = await api.get('/live-engine/tokens/stats');
      setStats(Array.isArray(res) ? res : []);
    } catch {
      setStatsError(true);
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
  const totalRequests = stats.reduce((sum, s) => sum + n(s.daily_requests), 0);
  const totalBandwidth = stats.reduce((sum, s) => sum + n(s.monthly_bandwidth_mb), 0);

  // Nothing to show for a section: its read failed and nothing older is cached.
  const healthMissing = healthError && !health;
  const statsMissing = statsError && !hasCached('live-engine-dashboard:stats');
  const stale = (healthError && !healthMissing) || (statsError && !statsMissing);
  const busy = refreshing || loadingHealth || loadingStats;
  const retry = () => fetchData();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
            Live engine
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
          <span className="hidden sm:inline">{refreshing ? 'Refreshing…' : 'Refresh'}</span>
        </Button>
      </div>
      {stale && <StaleNote onRetry={() => fetchData(true)} what="the last figures" />}

      {healthMissing && statsMissing ? (
        <ErrorState card art="offline" what="the live engine" text="The live engine isn’t answering. Nothing was changed. Try again in a moment." onRetry={retry} retrying={busy} />
      ) : (
      <>

      {/* Stats Cards */}
      <div className="engine-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Key}
          label="Active tokens"
          value={statsMissing ? '—' : `${healthyTokens} / ${stats.length}`}
          color="blue"
          loading={showStatsSkeleton}
        />
        <StatCard
          icon={Activity}
          label="Requests today"
          value={statsMissing ? '—' : totalRequests.toLocaleString()}
          color="green"
          loading={showStatsSkeleton}
        />
        <StatCard
          icon={TrendingUp}
          label="Bandwidth this month"
          value={statsMissing ? '—' : `${totalBandwidth.toFixed(1)} MB`}
          color="purple"
          loading={showStatsSkeleton}
        />
        <StatCard
          icon={Database}
          label="Database"
          value={healthMissing ? '—' : health?.database?.postgresql === 'connected' ? 'Connected' : 'Disconnected'}
          color={healthMissing ? 'blue' : health?.database?.postgresql === 'connected' ? 'green' : 'red'}
          loading={showHealthSkeleton}
        />
      </div>

      {/* Collection Status */}
      <Card className="border-0 bg-[var(--ff-surface)] rounded-2xl">
        <CardContent className="p-5">
          <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)] mb-4">
            Collection status
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {showHealthSkeleton ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[62px] rounded-lg" />)
            ) : healthMissing ? (
              <div className="md:col-span-3">
                <ErrorState compact art="offline" what="the collection status" text="The live engine isn’t answering. Nothing was changed. Try again in a moment." onRetry={retry} retrying={busy} />
              </div>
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
          <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)] mb-4">
            Token usage
          </h2>
          <div className={`space-y-4 transition-opacity ${isRefreshingStats ? 'opacity-60' : ''}`}>
            {showStatsSkeleton ? (
              Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)
            ) : statsMissing ? (
              <ErrorState compact art="offline" what="token usage" text="The live engine isn’t answering. Nothing was changed. Try again in a moment." onRetry={retry} retrying={busy} />
            ) : stats.length === 0 ? (
              <StatePanel compact art="box" title="No tokens yet" text="Add a market data token so the engine can collect prices." action={{ label: 'Manage tokens', to: '/admin/live-engine/tokens' }} />
            ) : (
              stats.map((token) => <TokenUsageBar key={token.token_id} token={token} />)
            )}
          </div>
        </CardContent>
      </Card>
      </>
      )}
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
              {fixed(token.hourly_requests)}/{fixed(token.hourly_limit)}
            </span>
          </div>
          <div className="w-full bg-[var(--ff-border-strong)] rounded-full h-2">
            <div
              className={`h-2 rounded-full ${getColor(token.hourly_percentage)}`}
              style={{ width: `${Math.min(n(token.hourly_percentage), 100)}%` }}
            />
          </div>
        </div>
        <div>
          <div className="flex justify-between mb-1 text-[var(--ff-text-2)]">
            <span>Daily</span>
            <span className="font-medium text-[var(--ff-text-1)]">
              {fixed(token.daily_requests)}/{fixed(token.daily_limit)}
            </span>
          </div>
          <div className="w-full bg-[var(--ff-border-strong)] rounded-full h-2">
            <div
              className={`h-2 rounded-full ${getColor(token.daily_percentage)}`}
              style={{ width: `${Math.min(n(token.daily_percentage), 100)}%` }}
            />
          </div>
        </div>
        <div>
          <div className="flex justify-between mb-1 text-[var(--ff-text-2)]">
            <span>Bandwidth</span>
            <span className="font-medium text-[var(--ff-text-1)]">
              {fixed(token.monthly_bandwidth_mb)}/
              {fixed(token.monthly_bandwidth_limit_mb)} MB
            </span>
          </div>
          <div className="w-full bg-[var(--ff-border-strong)] rounded-full h-2">
            <div
              className={`h-2 rounded-full ${getColor(token.bandwidth_percentage)}`}
              style={{ width: `${Math.min(n(token.bandwidth_percentage), 100)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
