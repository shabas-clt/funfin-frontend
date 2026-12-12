import { useEffect, useState, useCallback } from 'react';
import { Loader2, Plus, Save, X, Edit2, Ban, Star, Copy } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import { useCachedState, hasCached } from '@/lib/pageCache';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import { SkeletonRows } from '@/components/admin/payments/PurchaseTable';

// A stored price with its symbol, or "—" when there is none, never "$undefined".
function money(symbol, value) {
  return value != null && value !== '' && Number.isFinite(Number(value)) ? `${symbol}${value}` : '—';
}

const EMPTY = {
  name: '',
  coins: '',
  priceUsd: '',
  priceInr: '',
  isPopular: false,
  isActive: true,
  iosEnabled: false,
  sortOrder: 0,
};

const APPLE_HELP =
  "Create a Consumable in-app purchase in App Store Connect with exactly this Product ID, set the price, and submit it for review. Then turn on 'Available on iOS'.";

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied');
  } catch {
    toast.error('Copy failed');
  }
}

function CopyValue({ label, value }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="text-[11px] text-[var(--ff-text-2)] shrink-0">{label}</span>
      <code className="px-1.5 py-0.5 rounded bg-[var(--ff-sunken)] text-xs text-[var(--ff-text-1)] truncate">{value}</code>
      <button type="button" onClick={() => copyText(value)} title={`Copy ${label}`} className="shrink-0 text-[var(--ff-text-3)] hover:text-[var(--ff-link)]">
        <Copy className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function AppleProductInfo({ pack }) {
  return (
    <div className="space-y-1.5">
      <CopyValue label="Apple product ID" value={pack.appleProductId} />
      <CopyValue label="Pack ID" value={pack.id} />
      <p className="text-[11px] text-[var(--ff-text-2)]">{APPLE_HELP}</p>
    </div>
  );
}

function buildPayload(form) {
  return {
    name: String(form.name).trim(),
    coins: Number(form.coins),
    priceUsd: Number(form.priceUsd),
    priceInr: Number(form.priceInr) || 0,
    isPopular: Boolean(form.isPopular),
    isActive: Boolean(form.isActive),
    iosEnabled: Boolean(form.iosEnabled),
    sortOrder: Number(form.sortOrder) || 0,
  };
}

function validate(form) {
  if (!String(form.name).trim()) return 'Name is required';
  if (!(Number(form.coins) > 0)) return 'Coins must be greater than 0';
  if (!(Number(form.priceUsd) >= 0)) return 'Price (USD) is required';
  return null;
}

const inputCls =
  'w-full px-2 py-1.5 rounded border border-[var(--ff-border)] bg-[var(--ff-surface)] text-sm';

function PackForm({ initial, pack, submitting, onSubmit, onCancel, mode }) {
  const [form, setForm] = useState(initial);
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const submit = () => {
    const err = validate(form);
    if (err) {
      toast.error(err);
      return;
    }
    onSubmit(buildPayload(form));
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-end">
      <div className="md:col-span-2">
        <label className="block text-[11px] text-[var(--ff-text-2)] mb-1">Name</label>
        <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Pro" className={inputCls} />
      </div>
      <div>
        <label className="block text-[11px] text-[var(--ff-text-2)] mb-1">Coins</label>
        <input type="number" value={form.coins} onChange={(e) => set('coins', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className="block text-[11px] text-[var(--ff-text-2)] mb-1">Price USD</label>
        <input type="number" step="0.01" value={form.priceUsd} onChange={(e) => set('priceUsd', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className="block text-[11px] text-[var(--ff-text-2)] mb-1">Price INR</label>
        <input type="number" step="0.01" value={form.priceInr} onChange={(e) => set('priceInr', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className="block text-[11px] text-[var(--ff-text-2)] mb-1">Order</label>
        <input type="number" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} className={inputCls} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ff-text-2)]">
          <input type="checkbox" checked={form.isPopular} onChange={(e) => set('isPopular', e.target.checked)} /> Popular
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ff-text-2)]">
          <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} /> Active
        </label>
        {mode === 'edit' && (
          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ff-text-2)]">
            <input type="checkbox" checked={form.iosEnabled} onChange={(e) => set('iosEnabled', e.target.checked)} /> Available on iOS
          </label>
        )}
      </div>
      <p className="md:col-span-7 text-[11px] text-[var(--ff-text-2)]">
        iOS price is set separately in App Store Connect.
        {mode === 'create' && ' New packs are hidden on iOS until its Apple product is approved.'}
      </p>
      {pack && (
        <div className="md:col-span-7 rounded-lg border border-[var(--ff-border)] p-3">
          <AppleProductInfo pack={pack} />
        </div>
      )}
      <div className="md:col-span-7 flex items-center gap-2">
        <button type="button" onClick={submit} disabled={submitting} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] text-white text-sm font-medium">
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : mode === 'edit' ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {mode === 'edit' ? 'Save' : 'Add pack'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--ff-sunken)] text-[var(--ff-text-2)] text-sm">
            <X className="w-4 h-4" /> Cancel
          </button>
        )}
      </div>
    </div>
  );
}

