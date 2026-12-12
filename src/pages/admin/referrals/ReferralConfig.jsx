import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { Skeleton } from '@/components/ui/skeleton';
import { referralApi } from '@/api/referralApi';
import { useAuth } from '../../../context/AuthContext';
import ConfigForm from '../../../components/admin/referrals/ConfigForm';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState } from '@/components/console/StatePanel';

export default function ReferralConfig() {
  const { isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState(null);
  const [tries, setTries] = useState(0);

  const loadConfig = async () => {
    if (!isAuthenticated) return;
    setLoading(true);

    try {
      const data = await referralApi.getConfig();
      setConfig(data);
    } catch (error) {
      setTries((n) => n + 1);
      const message = typeof error === 'string' ? error : 'Couldn’t load the referral settings';
      toast.error(message);
      console.error('Config fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, [isAuthenticated]);

  const handleSave = async (formData) => {
    try {
      const updated = await referralApi.updateConfig(formData);
      setConfig(updated);
      toast.success('Configuration updated successfully');
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to update config';
      toast.error(message);
      throw error;
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Referral system configuration</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">Manage referral system settings and rewards</p>
        </div>
      </div>

      {loading && !(config === null && tries > 0) ? (
        <div className="space-y-5">
          <div className="ff-card rounded-2xl p-6">
            <Skeleton className="h-6 w-48 mb-4" />
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-6 w-20" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-6 w-32" />
              </div>
            </div>
          </div>
          <div className="ff-card rounded-2xl p-6">
            <Skeleton className="h-6 w-48 mb-4" />
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        </div>
      ) : config ? (
        <ConfigForm config={config} onSave={handleSave} />
      ) : (
        <ErrorState card what="the referral settings" onRetry={loadConfig} retrying={loading} tries={tries} />
      )}
    </div>
  );
}
