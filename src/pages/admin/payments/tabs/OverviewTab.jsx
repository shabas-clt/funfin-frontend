import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { Card, CardContent } from '@/components/ui/card';
import { paymentsApi, errorText } from '@/api/paymentsApi';
import { formatInr, formatNumber, formatUsd } from '@/lib/format';
import { CHANNEL_LABELS, KIND_LABELS, refundReasonLabel, selectClass } from '@/components/admin/payments/badges';
import { useCachedState, useLatestRequest } from '@/lib/pageCache';

const RANGES = [7, 30, 90, 365];

function Stat({ label, value, hint, tone, onClick }) {
  const toneClass =
    tone === 'warn'
      ? 'text-[var(--ff-on-warning-soft)]'
      : tone === 'bad'
        ? 'text-[var(--ff-loss)]'
        : 'text-[var(--ff-text-1)]';
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <Wrapper
        type={onClick ? 'button' : undefined}
        onClick={onClick}
        className="w-full text-left p-4 block"
      >
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-2)]">{label}</div>
        <div className={`text-[28px] font-bold leading-tight tracking-tight tabular-nums mt-1 ${toneClass}`}>{value}</div>
        {hint && <div className="text-[11px] text-[var(--ff-text-3)] mt-1">{hint}</div>}
      </Wrapper>
    </Card>
  );
}

function Breakdown({ title, rows, labels }) {
  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4">
        <div className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">{title}</div>
        {rows.length === 0 ? (
          <div className="text-sm text-[var(--ff-text-2)]">No paid purchases in this period.</div>
        ) : (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-[var(--ff-border)]">
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className="py-2 text-[var(--ff-text-1)]">{labels[r.key] || r.key}</td>
                  <td className="py-2 text-right text-[var(--ff-text-2)]">{formatNumber(r.count)}</td>
                  <td className="py-2 text-right font-semibold text-[var(--ff-text-1)]">
                    {formatUsd(r.amountUsd)}
                    <span className="block text-[11px] font-normal text-[var(--ff-text-3)]">{formatInr(r.amountInr)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

export default function OverviewTab({ onGoTo }) {
  // Cached so coming back to this tab shows the last numbers at once while
  // they refresh.
  const [days, setDays] = useCachedState('payments-overview:days', 30);
  const [data, setData] = useCachedState('payments-overview:data', null);
  const [loading, setLoading] = useState(true);
  const showSkeleton = loading && !data;
  const isRefreshing = loading && !showSkeleton;
  const { begin: beginRequest, isLatest } = useLatestRequest();

  const load = useCallback(async () => {
    const id = beginRequest();
    setLoading(true);
    try {
      const res = await paymentsApi.overview(days);
      if (!isLatest(id)) return;
      setData(res);
    } catch (err) {
      if (!isLatest(id)) return;
      toast.error(errorText(err, 'Failed to load overview'));
    } finally {
      if (isLatest(id)) setLoading(false);
    }
  }, [days, beginRequest, isLatest, setData]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-[var(--ff-text-2)]">
          Paid purchases created in the last {days} days. Admin grants and free courses are not revenue.
        </div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={selectClass}>
          {RANGES.map((d) => (
            <option key={d} value={d}>
              Last {d} days
            </option>
          ))}
        </select>
      </div>

      {showSkeleton || !data ? (
        <div className="py-12 text-center text-[var(--ff-text-2)] text-sm">
          <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
          Loading…
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Gross sales" value={formatUsd(data.grossUsd)} hint="Before store and card fees" />
            <Stat
              label="Est. net after store fees"
              value={formatUsd(data.estimatedNetUsd)}
              hint={`Apple ${Math.round(data.appleCommissionRate * 100)}%, Google ${Math.round((data.googleCommissionRate ?? 0.15) * 100)}% (${formatUsd(data.estimatedStoreFeesUsd)}); Stripe fees not included`}
            />
            <Stat
              label="Refunds & chargebacks"
              value={formatNumber(data.refunds.count)}
              hint={formatUsd(data.refunds.amountUsd)}
              tone={data.refunds.count ? 'bad' : undefined}
            />
            <Stat
              label="Open refund issues"
              value={formatNumber(data.openIssues.count)}
              hint={`${formatNumber(data.openIssues.coins)} coins already spent`}
              tone={data.openIssues.count ? 'warn' : undefined}
              onClick={() => onGoTo('issues')}
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-3">
            <Breakdown title="By channel" rows={data.byChannel} labels={CHANNEL_LABELS} />
            <Breakdown title="By product" rows={data.byKind} labels={KIND_LABELS} />
          </div>

          <div className="grid lg:grid-cols-2 gap-3">
            <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
              <CardContent className="p-4">
                <div className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">Refund reasons</div>
                {Object.keys(data.refunds.byReason).length === 0 ? (
                  <div className="text-sm text-[var(--ff-text-2)]">No refunds in this period.</div>
                ) : (
                  <ul className="text-sm space-y-1.5">
                    {Object.entries(data.refunds.byReason).map(([reason, count]) => (
                      <li key={reason} className="flex justify-between">
                        <span className="text-[var(--ff-text-1)]">{refundReasonLabel(reason)}</span>
                        <span className="text-[var(--ff-text-2)]">{formatNumber(count)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
              <CardContent className="p-4 text-sm space-y-1.5">
                <div className="font-semibold text-[var(--ff-text-1)] mb-2">Not counted as sales</div>
                <div className="flex justify-between">
                  <span className="text-[var(--ff-text-1)]">Admin grants</span>
                  <span className="text-[var(--ff-text-2)]">{formatNumber(data.adminGrants)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ff-text-1)]">Courses bought with coins</span>
                  <span className="text-[var(--ff-text-2)]">{formatNumber(data.coursesBoughtWithCoins)}</span>
                </div>
                <p className="text-[11px] text-[var(--ff-text-3)] pt-1">
                  Coin spending isn't new money; it was counted when the coins were bought.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
