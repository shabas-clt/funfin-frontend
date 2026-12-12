import { useEffect, useState, useCallback, useRef } from 'react';
import { Loader2, Save, Plus, Trash } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import { formatNumber } from '@/lib/format';
import { useCachedState, hasCached } from '@/lib/pageCache';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';

// The tier editor stays fully controlled — easier than shoe-horning nested
// arrays into react-hook-form, and we lean on the backend to reject invalid
// combos (mystery_box needs minCoins/maxCoins, multiplier needs multiplier >= 1,
// coins need coins > 0). We just enforce non-negative numbers client-side.

const REWARD_TYPES = [
  { value: 'coins', label: 'Fixed coins' },
  { value: 'mystery_box', label: 'Mystery box (range)' },
  { value: 'multiplier', label: 'Multiplier' },
  { value: 'try_again', label: 'Try again (extra spin)' },
];

// A "try again" tier pays nothing — the backend ignores `coins` for it and
// hands back `extraSpins` instead — so the coins box is disabled rather than
// left showing a figure that never gets awarded.
const PAYS_NO_COINS = new Set(['mystery_box', 'try_again']);

function TierRow({ tier, onChange, onRemove, share }) {
  const set = (patch) => onChange({ ...tier, ...patch });

  return (
    <tr className="hover:bg-[var(--ff-hover)]">
      <td className="px-3 py-2.5">
        <select
          value={tier.rewardType}
          onChange={(e) => set({ rewardType: e.target.value })}
          className="w-full px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        >
          {REWARD_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </td>
      <td className="px-3 py-2.5">
        <input
          type="number"
          min={0}
          value={tier.coins}
          onChange={(e) => set({ coins: Number(e.target.value) || 0 })}
          disabled={PAYS_NO_COINS.has(tier.rewardType)}
          className="w-24 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
        />
      </td>
      <td className="px-3 py-2.5">
        <input
          type="number"
          min={0}
          value={tier.minCoins ?? ''}
          onChange={(e) => set({ minCoins: e.target.value === '' ? null : Number(e.target.value) })}
          disabled={tier.rewardType !== 'mystery_box'}
          placeholder="—"
          className="w-20 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
        />
      </td>
      <td className="px-3 py-2.5">
        <input
          type="number"
          min={0}
          value={tier.maxCoins ?? ''}
          onChange={(e) => set({ maxCoins: e.target.value === '' ? null : Number(e.target.value) })}
          disabled={tier.rewardType !== 'mystery_box'}
          placeholder="—"
          className="w-20 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
        />
      </td>
      <td className="px-3 py-2.5">
        <input
          type="number"
          step="0.1"
          min={1}
          value={tier.multiplier ?? ''}
          onChange={(e) => set({ multiplier: e.target.value === '' ? null : Number(e.target.value) })}
          disabled={tier.rewardType !== 'multiplier'}
          placeholder="—"
          className="w-20 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
        />
      </td>
      <td className="px-3 py-2.5">
        <input
          type="number"
          min={1}
          value={tier.extraSpins ?? ''}
          onChange={(e) =>
            set({ extraSpins: e.target.value === '' ? null : Number(e.target.value) })
          }
          disabled={tier.rewardType !== 'try_again'}
          placeholder="—"
          className="w-20 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
        />
      </td>
      <td className="px-3 py-2.5">
        <input
          type="number"
          min={1}
          value={tier.weight}
          onChange={(e) => set({ weight: Number(e.target.value) || 1 })}
          className="w-20 px-2 py-1.5 rounded border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
        />
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        <span
          className={
            tier.isActive
              ? 'text-sm font-medium text-[var(--ff-text-1)]'
              : 'text-sm text-[var(--ff-text-3)]'
          }
        >
          {tier.isActive ? share : '—'}
        </span>
      </td>
      <td className="px-3 py-2.5">
        <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-2)]">
          <input
            type="checkbox"
            checked={tier.isActive}
            onChange={(e) => set({ isActive: e.target.checked })}
          />
          Active
        </label>
      </td>
      <td className="px-3 py-2.5">
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-[var(--ff-loss)] hover:bg-[var(--ff-loss-soft)]"
        >
          <Trash className="w-3 h-3" /> Remove
        </button>
      </td>
    </tr>
  );
}

