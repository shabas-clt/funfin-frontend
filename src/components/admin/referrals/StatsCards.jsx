import { Users, CheckCircle, Clock, Coins, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { formatNumber } from '@/lib/format';

// Average with two decimals, or "—" when the server sent nothing usable.
function average(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n.toFixed(2) : '—';
}

export default function StatsCards({ analytics }) {
  const stats = [
    {
      title: 'Total referrals',
      value: formatNumber(analytics.totalReferrals || 0),
      icon: Users,
      bg: 'bg-[var(--ff-primary-soft)]',
      color: 'text-[var(--ff-link)]'
    },
    {
      title: 'Successful referrals',
      value: formatNumber(analytics.successfulReferrals || 0),
      icon: CheckCircle,
      bg: 'bg-[var(--ff-profit-soft)]',
      color: 'text-[var(--ff-profit)]'
    },
    {
      title: 'Pending referrals',
      value: formatNumber(analytics.pendingReferrals || 0),
      icon: Clock,
      bg: 'bg-[var(--ff-warning-soft)]',
      color: 'text-[var(--ff-star)]'
    },
    {
      title: 'Total coins awarded',
      value: formatNumber(analytics.totalCoinsAwarded || 0),
      icon: Coins,
      bg: 'bg-[var(--ff-primary-soft)]',
      color: 'text-[var(--ff-link)]'
    },
    {
      title: 'Avg referrals per user',
      value: average(analytics.averageReferralsPerUser),
      icon: TrendingUp,
      bg: 'bg-[var(--ff-primary-soft)]',
      color: 'text-[var(--ff-link)]'
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <Card key={index} className="border-0 bg-[var(--ff-surface)] rounded-2xl">
            <CardContent className="p-5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">{stat.title}</span>
              <div className="flex items-center gap-4 mt-3">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${stat.bg}`}>
                  <Icon className={`w-6 h-6 ${stat.color}`} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[28px] font-bold leading-tight tracking-tight tabular-nums truncate text-[var(--ff-text-1)]">{stat.value}</h3>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
