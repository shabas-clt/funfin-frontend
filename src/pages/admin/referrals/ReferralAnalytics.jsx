import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { useAuth } from '../../../context/AuthContext';
import StatsCards from '../../../components/admin/referrals/StatsCards';
import StatusPieChart from '../../../components/admin/referrals/StatusPieChart';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState, StaleNote } from '@/components/console/StatePanel';

export default function ReferralAnalytics() {
  const { isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  // Cached so coming back to this page shows the last numbers at once while
  // they refresh.
  const [analytics, setAnalytics] = useCachedState('referral-analytics:data', null);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  const showSkeleton = loading && !analytics;
  const isRefreshing = loading && !showSkeleton;

  // A refresh also marks the page as loading, so Refresh is disabled until it
  // lands and the figures on screen dim instead of turning into bones.
  const loadAnalytics = async () => {
    if (!isAuthenticated) return;
    setLoading(true);

    try {
      const data = await api.get('/admin/referral/analytics');
      setAnalytics(data);
      setLoadError(false);
    } catch (error) {
      setLoadError(true);
      setTries((n) => n + 1);
      const message = typeof error === 'string' ? error : 'Couldn’t load the referral analytics';
      toast.error(message);
      console.error('Analytics fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [isAuthenticated]);

  const handleRefresh = () => {
    loadAnalytics();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Referral analytics</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">View referral system performance and statistics</p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          type="button"
          className="inline-flex h-9 items-center gap-2 px-4 bg-[var(--ff-primary)] text-white rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loadError && analytics && <StaleNote onRetry={handleRefresh} what="the last figures" />}

      {!analytics && loadError ? (
        <ErrorState card what="the referral analytics" onRetry={handleRefresh} retrying={loading} tries={tries} />
      ) : showSkeleton ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Card key={i} className="border-0 bg-[var(--ff-surface)] rounded-2xl">
                <CardContent className="p-5 space-y-4">
                  <Skeleton className="h-3.5 w-28" />
                  <div className="flex items-center gap-4">
                    <Skeleton className="w-12 h-12 rounded-full" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="ff-card rounded-2xl p-6">
            <Skeleton className="h-6 w-48 mb-4" />
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
        </div>
      ) : analytics ? (
        <div className={`space-y-6 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
          <StatsCards analytics={analytics} />
          <StatusPieChart analytics={analytics} />
        </div>
      ) : null}
    </div>
  );
}
