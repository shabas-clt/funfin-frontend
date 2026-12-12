import { useCallback, useState } from 'react';
import { RotateCcw, Undo2, Ban } from 'lucide-react';
import { toast } from 'react-toastify';
import { paymentsApi, errorText } from '@/api/paymentsApi';
import { useAuth } from '@/context/AuthContext';
import { formatInr, formatUsd, formatShortDateTime, formatNumber } from '@/lib/format';
import ActionDialog from './ActionDialog';
import { ChannelBadge, KIND_LABELS, StatusBadge, refundReasonLabel } from './badges';
import { StatePanel, TableState } from '@/components/console/StatePanel';

// Grey bones in the shape of table rows, shown while a list loads for the first time.
export function SkeletonRows({ cols, rows = 6 }) {
  const widths = ['w-24', 'w-32', 'w-40', 'w-16', 'w-20', 'w-16', 'w-14'];
  return Array.from({ length: rows }, (_, r) => (
    <tr key={r} aria-hidden="true">
      {Array.from({ length: cols }, (_, c) => (
        <td key={c} className="px-4 py-3">
          <div className={`h-4 max-w-full animate-pulse rounded bg-[var(--ff-sunken)] ${widths[c % widths.length]}`} />
        </td>
      ))}
    </tr>
  ));
}

// What each action does, said plainly before the admin confirms.
function describe(row, type) {
  const what =
    row.kind === 'funcoin'
      ? `${formatNumber(row.coins)} FunCoins`
      : row.kind === 'course'
        ? `the course "${row.item}"`
        : 'this Pro Signals pass';
  if (type === 'refund') {
    const via = row.channel === 'google' ? 'Google Play' : 'Stripe';
    return {
      title: `Refund in ${via}`,
      confirmLabel: 'Refund and remove access',
      danger: true,
      description: (
        <>
          <p>
            Sends the full payment back to the customer through {via}, then removes {what}.
          </p>
          {row.kind === 'funcoin' && (
            <p className="text-[var(--ff-on-warning-soft)]">
              Coins the user already spent can't be taken back; they show up under Refund issues.
            </p>
          )}
          <p className="font-medium">The money can't be pulled back after this.</p>
        </>
      ),
    };
  }
  if (type === 'revoke') {
    return {
      title: 'Revoke access',
      confirmLabel: 'Revoke',
      danger: true,
      description: (
        <>
          <p>Removes {what} without moving any money.</p>
          {row.channel === 'apple' && (
            <p>
              App Store purchases can only be refunded by Apple. Use this for fraud or
              abuse; Apple keeps the payment.
            </p>
          )}
        </>
      ),
    };
  }
  return {
    title: 'Restore access',
    confirmLabel: 'Restore',
    danger: false,
    description: (
      <p>
        Gives {what} back and marks the purchase paid again. No money moves.
        {row.kind === 'pro_signal' && ' Pro gets the days that were unused when it was refunded.'}
      </p>
    ),
  };
}

// Refund / revoke / restore with a reason dialog. `onDone` reloads the caller.
export function usePurchaseActions(onDone) {
  const [action, setAction] = useState(null);

  const open = useCallback(
    (row, type) => {
      const run = async (reason) => {
        try {
          await paymentsApi[type](row.kind, row.id, reason);
          toast.success(
            type === 'refund' ? 'Refunded' : type === 'revoke' ? 'Access revoked' : 'Access restored',
          );
          onDone?.();
        } catch (err) {
          toast.error(errorText(err, 'Action failed'));
          throw err;
        }
      };
      setAction({ ...describe(row, type), run });
    },
    [onDone],
  );

  const dialog = <ActionDialog action={action} onClose={() => setAction(null)} />;
  return { open, dialog };
}

function Amount({ row }) {
  if (row.channel === 'admin' || row.channel === 'free') {
    return <span className="text-[var(--ff-text-3)] text-xs">—</span>;
  }
  if (row.channel === 'funcoin') {
    return <span className="text-xs text-[var(--ff-text-2)]">Coins</span>;
  }
  return (
    <>
      {row.amountUsd != null ? formatUsd(row.amountUsd) : formatInr(row.amountInr)}
      {row.currencyCharged && row.amountCharged != null && (
        <span className="block text-[11px] font-normal text-[var(--ff-text-3)]">
          charged {row.amountCharged} {row.currencyCharged.toUpperCase()}
        </span>
      )}
    </>
  );
}

