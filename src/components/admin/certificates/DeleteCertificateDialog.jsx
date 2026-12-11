import { AlertTriangle } from 'lucide-react';

export default function DeleteCertificateDialog({ certificate, onConfirm, onCancel, deleting }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="ff-card rounded-2xl max-w-md w-full p-6-xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[var(--ff-loss-soft)] flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-[var(--ff-loss)]" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-[var(--ff-text-1)]">Delete certificate</h3>
            <p className="text-sm text-[var(--ff-text-2)]">This action cannot be undone</p>
          </div>
        </div>

        <div className="mb-6">
          <p className="text-[var(--ff-text-1)]">
            Delete this certificate? The record and its PDF will be removed. The
            student can regenerate it later if they completed the course.
          </p>
          <div className="mt-3 p-3 bg-[var(--ff-sunken)] rounded-lg border border-[var(--ff-border)]">
            <p className="text-sm font-mono font-medium text-[var(--ff-text-1)]">{certificate.certificateId}</p>
            <p className="text-sm text-[var(--ff-text-2)] mt-1">
              {certificate.studentName} — {certificate.courseTitle}
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={deleting}
            className="flex-1 px-4 py-2 bg-[var(--ff-border-strong)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors font-medium"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex-1 px-4 py-2 bg-[var(--ff-loss-fill)] text-white rounded-lg hover:bg-[var(--ff-loss-fill)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors font-medium"
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
