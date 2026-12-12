import { AlertTriangle, Loader2 } from 'lucide-react';

// `busy` is true while the delete request runs: both buttons are disabled so
// a second click cannot send it twice.
export default function DeleteMemeDialog({ meme, onConfirm, onCancel, busy = false }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="ff-card rounded-2xl max-w-md w-full p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[var(--ff-loss-soft)] flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-[var(--ff-loss)]" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-[var(--ff-text-1)]">Delete meme</h3>
            <p className="text-sm text-[var(--ff-text-2)]">This action cannot be undone</p>
          </div>
        </div>

        <div className="mb-6">
          <p className="text-[var(--ff-text-1)]">
            Are you sure you want to delete this meme?
          </p>
          <div className="mt-3 p-3 bg-[var(--ff-sunken)] rounded-lg border border-[var(--ff-border)]">
            <p className="text-sm font-medium text-[var(--ff-text-1)]">{meme.title}</p>
            <p className="text-sm text-[var(--ff-text-2)] mt-1">
              by {meme.user?.fullName || 'Unknown'}
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex-1 px-4 py-2 bg-[var(--ff-border-strong)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-primary-pressed)] transition-colors font-medium disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 bg-[var(--ff-loss-fill)] text-white rounded-lg hover:bg-[var(--ff-loss-fill)] transition-colors font-medium disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {busy ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}