export default function SpinConfigTab() {
  // The last config the server returned is cached, so reopening this tab
  // fills the editor at once while it refreshes. The editor fields stay
  // local: a refresh only fills them while the admin has not edited anything.
  const [config, setConfig] = useCachedState('gamification-spin:config', null);
  const [dailyLimit, setDailyLimit] = useState(config?.dailyLimit ?? 1);
  const [maxExtraSpinsPerDay, setMaxExtraSpinsPerDay] = useState(config?.maxExtraSpinsPerDay ?? 1);
  const [tiers, setTiers] = useState(config?.rewardTiers || []);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const dirty = useRef(false);
  const markDirty = () => {
    dirty.current = true;
  };
  // Set when the last load failed; cleared once a load succeeds.
  const [loadError, setLoadError] = useState(false);
  const showSkeleton = loading && !loadError && !hasCached('gamification-spin:config');
  const isRefreshing = loading && !showSkeleton;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/gamification/spin-config');
      setConfig(res);
      setLoadError(false);
      if (dirty.current) return;
      setDailyLimit(res.dailyLimit ?? 1);
      setMaxExtraSpinsPerDay(res.maxExtraSpinsPerDay ?? 1);
      setTiers(res.rewardTiers || []);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [setConfig]);

  useEffect(() => {
    load();
  }, [load]);

  const totalWeight = tiers.reduce(
    (sum, t) => sum + (t.isActive ? Number(t.weight) || 0 : 0),
    0,
  );

  // Shown per row so the odds are read off the screen rather than worked out by
  // hand — the weights only mean anything relative to the active total.
  const shareOf = (tier) => {
    if (!tier.isActive || totalWeight <= 0) return '—';
    const pct = ((Number(tier.weight) || 0) / totalWeight) * 100;
    return `${pct.toFixed(1)}%`;
  };

  const updateTier = (idx, next) => {
    markDirty();
    setTiers((prev) => prev.map((t, i) => (i === idx ? next : t)));
  };
  const removeTier = (idx) => {
    markDirty();
    setTiers((prev) => prev.filter((_, i) => i !== idx));
  };
  const addTier = () => {
    markDirty();
    setTiers((prev) => [
      ...prev,
      {
        coins: 10,
        weight: 10,
        isActive: true,
        rewardType: 'coins',
        minCoins: null,
        maxCoins: null,
        multiplier: null,
        extraSpins: null,
      },
    ]);
  };

  const onSave = async () => {
    if (!tiers.some((t) => t.isActive)) {
      toast.error('At least one active reward tier is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        dailyLimit: Number(dailyLimit) || 1,
        maxExtraSpinsPerDay: Number(maxExtraSpinsPerDay) || 0,
        rewardTiers: tiers.map((t) => ({
          // A try-again pays no coins; send 0 so a figure left over from a
          // previous reward type can't look like a payout it will never make.
          coins: t.rewardType === 'try_again' ? 0 : Number(t.coins) || 0,
          weight: Number(t.weight) || 1,
          isActive: !!t.isActive,
          rewardType: t.rewardType,
          minCoins: t.rewardType === 'mystery_box' ? Number(t.minCoins) || null : null,
          maxCoins: t.rewardType === 'mystery_box' ? Number(t.maxCoins) || null : null,
          multiplier: t.rewardType === 'multiplier' ? Number(t.multiplier) || null : null,
          extraSpins: t.rewardType === 'try_again' ? Number(t.extraSpins) || 1 : null,
        })),
      };
      const res = await api.patch('/admin/gamification/spin-config', payload);
      setConfig(res);
      dirty.current = false;
      setDailyLimit(res.dailyLimit ?? 1);
      setMaxExtraSpinsPerDay(res.maxExtraSpinsPerDay ?? 1);
      setTiers(res.rewardTiers || []);
      toast.success('Spin config updated');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to save spin config');
    } finally {
      setSaving(false);
    }
  };

  // Nothing was ever loaded: show the error alone. The editor would otherwise
  // offer default values, and saving them would overwrite the live config.
  if (loadError && !config) {
    return <ErrorState card what="the spin config" onRetry={load} retrying={loading} />;
  }

  return (
    <div className="space-y-3">
      {loadError && <StaleNote onRetry={load} what="the last saved config" />}
      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-4 flex flex-col md:flex-row items-start md:items-center gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
              Daily limit per user
            </label>
            <input
              type="number"
              min={1}
              value={dailyLimit}
              onChange={(e) => {
                markDirty();
                setDailyLimit(Number(e.target.value) || 1);
              }}
              className="w-32 px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
              Max extra spins per day
            </label>
            <input
              type="number"
              min={0}
              value={maxExtraSpinsPerDay}
              onChange={(e) => {
                markDirty();
                setMaxExtraSpinsPerDay(Number(e.target.value) || 0);
              }}
              className="w-32 px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <p className="text-[11px] text-[var(--ff-text-3)] mt-1">
              0 disables “try again”.
            </p>
          </div>
          <div className="text-xs text-[var(--ff-text-2)] md:ml-auto">
            Active weight total: <span className="font-semibold text-[var(--ff-text-1)]">{formatNumber(totalWeight)}</span>
          </div>
          <button
            type="button"
            onClick={onSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save config
          </button>
        </CardContent>
      </Card>

      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-0">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--ff-border)]">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ff-text-1)]">Reward tiers</h3>
              <p className="text-xs text-[var(--ff-text-2)] mt-0.5">
                Probability = tier weight ÷ sum of active weights.
              </p>
            </div>
            <button
              type="button"
              onClick={addTier}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-[var(--ff-sunken)] text-[var(--ff-text-1)]"
            >
              <Plus className="w-4 h-4" /> Add tier
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
                <tr>
                  <th className="px-3 py-2.5 font-medium text-xs">Type</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Coins</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Min</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Max</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Multiplier</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Extra spins</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Weight</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Probability</th>
                  <th className="px-3 py-2.5 font-medium text-xs">Status</th>
                  <th className="px-3 py-2.5 font-medium text-xs" />
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton &&
                  [0, 1, 2, 3].map((i) => (
                    <tr key={i} aria-hidden="true">
                      {Array.from({ length: 10 }, (_, j) => (
                        <td key={j} className="px-3 py-3">
                          <div className={`h-3.5 ${j === 0 ? 'w-20' : 'w-10'} animate-pulse rounded bg-[var(--ff-sunken)]`} />
                        </td>
                      ))}
                    </tr>
                  ))}
                {!showSkeleton && tiers.length === 0 && (
                  <TableState colSpan={10}>
                    <StatePanel
                      art="box"
                      title="No reward tiers yet"
                      text="Add at least one active tier, then save the config."
                      action={{ label: 'Add tier', icon: Plus, onClick: addTier }}
                    />
                  </TableState>
                )}
                {!showSkeleton &&
                  tiers.map((tier, idx) => (
                    <TierRow
                      key={idx}
                      tier={tier}
                      share={shareOf(tier)}
                      onChange={(next) => updateTier(idx, next)}
                      onRemove={() => removeTier(idx)}
                    />
                  ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