// `state` is what the body shows when there are no rows (an error, the empty
// state or the no-match state); the caller knows which one applies.
export default function PurchaseTable({ rows, loading, onReload, onOpenUser, showUser = true, state }) {
  const { admin } = useAuth();
  // Admins and super admins can refund (same responsibilities, 2026-12-10).
  const canRefund = ['admin', 'superadmin'].includes(String(admin?.role || '').toLowerCase());
  const { open, dialog } = usePurchaseActions(onReload);
  const cols = showUser ? 7 : 6;

  return (
    <>
      <div className="overflow-x-auto -mx-4">
        <table className="min-w-full text-sm">
          <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
            <tr>
              <th className="px-4 py-2.5 font-medium text-xs">When</th>
              {showUser && <th className="px-4 py-2.5 font-medium text-xs">User</th>}
              <th className="px-4 py-2.5 font-medium text-xs">Item</th>
              <th className="px-4 py-2.5 font-medium text-xs">Channel</th>
              <th className="px-4 py-2.5 font-medium text-right text-xs">Amount</th>
              <th className="px-4 py-2.5 font-medium text-xs">Status</th>
              <th className="px-4 py-2.5 font-medium text-right text-xs">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ff-border)]">
            {loading && <SkeletonRows cols={cols} />}
            {!loading && rows.length === 0 && (
              <TableState colSpan={cols}>
                {state || (
                  <StatePanel compact art="payments" title="No purchases yet" text="Purchases from the app show up here." />
                )}
              </TableState>
            )}
            {!loading &&
              rows.map((row) => (
                <tr key={`${row.kind}:${row.id}`} className="hover:bg-[var(--ff-hover)] align-top">
                  <td className="px-4 py-2.5 text-[var(--ff-text-2)] whitespace-nowrap">
                    {formatShortDateTime(row.createdAt)}
                  </td>
                  {showUser && (
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => row.userId && onOpenUser?.(row.userId)}
                        className="text-left hover:underline"
                      >
                        <div className="text-[var(--ff-text-1)]">{row.userName || '—'}</div>
                        <div className="text-[11px] text-[var(--ff-text-2)]">
                          {row.userEmail || row.userId}
                        </div>
                      </button>
                    </td>
                  )}
                  <td className="px-4 py-2.5">
                    <div className="text-[var(--ff-text-1)]">{row.item}</div>
                    <div className="text-[11px] text-[var(--ff-text-2)]">
                      {KIND_LABELS[row.kind]}
                      {row.kind === 'pro_signal' && row.endsAt && ` · until ${formatShortDateTime(row.endsAt)}`}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <ChannelBadge channel={row.channel} test={row.testPurchase} />
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-[var(--ff-text-1)] whitespace-nowrap">
                    <Amount row={row} />
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={row.status} />
                    {row.status === 'refunded' && (
                      <div className="text-[11px] text-[var(--ff-text-2)] mt-1">
                        {refundReasonLabel(row.refundReason)}
                        {row.clawbackShortfall > 0 && (
                          <span className="block text-[var(--ff-on-warning-soft)]">
                            {formatNumber(row.clawbackShortfall)} coins already spent
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1">
                      {row.actions?.refund && canRefund && (
                        <button
                          type="button"
                          onClick={() => open(row, 'refund')}
                          title="Refund the payment and remove access"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[var(--ff-loss)] hover:bg-[var(--ff-loss-soft)]"
                        >
                          <Undo2 className="w-3.5 h-3.5" /> Refund
                        </button>
                      )}
                      {row.actions?.revoke && (
                        <button
                          type="button"
                          onClick={() => open(row, 'revoke')}
                          title="Remove access without moving money"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]"
                        >
                          <Ban className="w-3.5 h-3.5" /> Revoke
                        </button>
                      )}
                      {row.actions?.restore && (
                        <button
                          type="button"
                          onClick={() => open(row, 'restore')}
                          title="Give access back"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[var(--ff-profit)] hover:bg-[var(--ff-profit-soft)]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restore
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {dialog}
    </>
  );
}

export function Pager({ skip, total, pageSize, loading, onPage }) {
  if (total <= pageSize) return null;
  return (
    <div className="flex items-center justify-between pt-2">
      <button
        type="button"
        disabled={skip === 0 || loading}
        onClick={() => onPage(Math.max(0, skip - pageSize))}
        className="inline-flex h-8 items-center rounded-lg px-3 text-xs text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
      >
        Previous
      </button>
      <div className="text-xs text-[var(--ff-text-2)]">
        {skip + 1}–{Math.min(skip + pageSize, total)} of {total}
      </div>
      <button
        type="button"
        disabled={skip + pageSize >= total || loading}
        onClick={() => onPage(skip + pageSize)}
        className="inline-flex h-8 items-center rounded-lg px-3 text-xs text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
      >
        Next
      </button>
    </div>
  );
}
