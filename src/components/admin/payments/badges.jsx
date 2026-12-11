// Labels and badges shared by the Payments admin tabs.

export const KIND_LABELS = {
  funcoin: 'FunCoins',
  course: 'Course',
  pro_signal: 'Pro Signals',
  coins: 'FunCoins',
};

export const CHANNEL_LABELS = {
  stripe: 'Stripe',
  apple: 'App Store',
  google: 'Google Play',
  funcoin: 'Paid with coins',
  free: 'Free',
  admin: 'Admin grant',
  dev: 'Dev (no payment)',
  razorpay: 'Razorpay (legacy)',
  unknown: 'Unknown',
};

// Why a purchase was refunded, in words an admin can act on.
export const REFUND_REASON_LABELS = {
  stripe_refund: 'Refunded in Stripe',
  stripe_dispute: 'Chargeback',
  admin_refund: 'Refunded by admin',
  admin_revoke: 'Revoked by admin',
  apple_refund: 'Refunded by Apple',
  apple_revoke: 'Revoked by Apple',
  apple_revoked_on_verify: 'Refunded by Apple',
  google_refund: 'Refunded by Google Play',
};

export function refundReasonLabel(reason) {
  if (!reason) return null;
  return REFUND_REASON_LABELS[reason] || reason.replace(/_/g, ' ');
}

const STATUS_CLASSES = {
  paid: 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]',
  created: 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]',
  failed: 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]',
  refunded: 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]',
};

const STATUS_LABELS = {
  paid: 'Paid',
  created: 'Not paid yet',
  failed: 'Failed',
  refunded: 'Refunded',
};

export function StatusBadge({ status }) {
  const cls = STATUS_CLASSES[status] || STATUS_CLASSES.failed;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${cls}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

const CHANNEL_CLASSES = {
  stripe: 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]',
  apple: 'bg-[var(--ff-primary)] text-white',
  google: 'bg-[var(--ff-profit-soft)] text-[var(--ff-on-profit-soft)]',
  admin: 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]',
  funcoin: 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]',
};

// `test`: a Play license-tester or App Store sandbox purchase (the backend's
// `testPurchase`). No money moved, so it reads "Google Play · Test".
export function ChannelBadge({ channel, test = false }) {
  const cls = CHANNEL_CLASSES[channel] || 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]';
  const label = CHANNEL_LABELS[channel] || channel;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap ${cls} ${
        test ? 'border border-dashed border-[var(--ff-reward)]' : ''
      }`}
      title={test ? 'Test purchase: no money was charged' : undefined}
    >
      {test ? `${label} · Test` : label}
    </span>
  );
}

export const inputClass =
  'w-full px-3 py-2 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)]';

export const selectClass =
  'px-3 py-2 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] text-sm text-[var(--ff-text-1)]';
