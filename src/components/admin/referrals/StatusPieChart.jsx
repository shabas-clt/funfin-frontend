import { roleColors } from '@/lib/roleColors';
import { Pie } from 'react-chartjs-2';
import { useTheme } from '@/context/ThemeContext';
import { StatePanel } from '@/components/console/StatePanel';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend
} from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function StatusPieChart({ analytics }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const successfulReferrals = Number(analytics.successfulReferrals) || 0;
  const pendingReferrals = Number(analytics.pendingReferrals) || 0;
  const totalReferrals = successfulReferrals + pendingReferrals;

  const data = {
    labels: ['Successful', 'Pending'],
    datasets: [
      {
        data: [successfulReferrals, pendingReferrals],
        backgroundColor: [
          roleColors(isDark).series1, // successful
          roleColors(isDark).series2, // pending
        ],
        borderColor: [
          roleColors(isDark).surface,
          roleColors(isDark).surface
        ],
        borderWidth: 2
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          padding: 20,
          usePointStyle: true,
          color: roleColors(isDark).text2,
          font: {
            family: 'Poppins',
            size: 12
          }
        }
      },
      tooltip: {
        callbacks: {
          label: function(context) {
            const value = context.parsed;
            const percentage = totalReferrals > 0 ? ((value / totalReferrals) * 100).toFixed(1) : 0;
            return `${context.label}: ${value} (${percentage}%)`;
          }
        }
      }
    }
  };

  if (totalReferrals === 0) {
    return (
      <div className="ff-card rounded-2xl p-6">
        <h3 className="text-[16px] font-semibold text-[var(--ff-text-1)] mb-4">Referral status distribution</h3>
        <StatePanel
          compact
          art="data"
          title="No referral data yet"
          text="The chart fills in once people sign up with a referral code."
        />
      </div>
    );
  }

  return (
    <div className="ff-card rounded-2xl p-6">
      <h3 className="text-[16px] font-semibold text-[var(--ff-text-1)] mb-4">Referral status distribution</h3>
      <div className="h-64">
        <Pie data={data} options={options} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
        <div className="text-center">
          <p className="text-[var(--ff-text-2)]">Success rate</p>
          <p className="text-lg font-semibold text-[var(--ff-profit)]">
            {totalReferrals > 0 ? ((successfulReferrals / totalReferrals) * 100).toFixed(1) : 0}%
          </p>
        </div>
        <div className="text-center">
          <p className="text-[var(--ff-text-2)]">Pending rate</p>
          <p className="text-lg font-semibold text-[var(--ff-on-warning-soft)]">
            {totalReferrals > 0 ? ((pendingReferrals / totalReferrals) * 100).toFixed(1) : 0}%
          </p>
        </div>
      </div>
    </div>
  );
}