export default function PacksTab() {
  // Cached so reopening this tab shows the last list at once while it
  // refreshes in the background.
  const [rows, setRows] = useCachedState('funcoin-packs:rows', []);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [created, setCreated] = useState(null);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  // Deactivated packs are never deleted (their ids live on in store product
  // ids and past purchases), so they would pile up here. Hidden by default.
  const [showInactive, setShowInactive] = useCachedState('funcoin-packs:show-inactive', false);
  const showSkeleton = loading && !hasCached('funcoin-packs:rows');
  const inactiveCount = rows.filter((row) => !row.isActive).length;
  const visibleRows = showInactive
    ? rows
    : rows.filter((row) => row.isActive || row.id === editingId);
  const isRefreshing = loading && !showSkeleton;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/funcoin/packs');
      setRows(res.packs || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
      setTries((n) => n + 1);
      toast.error('Couldn’t load the coin packs');
    } finally {
      setLoading(false);
    }
  }, [setRows]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (payload) => {
    setSubmitting(true);
    try {
      const pack = await api.post('/funcoin/packs', payload);
      setCreated(pack);
      toast.success('Coin pack created');
      load();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to create pack');
    } finally {
      setSubmitting(false);
    }
  };

  const update = async (id, payload) => {
    setSubmitting(true);
    try {
      await api.patch(`/funcoin/packs/${id}`, payload);
      toast.success('Coin pack updated');
      setEditingId(null);
      load();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update pack');
    } finally {
      setSubmitting(false);
    }
  };

  const deactivate = async (pack) => {
    const result = await Swal.fire({
      title: 'Deactivate coin pack?',
      text: `"${pack.name}" (${pack.coins} coins) will be hidden from sale. It is kept so past and pending App Store purchases still resolve.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-loss-fill)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Yes, deactivate',
    });
    if (!result.isConfirmed) return;
    try {
      await api.delete(`/funcoin/packs/${pack.id}`);
      toast.success(showInactive ? 'Coin pack deactivated' : 'Coin pack deactivated and hidden');
      load();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to deactivate pack');
    }
  };

  return (
    <div className="space-y-3">
      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-4">
          <h3 className="text-sm font-semibold text-[var(--ff-text-1)] mb-3">New coin pack</h3>
          <PackForm initial={EMPTY} submitting={submitting} onSubmit={create} mode="create" />
          {created && (
            <div className="mt-4 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-primary-soft)] p-3">
              <div className="flex items-start justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-[var(--ff-text-1)]">"{created.name}" created. Set up its App Store product:</p>
                <button type="button" onClick={() => setCreated(null)} className="text-[var(--ff-text-3)] hover:text-[var(--ff-text-2)]" title="Dismiss">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <AppleProductInfo pack={created} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-[var(--ff-surface)] border border-[var(--ff-border)]">
        <CardContent className="p-0 overflow-x-auto">
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 border-b border-[var(--ff-border)]">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h3 className="text-sm font-semibold text-[var(--ff-text-1)]">Coin packs</h3>
              {loadError && rows.length > 0 && <StaleNote onRetry={load} />}
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-2)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
              />
              Show inactive{inactiveCount > 0 ? ` (${inactiveCount})` : ''}
            </label>
          </div>
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--ff-panel-head)] text-left text-xs text-[var(--ff-text-2)] font-medium">
              <tr>
                <th className="px-3 py-2.5 font-medium text-xs">Name</th>
                <th className="px-3 py-2.5 font-medium text-xs">Coins</th>
                <th className="px-3 py-2.5 font-medium text-xs">Price (USD)</th>
                <th className="px-3 py-2.5 font-medium text-xs">Price (INR)</th>
                <th className="px-3 py-2.5 font-medium text-xs">Order</th>
                <th className="px-3 py-2.5 font-medium text-xs">Apple product ID</th>
                <th className="px-3 py-2.5 font-medium text-xs">Flags</th>
                <th className="px-3 py-2.5 font-medium text-right text-xs">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
              {showSkeleton && !loadError && <SkeletonRows cols={8} rows={4} />}
              {(!showSkeleton || loadError) && rows.length === 0 && (
                <TableState colSpan={8}>
                  {loadError ? (
                    <ErrorState compact what="the coin packs" onRetry={load} retrying={loading} tries={tries} />
                  ) : (
                    <StatePanel compact art="box" title="No coin packs yet" text="Add the first pack with the form above; the app sells it once it is active." />
                  )}
                </TableState>
              )}
              {!showSkeleton && rows.length > 0 && visibleRows.length === 0 && (
                <TableState colSpan={8}>
                  <StatePanel
                    compact
                    art="results"
                    title="No active packs"
                    text="Every pack is inactive. Show the inactive ones to edit them."
                    secondary={{ label: 'Show inactive', onClick: () => setShowInactive(true) }}
                  />
                </TableState>
              )}
              {!showSkeleton && visibleRows.map((row) => (
                editingId === row.id ? (
                  <tr key={row.id} className="bg-[var(--ff-primary-soft)]">
                    <td colSpan={8} className="px-3 py-3">
                      <PackForm
                        initial={{ name: row.name, coins: row.coins, priceUsd: row.priceUsd, priceInr: row.priceInr, isPopular: row.isPopular, isActive: row.isActive, iosEnabled: row.iosEnabled, sortOrder: row.sortOrder }}
                        pack={row}
                        submitting={submitting}
                        mode="edit"
                        onSubmit={(payload) => update(row.id, payload)}
                        onCancel={() => setEditingId(null)}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr key={row.id} className="hover:bg-[var(--ff-hover)]">
                    <td className="px-3 py-2.5 text-[var(--ff-text-1)] font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {row.isPopular && <Star className="w-3.5 h-3.5 text-[var(--ff-star)] fill-[var(--ff-star)]" />}
                        {row.name}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--ff-text-2)]">{row.coins ?? '—'}</td>
                    <td className="px-3 py-2.5 text-[var(--ff-text-2)]">{money('$', row.priceUsd)}</td>
                    <td className="px-3 py-2.5 text-[var(--ff-text-2)]">{money('₹', row.priceInr)}</td>
                    <td className="px-3 py-2.5 text-[var(--ff-text-2)]">{row.sortOrder}</td>
                    <td className="px-3 py-2.5 max-w-xs">
                      <div className="space-y-1">
                        <CopyValue label="Product" value={row.appleProductId} />
                        <CopyValue label="Pack" value={row.id} />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 space-x-1 whitespace-nowrap">
                      {row.iosEnabled ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--ff-primary-soft)] text-[var(--ff-link)]">iOS</span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]">iOS off</span>
                      )}
                      {row.isActive ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]">Active</span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--ff-sunken)] text-[var(--ff-text-2)]">Inactive</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" onClick={() => setEditingId(row.id)} className="inline-flex items-center gap-1 text-xs text-[var(--ff-link)] hover:underline">
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                        {row.isActive && (
                          <button type="button" onClick={() => deactivate(row)} className="inline-flex items-center gap-1 text-xs text-[var(--ff-loss)] hover:underline">
                            <Ban className="w-3 h-3" /> Deactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
