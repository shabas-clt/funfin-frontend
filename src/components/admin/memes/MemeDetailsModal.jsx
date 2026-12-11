import { X } from 'lucide-react';

export default function MemeDetailsModal({ meme, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--ff-surface)] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-[var(--ff-border)]">
        <div className="sticky top-0 bg-[var(--ff-surface)] border-b border-[var(--ff-border)] px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-[var(--ff-text-1)]">Meme Details</h2>
          <button
            onClick={onClose}
            className="text-[var(--ff-text-3)] hover:text-[var(--ff-text-2)] transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <h3 className="text-xs font-medium text-[var(--ff-text-2)] mb-2 uppercase tracking-wide">User</h3>
            <div className="flex items-center gap-3">
              {meme.user?.profilePicUrl ? (
                <img
                  src={meme.user.profilePicUrl}
                  alt={meme.user.fullName}
                  className="w-12 h-12 rounded-full object-cover shadow-sm"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[var(--ff-border-strong)] flex items-center justify-center">
                  <span className="text-[var(--ff-text-2)] font-medium text-lg">
                    {meme.user?.fullName?.charAt(0) || '?'}
                  </span>
                </div>
              )}
              <div>
                <p className="font-medium text-[var(--ff-text-1)]">{meme.user?.fullName || 'Unknown'}</p>
                <p className="text-sm text-[var(--ff-text-2)]">{meme.user?.email || 'N/A'}</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-medium text-[var(--ff-text-2)] mb-2 uppercase tracking-wide">Title</h3>
            <p className="text-[var(--ff-text-1)]">{meme.title}</p>
          </div>

          <div>
            <h3 className="text-xs font-medium text-[var(--ff-text-2)] mb-2 uppercase tracking-wide">Content</h3>
            <p className="text-[var(--ff-text-1)] whitespace-pre-wrap">{meme.content}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-medium text-[var(--ff-text-2)] mb-2 uppercase tracking-wide">Content Category</h3>
              <span className="inline-flex px-3 py-1.5 text-sm font-semibold rounded-full bg-[var(--ff-primary-soft)] text-[var(--ff-link)]">
                {meme.category}
              </span>
            </div>

            <div>
              <h3 className="text-xs font-medium text-[var(--ff-text-2)] mb-2 uppercase tracking-wide">Posting Category</h3>
              <span className="inline-flex px-3 py-1.5 text-sm font-semibold rounded-full bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]">
                {meme.postingCategory}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-medium text-[var(--ff-text-2)] mb-2 uppercase tracking-wide">Likes</h3>
              <p className="text-[var(--ff-text-1)] font-semibold">{meme.likesCount || 0}</p>
            </div>

            <div>
              <h3 className="text-xs font-medium text-[var(--ff-text-2)] mb-2 uppercase tracking-wide">Created At</h3>
              <p className="text-[var(--ff-text-1)]">
                {new Date(meme.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          {meme.updatedAt && (
            <div>
              <h3 className="text-xs font-medium text-[var(--ff-text-2)] mb-2 uppercase tracking-wide">Updated At</h3>
              <p className="text-[var(--ff-text-1)]">
                {new Date(meme.updatedAt).toLocaleString()}
              </p>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-[var(--ff-sunken)] px-6 py-4 border-t border-[var(--ff-border)]">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-[var(--ff-border-strong)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-primary-pressed)] transition-colors font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}