import { useState } from 'react';
import { XCircle } from 'lucide-react';

// Collects the mandatory rejection reason (ADMIN.md §9, 1–500 chars) before
// returning the locked funds to the user. The reason is shown to the user on
// their ledger, so it has to be present.
export default function RejectPayoutDialog({ payout, onConfirm, onCancel, rejecting }) {
  const [reason, setReason] = useState('');
  const trimmed = reason.trim();
  const tooLong = trimmed.length > 500;
  const valid = trimmed.length >= 1 && !tooLong;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
      <div className="ff-card rounded-2xl max-w-md w-full p-6-xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[var(--ff-loss-soft)] flex items-center justify-center">
            <XCircle className="w-6 h-6 text-[var(--ff-loss)]" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-[var(--ff-text-1)]">Reject payout</h3>
            <p className="text-sm text-[var(--ff-text-2)]">Funds return to the user's balance</p>
          </div>
        </div>

        <div className="mb-4">
          <p className="text-sm text-[var(--ff-text-2)] mb-3">
            Rejecting <span className="font-semibold">{payout.userName}</span>'s request. The reason below is
            shown to the user on their ledger.
          </p>
          <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1.5 uppercase tracking-wide">
            Reason <span className="text-[var(--ff-loss)]">*</span>
          </label>
          <textarea
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="e.g. Bank name does not match account holder"
            className="w-full px-3 py-2 text-sm border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-[var(--ff-text-1)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-loss-soft)] resize-none"
          />
          <div className="flex justify-end mt-1">
            <span className={`text-[11px] ${tooLong ? 'text-[var(--ff-loss)]' : 'text-[var(--ff-text-3)]'}`}>{trimmed.length}/500</span>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={rejecting}
            className="flex-1 px-4 py-2 bg-[var(--ff-border-strong)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors font-medium"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(trimmed)}
            disabled={rejecting || !valid}
            className="flex-1 px-4 py-2 bg-[var(--ff-loss-fill)] text-white rounded-lg hover:bg-[var(--ff-loss-fill)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors font-medium"
          >
            {rejecting ? 'Rejecting…' : 'Reject payout'}
          </button>
        </div>
      </div>
    </div>
  );
}
