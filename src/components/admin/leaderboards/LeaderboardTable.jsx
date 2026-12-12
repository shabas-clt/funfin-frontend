import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

// `loadError` is true when the board's last load failed: with no entries the
// card shows the error and Try again; with older entries it keeps them and
// adds a note. `emptyText` says when people will show up on an empty board.
export default function LeaderboardTable({ leaderboard, title, loadError = false, onRetry, retrying = false, emptyText }) {
  if (!leaderboard || !leaderboard.entries || leaderboard.entries.length === 0) {
    return (
      <div className="ff-card rounded-2xl p-6">
        <h3 className="text-[16px] font-semibold text-[var(--ff-text-1)]">{title}</h3>
        {loadError ? (
          <ErrorState compact what="this leaderboard" onRetry={onRetry} retrying={retrying} />
        ) : (
          <StatePanel compact art="podium" title="No one on this board yet" text={emptyText} />
        )}
      </div>
    );
  }

  return (
    <div className="ff-card rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-[var(--ff-border)]">
        <h3 className="text-[16px] font-semibold text-[var(--ff-text-1)]">{title}</h3>
        <p className="text-sm text-[var(--ff-text-2)] mt-1">
          Top {leaderboard.entries.length} users • Total: {leaderboard.total}
        </p>
        {loadError && <StaleNote onRetry={onRetry} what="the last board" className="mt-1" />}
      </div>
      
      <div className="overflow-x-auto px-2">
        <table className="w-full text-[13px] text-left whitespace-nowrap">
          <thead>
            <tr className="border-b border-[var(--ff-border)]">
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Rank
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                User
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                {leaderboard.type === 'coins' ? 'Total coins' : 
                 leaderboard.type === 'simulation' ? 'Profit/Loss' : 'Win rate'}
              </th>
              {(leaderboard.type === 'win-rate' || leaderboard.type === 'simulation') && (
                <>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                    {leaderboard.type === 'simulation' ? 'Trades' : 'Predictions'}
                  </th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                    Win rate
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium">
            {leaderboard.entries.map((entry, index) => (
              <tr key={entry.userId} className="hover:bg-[var(--ff-hover)] transition-colors">
                <td className="px-4 py-2.5">
                  <div className="flex items-center">
                    <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                      index === 0 ? 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]' :
                      index === 1 ? 'bg-[var(--ff-sunken)] text-[var(--ff-text-1)]' :
                      index === 2 ? 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]' :
                      'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]'
                    }`}>
                      {entry.rank}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="flex-shrink-0">
                      {entry.user?.profilePicUrl ? (
                        <img
                          className="w-9 h-9 rounded-full object-cover shadow-sm"
                          src={entry.user.profilePicUrl}
                          alt={entry.user.fullName}
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-[var(--ff-border-strong)] flex items-center justify-center">
                          <span className="text-[var(--ff-text-2)] font-medium text-sm">
                            {(entry.fullName || entry.user?.fullName)?.charAt(0) || '?'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="font-semibold text-[var(--ff-text-1)]">
                        {entry.fullName || entry.user?.fullName || 'Unknown user'}
                      </div>
                      <div className="text-[11px] text-[var(--ff-text-3)] font-normal">
                        ID: {entry.userId}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="font-medium text-[var(--ff-text-1)]">
                    {leaderboard.type === 'coins' ? 
                      `${entry.totalCoins?.toLocaleString() || 0} coins` :
                      leaderboard.type === 'simulation' ?
                      <span className={entry.totalProfitLoss >= 0 ? 'text-[var(--ff-profit)]' : 'text-[var(--ff-loss)]'}>
                        {entry.totalProfitLoss >= 0 ? '+' : ''}{entry.totalProfitLoss?.toLocaleString() || 0} coins
                      </span> :
                      `${(entry.winRate || 0).toFixed(1)}%`
                    }
                  </div>
                </td>
                {(leaderboard.type === 'win-rate' || leaderboard.type === 'simulation') && (
                  <>
                    <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                      {leaderboard.type === 'simulation' ? entry.totalTrades || 0 : entry.totalPredictions || 0}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-[var(--ff-text-1)]">
                        {(entry.winRate || 0).toFixed(1)}%
                      </div>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
