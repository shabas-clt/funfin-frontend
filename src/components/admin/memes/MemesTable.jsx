import { Eye, Trash2 } from 'lucide-react';

export default function MemesTable({ memes, onViewDetails, onDelete }) {
  const truncate = (text, maxLength) => {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  };

  return (
    <div className="ff-card rounded-2xl overflow-hidden">
      <div className="overflow-x-auto px-2">
        <table className="w-full text-[13px] text-left whitespace-nowrap">
          <thead>
            <tr className="border-b border-[var(--ff-border)]">
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                User
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Title
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Content
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Categories
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Likes
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Created
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] text-right font-medium">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium">
            {memes.map((meme) => (
              <tr key={meme.id} className="hover:bg-[var(--ff-hover)] group transition-colors">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="flex-shrink-0">
                      {meme.user?.profilePicUrl ? (
                        <img
                          className="w-9 h-9 rounded-full object-cover shadow-sm"
                          src={meme.user.profilePicUrl}
                          alt={meme.user.fullName}
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-[var(--ff-border-strong)] flex items-center justify-center">
                          <span className="text-[var(--ff-text-2)] font-medium text-sm">
                            {meme.user?.fullName?.charAt(0) || '?'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="font-semibold text-[var(--ff-text-1)] group-hover:text-[var(--ff-link)] transition-colors">
                        {meme.user?.fullName || 'Unknown'}
                      </div>
                      <div className="text-[11px] text-[var(--ff-text-3)] font-normal">#{meme.userId}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="text-[var(--ff-text-1)]">{truncate(meme.title, 50)}</div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="text-[var(--ff-text-2)]">{truncate(meme.content, 100)}</div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-col gap-1.5">
                    <span className="inline-flex px-2.5 py-1 text-[11px] font-semibold rounded-full bg-[var(--ff-primary-soft)] text-[var(--ff-link)]">
                      {meme.category}
                    </span>
                    <span className="inline-flex px-2.5 py-1 text-[11px] font-semibold rounded-full bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]">
                      {meme.postingCategory}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                  {meme.likesCount || 0}
                </td>
                <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                  {new Date(meme.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(meme)}
                      className="w-8 h-8 rounded-lg bg-[var(--ff-primary-soft)] hover:bg-[var(--ff-primary-soft)] transition-colors flex items-center justify-center"
                      title="View details"
                      aria-label="View details"
                    >
                      <Eye className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(meme)}
                      className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] hover:bg-[var(--ff-loss-soft)] transition-colors flex items-center justify-center"
                      title="Delete"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}