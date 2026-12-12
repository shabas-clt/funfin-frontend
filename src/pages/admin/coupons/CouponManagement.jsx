import { useEffect, useState, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import {
  Loader2,
  Plus,
  Save,
  X,
  Edit2,
  Search,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import FieldError from '@/components/shared/FieldError';
import { couponCreateSchema, couponUpdateSchema } from '@/lib/validation/schemas';
import { formatInr, formatUsd, formatShortDate } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import { Pager, SkeletonRows } from '@/components/admin/payments/PurchaseTable';

const PAGE_SIZE = 20;

// Helper: convert a coupon row's `applicableCourseIds` (array of MongoDB
// string ids) to/from a user-facing comma-separated input so we don't have
// to build a full multi-select. If the list is empty, the coupon applies
// to every course.
function idsToText(ids) {
  return Array.isArray(ids) ? ids.join(', ') : '';
}

function textToIds(text) {
  return String(text || '')
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeDate(s) {
  // The form uses native `<input type="date">` which gives YYYY-MM-DD.
  // Backend accepts optional `date`.
  return s && s.length === 10 ? s : undefined;
}

function DiscountSummary({ row }) {
  const { discountType, discountValue, maxDiscountInr, maxDiscountUsd } = row;
  if (discountType === 'percent') {
    const cap =
      maxDiscountUsd != null
        ? formatUsd(maxDiscountUsd)
        : maxDiscountInr != null
        ? formatInr(maxDiscountInr)
        : null;
    return (
      <span>
        {discountValue ?? '—'}%{' '}
        {cap && (
          <span className="text-xs text-[var(--ff-text-2)]">
            (up to {cap})
          </span>
        )}
      </span>
    );
  }
  return <span>{formatInr(discountValue)}</span>;
}

function CreateForm({ onCreated }) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(couponCreateSchema),
    mode: 'onChange',
    defaultValues: {
      code: '',
      title: '',
      description: '',
      discountType: 'percent',
      discountValue: '',
      maxDiscountInr: '',
      maxDiscountUsd: '',
      minOrderAmountInr: 0,
      minOrderAmountUsd: '',
      perUserLimit: 1,
      usageLimit: '',
      applicableCourseIdsText: '',
      validFrom: '',
      validUntil: '',
      isActive: true,
    },
  });

  const discountType = watch('discountType');

  const onSubmit = async (values) => {
    try {
      const payload = {
        code: values.code.trim(),
        discountType: values.discountType,
        discountValue: Number(values.discountValue),
        minOrderAmountInr: Number(values.minOrderAmountInr) || 0,
        perUserLimit: Number(values.perUserLimit) || 1,
        isActive: values.isActive,
        applicableCourseIds: textToIds(values.applicableCourseIdsText),
      };
      if (values.title?.trim()) payload.title = values.title.trim();
      if (values.description?.trim()) payload.description = values.description.trim();
      if (values.maxDiscountInr !== '' && values.maxDiscountInr != null) {
        payload.maxDiscountInr = Number(values.maxDiscountInr);
      }
      if (values.maxDiscountUsd !== '' && values.maxDiscountUsd != null) {
        payload.maxDiscountUsd = Number(values.maxDiscountUsd);
      }
      if (values.minOrderAmountUsd !== '' && values.minOrderAmountUsd != null) {
        payload.minOrderAmountUsd = Number(values.minOrderAmountUsd);
      }
      if (values.usageLimit !== '' && values.usageLimit != null) {
        payload.usageLimit = Number(values.usageLimit);
      }
      const vf = normalizeDate(values.validFrom);
      const vu = normalizeDate(values.validUntil);
      if (vf) payload.validFrom = vf;
      if (vu) payload.validUntil = vu;

      const res = await api.post('/course-coupons', payload);
      toast.success('Coupon created');
      reset();
      onCreated(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to create coupon');
    }
  };

  return (
    <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
      <CardContent className="p-4">
        <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">
          New coupon
        </h3>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="grid grid-cols-1 md:grid-cols-6 gap-3"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Coupon code *</label>
            <input
              id="coupon-new-code"
              {...register('code')}
              placeholder="CODE (e.g. WELCOME10)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono uppercase"
            />
            <FieldError error={errors.code} />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Public title</label>
            <input
              {...register('title')}
              placeholder="Title (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.title} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Discount type *</label>
            <select
              {...register('discountType')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              <option value="percent">Percent</option>
              <option value="flat">Flat INR</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Discount value *</label>
            <input
              type="number"
              step="0.01"
              {...register('discountValue', { valueAsNumber: true })}
              placeholder={discountType === 'percent' ? 'e.g. 10' : 'INR'}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.discountValue} />
          </div>
          <div>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-2)] h-full pt-2">
              <input type="checkbox" {...register('isActive')} />
              Active
            </label>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
              Valid from
            </label>
            <input
              type="date"
              {...register('validFrom')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
              Valid until
            </label>
            <input
              type="date"
              {...register('validUntil')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Create coupon
            </button>
          </div>
          <div className="md:col-span-6">
            <details className="rounded-lg border border-[var(--ff-border)]">
              <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium text-[var(--ff-text-1)]">
                Advanced settings (limits, scope, schedule)
              </summary>
              <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-[var(--ff-border)]">
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Max discount USD (percent only)</label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('maxDiscountUsd')}
                    placeholder="Optional USD cap"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
                    disabled={discountType !== 'percent'}
                  />
                  <FieldError error={errors.maxDiscountUsd} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Max discount INR (derived if blank)</label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('maxDiscountInr')}
                    placeholder="Optional INR cap"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
                    disabled={discountType !== 'percent'}
                  />
                  <FieldError error={errors.maxDiscountInr} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Min order amount USD</label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('minOrderAmountUsd')}
                    placeholder="Optional USD floor"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Min order amount INR (derived if blank)</label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('minOrderAmountInr', { valueAsNumber: true })}
                    placeholder="Optional INR floor"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Per-user redemption limit</label>
                  <input
                    type="number"
                    {...register('perUserLimit', { valueAsNumber: true })}
                    placeholder="Default 1"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Total coupon usage limit</label>
                  <input
                    type="number"
                    {...register('usageLimit')}
                    placeholder="Blank means unlimited"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
                    Applicable course IDs (blank = all courses)
                  </label>
                  <input
                    {...register('applicableCourseIdsText')}
                    placeholder="Comma-separated course IDs"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Internal description</label>
                  <input
                    {...register('description')}
                    placeholder="Optional notes for admins"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
                  />
                </div>
              </div>
            </details>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function EditDialog({ coupon, onSaved, onCancel }) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(couponUpdateSchema),
    mode: 'onChange',
    defaultValues: {
      title: coupon.title || '',
      description: coupon.description || '',
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      maxDiscountInr: coupon.maxDiscountInr ?? '',
      maxDiscountUsd: coupon.maxDiscountUsd ?? '',
      minOrderAmountInr: coupon.minOrderAmountInr ?? 0,
      minOrderAmountUsd: coupon.minOrderAmountUsd ?? '',
      perUserLimit: coupon.perUserLimit ?? 1,
      usageLimit: coupon.usageLimit ?? '',
      applicableCourseIdsText: idsToText(coupon.applicableCourseIds),
      validFrom: (coupon.validFrom || '').slice(0, 10),
      validUntil: (coupon.validUntil || '').slice(0, 10),
      isActive: coupon.isActive,
    },
  });

  const discountType = watch('discountType');

  const onSubmit = async (values) => {
    try {
      // PATCH: only send fields that actually changed.
      const diff = {};
      if ((values.title || '') !== (coupon.title || '')) diff.title = values.title || '';
      if ((values.description || '') !== (coupon.description || '')) diff.description = values.description || '';
      if (values.discountType !== coupon.discountType) diff.discountType = values.discountType;
      if (Number(values.discountValue) !== coupon.discountValue) diff.discountValue = Number(values.discountValue);
      const prevMax = coupon.maxDiscountInr ?? null;
      const nextMax = values.maxDiscountInr === '' || values.maxDiscountInr == null ? null : Number(values.maxDiscountInr);
      if (prevMax !== nextMax) diff.maxDiscountInr = nextMax;
      const prevMaxUsd = coupon.maxDiscountUsd ?? null;
      const nextMaxUsd = values.maxDiscountUsd === '' || values.maxDiscountUsd == null ? null : Number(values.maxDiscountUsd);
      if (prevMaxUsd !== nextMaxUsd) diff.maxDiscountUsd = nextMaxUsd;
      if (Number(values.minOrderAmountInr) !== (coupon.minOrderAmountInr ?? 0)) {
        diff.minOrderAmountInr = Number(values.minOrderAmountInr);
      }
      const prevMinUsd = coupon.minOrderAmountUsd ?? null;
      const nextMinUsd = values.minOrderAmountUsd === '' || values.minOrderAmountUsd == null ? null : Number(values.minOrderAmountUsd);
      if (prevMinUsd !== nextMinUsd) diff.minOrderAmountUsd = nextMinUsd;
      if (Number(values.perUserLimit) !== (coupon.perUserLimit ?? 1)) {
        diff.perUserLimit = Number(values.perUserLimit);
      }
      const prevUsage = coupon.usageLimit ?? null;
      const nextUsage = values.usageLimit === '' || values.usageLimit == null ? null : Number(values.usageLimit);
      if (prevUsage !== nextUsage) diff.usageLimit = nextUsage;
      const prevIds = idsToText(coupon.applicableCourseIds);
      const nextIds = textToIds(values.applicableCourseIdsText);
      if (prevIds !== nextIds.join(', ')) diff.applicableCourseIds = nextIds;
      const prevVf = (coupon.validFrom || '').slice(0, 10);
      const prevVu = (coupon.validUntil || '').slice(0, 10);
      if (values.validFrom !== prevVf) diff.validFrom = normalizeDate(values.validFrom);
      if (values.validUntil !== prevVu) diff.validUntil = normalizeDate(values.validUntil);
      if (values.isActive !== coupon.isActive) diff.isActive = values.isActive;

      if (Object.keys(diff).length === 0) {
        toast.info('No changes to save');
        return;
      }

      const res = await api.patch(`/course-coupons/${coupon.code}`, diff);
      toast.success('Coupon updated');
      onSaved(res);
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update coupon');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--ff-surface)] rounded-2xl border border-[var(--ff-border)] w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-[var(--ff-surface)] border-b border-[var(--ff-border)] px-5 py-3 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-[var(--ff-text-1)]">
              Edit coupon
            </div>
            <div className="text-xs text-[var(--ff-text-2)] font-mono">{coupon.code}</div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] disabled:opacity-60"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Title</label>
            <input
              {...register('title')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Description</label>
            <textarea
              {...register('description')}
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Discount type</label>
            <select
              {...register('discountType')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            >
              <option value="percent">Percent</option>
              <option value="flat">Flat INR</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Discount value</label>
            <input
              type="number"
              step="0.01"
              {...register('discountValue', { valueAsNumber: true })}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
            <FieldError error={errors.discountValue} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Max discount (USD)</label>
            <input
              type="number"
              step="0.01"
              {...register('maxDiscountUsd')}
              disabled={discountType !== 'percent'}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Max discount (INR)</label>
            <input
              type="number"
              step="0.01"
              {...register('maxDiscountInr')}
              disabled={discountType !== 'percent'}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Min order (USD)</label>
            <input
              type="number"
              step="0.01"
              {...register('minOrderAmountUsd')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Min order (INR)</label>
            <input
              type="number"
              step="0.01"
              {...register('minOrderAmountInr', { valueAsNumber: true })}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Per-user limit</label>
            <input
              type="number"
              {...register('perUserLimit', { valueAsNumber: true })}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Total limit (blank = ∞)</label>
            <input
              type="number"
              {...register('usageLimit')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Valid from</label>
            <input
              type="date"
              {...register('validFrom')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">Valid until</label>
            <input
              type="date"
              {...register('validUntil')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1">
              Applicable course IDs (blank = all)
            </label>
            <input
              {...register('applicableCourseIdsText')}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm font-mono"
            />
          </div>
          <div className="md:col-span-2">
            <label className="inline-flex items-center gap-2 text-sm text-[var(--ff-text-1)]">
              <input type="checkbox" {...register('isActive')} />
              Active
            </label>
          </div>

          <div className="md:col-span-2 flex justify-end gap-2 pt-2 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-2)] bg-[var(--ff-sunken)] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CouponManagement() {
  // List, page and search are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [rows, setRows] = useCachedState('coupons:rows', []);
  const [total, setTotal] = useCachedState('coupons:total', 0);
  const [skip, setSkip] = useCachedState('coupons:skip', 0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useCachedState('coupons:search', '');
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  // The coupon whose active switch is being saved, so it can't be sent twice.
  const [toggling, setToggling] = useState(null);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = loading && !hasCached('coupons:rows');
  const isRefreshing = loading && !showSkeleton;
  const { begin: beginRequest, isLatest: isLatestRequest } = useLatestRequest();

  const load = useCallback(async (nextSkip = 0) => {
    const id = beginRequest();
    try {
      setLoading(true);
      const res = await api.get('/course-coupons', {
        params: { skip: nextSkip, limit: PAGE_SIZE },
      });
      if (!isLatestRequest(id)) return;
      const list = res.coupons || [];
      const count = res.total || 0;
      // A page past the end: go to the last real page.
      if (!list.length && nextSkip > 0 && count > 0) {
        load(Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE);
        return;
      }
      setRows(list);
      setTotal(count);
      setSkip(nextSkip);
      setLoadError(false);
    } catch {
      if (!isLatestRequest(id)) return;
      setLoadError(true);
      setTries((n) => n + 1);
      toast.error('Couldn’t load the coupons');
    } finally {
      if (isLatestRequest(id)) setLoading(false);
    }
  }, [beginRequest, isLatestRequest, setRows, setTotal, setSkip]);

  useEffect(() => {
    // On open, refresh the page the admin was on.
    load(skip);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.trim().toLowerCase();
    return rows.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        (c.title || '').toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  const handleCreated = (newRow) => {
    setRows((prev) => [newRow, ...prev]);
    setTotal((t) => t + 1);
  };
  const handleSaved = (updated) => {
    setRows((prev) => prev.map((r) => (r.code === updated.code ? updated : r)));
    setEditing(null);
  };

  const toggleActive = async (row) => {
    setToggling(row.code);
    try {
      const res = await api.patch(`/course-coupons/${row.code}`, {
        isActive: !row.isActive,
      });
      setRows((prev) => prev.map((r) => (r.code === res.code ? res : r)));
      toast.success(res.isActive ? 'Coupon activated' : 'Coupon deactivated');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to toggle status');
    } finally {
      setToggling(null);
    }
  };

  const retry = () => load(skip);
  const q = search.trim();
  const newCoupon = () => {
    const input = document.getElementById('coupon-new-code');
    input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    input?.focus({ preventScroll: true });
  };

  return (
    <div className="space-y-3">
      <div>
        <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
          Course coupons
        </h1>
        <p className="text-sm text-[var(--ff-text-2)] mt-1">
          Discount codes students can apply at checkout. Percent coupons use
          an optional max discount cap, flat coupons take a fixed INR value.
        </p>
      </div>

      <CreateForm onCreated={handleCreated} />

      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ff-text-1)]">
                Existing coupons <span className="text-xs text-[var(--ff-text-2)]">({total})</span>
              </h3>
              {loadError && rows.length > 0 && <StaleNote onRetry={retry} />}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code or title"
                className="pl-9 pr-3 py-2 rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto -mx-4">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
                <tr>
                  <th className="px-4 py-2.5 font-medium text-xs">Code</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Title</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Discount</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Used</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Valid</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Status</th>
                  <th className="px-4 py-2.5 font-medium text-xs">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton && !loadError && <SkeletonRows cols={7} />}
                {(!showSkeleton || loadError) && filtered.length === 0 && (
                  <TableState colSpan={7}>
                    {loadError && rows.length === 0 ? (
                      <ErrorState compact what="the coupons" onRetry={retry} retrying={loading} tries={tries} />
                    ) : rows.length > 0 ? (
                      <StatePanel
                        compact
                        art="results"
                        title="No coupon matches"
                        text={`Nothing matches “${q}”${total > rows.length ? ' on this page' : ''}. Try another word or clear the search.`}
                        secondary={{ label: 'Clear search', onClick: () => setSearch('') }}
                      />
                    ) : (
                      <StatePanel
                        compact
                        art="box"
                        title="No coupons yet"
                        text="Create a discount code with the form above and students can use it at checkout."
                        action={{ label: 'New coupon', onClick: newCoupon }}
                      />
                    )}
                  </TableState>
                )}
                {!showSkeleton &&
                  filtered.map((row) => (
                    <tr key={row.code} className="hover:bg-[var(--ff-hover)]">
                      <td className="px-4 py-2.5 font-mono text-xs">{row.code}</td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-1)]">
                        {row.title || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-1)]">
                        <DiscountSummary row={row} />
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                        {row.usedCount ?? 0}
                        {row.usageLimit != null && <> / {row.usageLimit}</>}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] whitespace-nowrap">
                        <div>{formatShortDate(row.validFrom)}</div>
                        <div>→ {formatShortDate(row.validUntil)}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        {row.isActive ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--ff-sunken)] text-[var(--ff-text-2)]">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditing(row)}
                            className="inline-flex items-center gap-1 text-xs text-[var(--ff-link)] hover:underline"
                          >
                            <Edit2 className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const confirm = await Swal.fire({
                                title: row.isActive ? 'Deactivate coupon?' : 'Activate coupon?',
                                text: row.isActive
                                  ? 'Students will no longer be able to use this code.'
                                  : 'Students will be able to use this code again.',
                                icon: 'question',
                                showCancelButton: true,
                                confirmButtonColor: 'var(--ff-primary)',
                                cancelButtonColor: 'var(--ff-text-2)',
                                confirmButtonText: 'Yes, continue',
                              });
                              if (confirm.isConfirmed) toggleActive(row);
                            }}
                            disabled={toggling === row.code}
                            className="text-xs text-[var(--ff-text-2)] hover:underline disabled:opacity-60"
                          >
                            {row.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <Pager skip={skip} total={total} pageSize={PAGE_SIZE} loading={loading} onPage={load} />
        </CardContent>
      </Card>

      {editing && (
        <EditDialog coupon={editing} onSaved={handleSaved} onCancel={() => setEditing(null)} />
      )}
    </div>
  );
}
