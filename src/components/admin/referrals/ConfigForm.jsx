import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Save, AlertCircle } from 'lucide-react';
import { referralConfigSchema } from '../../../lib/validators/referralValidators';
import { formatUsd, formatShortDateTime } from '@/lib/format';

// Single numeric field with label, hint and inline error.
function NumberField({ label, name, register, error, hint, suffix, ...inputProps }) {
  return (
    <div>
      <label className="block text-sm font-medium text-[var(--ff-text-1)] mb-1.5">
        {label} <span className="text-[var(--ff-loss)]">*</span>
      </label>
      <div className="relative">
        <input
          type="number"
          {...register(name)}
          {...inputProps}
          className="w-full px-3 py-2 text-sm border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-[var(--ff-text-1)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--ff-text-3)] pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-[var(--ff-loss)]">{error.message}</p>}
      {hint && <p className="mt-1 text-xs text-[var(--ff-text-2)]">{hint}</p>}
    </div>
  );
}

// A stored figure with its unit, or "—" when the server sent none (never "undefined%").
function show(value, unit = '') {
  return value != null && value !== '' && Number.isFinite(Number(value)) ? `${value}${unit}` : '—';
}

function SummaryItem({ label, value }) {
  return (
    <div>
      <p className="text-[var(--ff-text-2)]">{label}</p>
      <p className="font-medium text-[var(--ff-text-1)] mt-1">{value}</p>
    </div>
  );
}

export default function ConfigForm({ config, onSave }) {
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(referralConfigSchema),
    defaultValues: {
      isEnabled: config.isEnabled,
      rewardAmount: config.rewardAmount,
      tier1Percent: config.tier1Percent,
      tier2Percent: config.tier2Percent,
      tier1Cap: config.tier1Cap,
      tier2Cap: config.tier2Cap,
      networkCap: config.networkCap,
      minPayoutUsd: config.minPayoutUsd,
    },
  });

  const onSubmit = async (data) => {
    setSaving(true);
    try {
      await onSave(data);
    } catch {
      // Error surfaced by parent via toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="ff-card rounded-2xl p-6">
        <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)] mb-4">Current configuration</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <SummaryItem
            label="System status"
            value={
              config.isEnabled ? (
                <span className="text-[var(--ff-profit)]">Enabled</span>
              ) : (
                <span className="text-[var(--ff-loss)]">Disabled</span>
              )
            }
          />
          <SummaryItem label="Tier 1 Commission" value={show(config.tier1Percent, '%')} />
          <SummaryItem label="Tier 2 Commission" value={show(config.tier2Percent, '%')} />
          <SummaryItem label="Min payout" value={formatUsd(config.minPayoutUsd)} />
          <SummaryItem label="Caps (T1 / T2 / Network)" value={`${show(config.tier1Cap)} / ${show(config.tier2Cap)} / ${show(config.networkCap)}`} />
          <SummaryItem label="Referral reward" value={show(config.rewardAmount, ' FUN Coins')} />
          <div className="col-span-2 sm:col-span-3">
            <p className="text-[var(--ff-text-2)]">Last updated</p>
            <p className="font-medium text-[var(--ff-text-1)] mt-1">{formatShortDateTime(config.updatedAt)}</p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="ff-card rounded-2xl p-6"
      >
        <h2 className="text-[16px] font-semibold text-[var(--ff-text-1)] mb-4">Update configuration</h2>

        <div className="space-y-6">
          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                {...register('isEnabled')}
                className="w-4 h-4 text-[var(--ff-link)] rounded focus:ring-2 focus:ring-[var(--ff-focus)] border-[var(--ff-border-control)]"
              />
              <span className="text-sm font-medium text-[var(--ff-text-1)]">Enable referral system</span>
            </label>
            {errors.isEnabled && (
              <p className="mt-1 text-xs text-[var(--ff-loss)]">{errors.isEnabled.message}</p>
            )}
          </div>

          {/* v1 reward (compliance report U7/G8/I5) */}
          <div>
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">Referral reward</h3>
            <NumberField
              label="FunCoins per referral"
              name="rewardAmount"
              register={register}
              error={errors.rewardAmount}
              hint="Paid once to the referrer when an invited friend makes a first purchase. One tier; nothing on sign-up; no cash."
              step="1"
              min="0"
              max="10000"
            />
          </div>

          <div className="bg-[var(--ff-warning-soft)] border border-[var(--ff-border)] rounded-lg p-4">
            <p className="text-sm text-[var(--ff-on-warning-soft)]">
              Cash commissions, tier 2 and payouts are <strong>off in v1</strong> (no identity checks, tax
              handling or clawback yet). The settings below are kept for later but nothing is paid from them.
              Existing cash balances can still be settled under Referral Payouts.
            </p>
          </div>

          {/* Commission (not paid in v1) */}
          <div>
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">Commission (not paid in v1)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumberField
                label="Tier 1 — direct"
                name="tier1Percent"
                register={register}
                error={errors.tier1Percent}
                step="0.1"
                min="0"
                max="100"
                suffix="%"
              />
              <NumberField
                label="Tier 2 — indirect"
                name="tier2Percent"
                register={register}
                error={errors.tier2Percent}
                step="0.1"
                min="0"
                max="100"
                suffix="%"
              />
            </div>
          </div>

          {/* Caps */}
          <div>
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">Referral caps</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <NumberField label="Tier 1 cap" name="tier1Cap" register={register} error={errors.tier1Cap} step="1" min="0" max="1000" />
              <NumberField label="Tier 2 cap" name="tier2Cap" register={register} error={errors.tier2Cap} step="1" min="0" max="10000" />
              <NumberField label="Network cap" name="networkCap" register={register} error={errors.networkCap} step="1" min="0" max="10000" />
            </div>
          </div>

          {/* Payout + legacy bonus */}
          <div>
            <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">Payout (not used in v1)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumberField
                label="Minimum payout"
                name="minPayoutUsd"
                register={register}
                error={errors.minPayoutUsd}
                hint="Min available balance before a user can request a payout"
                step="0.01"
                min="0"
                max="1000000"
                suffix="USD"
              />
            </div>
          </div>

          <div className="bg-[var(--ff-primary-soft)] border border-[var(--ff-border)] rounded-lg p-4">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[var(--ff-link)] mt-0.5 flex-shrink-0" />
              <p className="text-sm text-[var(--ff-link)]">
                <strong>Note:</strong> Percentage changes apply to <strong>future</strong> conversions only. Past
                commissions are snapshotted at the rate in effect when they were earned and never change.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[var(--ff-primary)] text-white rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors font-medium"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save configuration'}
          </button>
        </div>
      </form>
    </div>
  );
}
