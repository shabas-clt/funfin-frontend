import { ShieldCheck, ShieldAlert, ShieldX } from 'lucide-react';

// Maps a fraud risk level (ADMIN.md §10) to its colour + icon.
const RISK_CONFIG = {
  low: {
    label: 'Low risk',
    icon: ShieldCheck,
    class: 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]',
  },
  medium: {
    label: 'Medium risk',
    icon: ShieldAlert,
    class: 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]',
  },
  high: {
    label: 'High risk',
    icon: ShieldX,
    class: 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]',
  },
};

export function getRiskConfig(level) {
  return RISK_CONFIG[level] || RISK_CONFIG.low;
}

export default function RiskBadge({ level, score, showLabel = true }) {
  // No assessment available (e.g. settled payouts may omit it).
  if (!level) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--ff-sunken)] text-[var(--ff-text-2)]">
        N/A
      </span>
    );
  }

  const config = getRiskConfig(level);
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${config.class}`}>
      <Icon className="w-3 h-3" />
      {showLabel ? config.label : level}
      {typeof score === 'number' && <span className="opacity-70">· {score}</span>}
    </span>
  );
}
