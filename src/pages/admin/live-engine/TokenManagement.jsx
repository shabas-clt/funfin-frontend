import { useState, useEffect } from 'react';
import { Plus, Trash, Edit, Eye, EyeOff, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import FieldError from '@/components/shared/FieldError';
import { useCachedState, hasCached } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';
import { ErrorState, StaleNote, StatePanel, TableState } from '@/components/console/StatePanel';

export default function TokenManagement() {
  // List and search are cached, so coming back to this page shows the last
  // list at once and refreshes it in the background.
  const [tokens, setTokens] = useCachedState('live-engine-tokens:rows', []);
  const [loading, setLoading] = useState(true);
  const showSkeleton = loading && !hasCached('live-engine-tokens:rows');
  const isRefreshing = loading && !showSkeleton;
  const [showModal, setShowModal] = useState(false);
  const [editingToken, setEditingToken] = useState(null);
  const [visibleTokens, setVisibleTokens] = useState(new Set());
  const [searchQuery, setSearchQuery] = useCachedState('live-engine-tokens:search', '');

  const [formData, setFormData] = useState({
    token: '',
    name: '',
    description: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetchTokens();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchTokens = async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const response = await api.get('/live-engine/tokens');
      setTokens(Array.isArray(response) ? response : []);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const toggleTokenVisibility = (tokenId) => {
    const newVisible = new Set(visibleTokens);
    if (newVisible.has(tokenId)) {
      newVisible.delete(tokenId);
    } else {
      newVisible.add(tokenId);
    }
    setVisibleTokens(newVisible);
  };

  const maskToken = (token = '') => {
    if (!token) return '—';
    if (token.length <= 12) return '*'.repeat(token.length);
    return `${token.slice(0, 8)}...${token.slice(-4)}`;
  };

  const openAddModal = () => {
    setEditingToken(null);
    setFormData({ token: '', name: '', description: '' });
    setFormErrors({});
    setShowModal(true);
  };

  const openEditModal = (token) => {
    setEditingToken(token);
    setFormData({
      token: token.token,
      name: token.name,
      description: token.description || '',
    });
    setFormErrors({});
    setShowModal(true);
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.token.trim()) errors.token = 'Token is required';
    if (!formData.name.trim()) errors.name = 'Name is required';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      if (editingToken) {
        await api.patch(`/live-engine/tokens/${editingToken.id}`, formData);
        toast.success('Token updated successfully');
      } else {
        await api.post('/live-engine/tokens', formData);
        toast.success('Token added successfully');
      }
      setShowModal(false);
      fetchTokens();
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (tokenId, tokenName) => {
    const result = await Swal.fire({
      title: 'Delete token?',
      text: `Are you sure you want to delete "${tokenName}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-loss-fill)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
    });

    if (!result.isConfirmed) return;

    setDeletingId(tokenId);
    try {
      await api.delete(`/live-engine/tokens/${tokenId}`);
      toast.success('Token deleted successfully');
      fetchTokens();
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Failed to delete token');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredTokens = tokens.filter((token) =>
    (token.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    token.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // States, in order: couldn't load with nothing cached, no tokens at all, nothing matches.
  const loadFailed = loadError && !hasCached('live-engine-tokens:rows');
  const stale = loadError && !loadFailed;
  const q = searchQuery.trim();
  const listState = loadFailed ? (
    <ErrorState art="offline" what="the tokens" text="The live engine isn’t answering. Nothing was changed. Try again in a moment." onRetry={fetchTokens} retrying={loading} />
  ) : tokens.length === 0 ? (
    <StatePanel art="box" title="No tokens yet" text="Add a Tiingo token so the live engine can collect prices." action={{ label: 'Add token', icon: Plus, onClick: openAddModal }} />
  ) : filteredTokens.length === 0 ? (
    <StatePanel art="results" title="No token matches" text={`Nothing is called “${q}”. Try another word.`} secondary={{ label: 'Clear search', onClick: () => setSearchQuery('') }} />
  ) : null;
  const usage = (v, limit) => `${v ?? '—'}/${limit}`;

  const inputClass = ' mt-1';

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
            Token management
          </h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">
            Manage your tiingo API tokens for data collection
          </p>
        </div>
        <Button
          onClick={openAddModal}
          className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white shadow-sm flex items-center gap-2 px-4 h-10 w-full sm:w-auto justify-center"
        >
          <Plus className="w-4 h-4" /> Add Token
        </Button>
      </div>
      {stale && <StaleNote onRetry={fetchTokens} what="the last list" />}

      <Card className="border-0 ff-card rounded-2xl overflow-hidden pb-4">
        <CardContent className="p-0">
          <div className="p-4 sm:p-5">
            <div className="relative w-full lg:w-[340px]">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
              <input
                type="text"
                placeholder="Search tokens..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full pl-10 pr-4 text-[13px] bg-[var(--ff-surface)] border border-transparent focus:border-[var(--ff-border)] focus:bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-border)] transition-all placeholder:text-[var(--ff-text-3)]"
              />
            </div>
          </div>

          {/* Mobile View */}
          <div className={`md:hidden px-3 pb-3 space-y-2 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
            {showSkeleton ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 bg-[var(--ff-sunken)] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : listState ? (
              listState
            ) : (
              filteredTokens.map((token) => (
                <div
                  key={token.id}
                  className="rounded-xl border border-[var(--ff-border)] p-3 space-y-2"
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[var(--ff-text-1)] truncate">
                        {token.name}
                      </p>
                      {token.description && (
                        <p className="text-xs text-[var(--ff-text-2)] truncate">
                          {token.description}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ml-2 ${
                        token.status === 'active'
                          ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-on-profit-soft)]'
                          : token.status === 'rate_limited'
                          ? 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]'
                          : 'bg-[var(--ff-sunken)] text-[var(--ff-text-1)]'
                      }`}
                    >
                      {token.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-[var(--ff-sunken)] px-2 py-1 rounded flex-1 truncate">
                      {visibleTokens.has(token.id) ? token.token : maskToken(token.token)}
                    </code>
                    <button
                      type="button"
                      aria-label={visibleTokens.has(token.id) ? 'Hide token' : 'Show token'}
                      onClick={() => toggleTokenVisibility(token.id)}
                      className="flex h-8 w-8 items-center justify-center text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]"
                    >
                      {visibleTokens.has(token.id) ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                  <div className="text-xs text-[var(--ff-text-2)]">
                    <div>Hourly: {usage(token.hourly_requests, 50)}</div>
                    <div>Daily: {usage(token.daily_requests, 1000)}</div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(token)}
                      className="flex-1 h-8 px-3 rounded-lg bg-[var(--ff-profit-soft)] text-[var(--ff-profit)] text-xs font-medium"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(token.id, token.name)}
                      disabled={deletingId === token.id}
                      className="flex-1 h-8 px-3 rounded-lg bg-[var(--ff-loss-soft)] text-[var(--ff-loss)] text-xs font-medium disabled:opacity-60"
                    >
                      {deletingId === token.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop View */}
          <div className="hidden md:block overflow-x-auto px-2">
            <table className="w-full text-[13px] text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-[var(--ff-border)]">
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                    Name
                  </th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                    Token
                  </th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                    Status
                  </th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                    Usage
                  </th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton ? (
                  <TableSkeleton rows={5} cols={5} />
                ) : listState ? (
                  <TableState colSpan={5}>{listState}</TableState>
                ) : (
                  filteredTokens.map((token) => (
                    <tr
                      key={token.id}
                      className="hover:bg-[var(--ff-hover)] group transition-colors"
                    >
                      <td className="px-4 py-2.5">
                        <div>
                          <p className="font-semibold text-[var(--ff-text-1)]">
                            {token.name}
                          </p>
                          {token.description && (
                            <p className="text-[11px] text-[var(--ff-text-3)] font-normal">
                              {token.description}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <code className="text-sm bg-[var(--ff-sunken)] px-2 py-1 rounded">
                            {visibleTokens.has(token.id) ? token.token : maskToken(token.token)}
                          </code>
                          <button
                            type="button"
                            onClick={() => toggleTokenVisibility(token.id)}
                            className="flex h-8 w-8 items-center justify-center text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]"
                            title={visibleTokens.has(token.id) ? 'Hide token' : 'Show token'}
                          >
                            {visibleTokens.has(token.id) ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            token.status === 'active'
                              ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-on-profit-soft)]'
                              : token.status === 'rate_limited'
                              ? 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]'
                              : 'bg-[var(--ff-sunken)] text-[var(--ff-text-1)]'
                          }`}
                        >
                          {token.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="text-sm">
                          <div>Hourly: {usage(token.hourly_requests, 50)}</div>
                          <div>Daily: {usage(token.daily_requests, 1000)}</div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button aria-label="Edit" title="Edit"
                            onClick={() => openEditModal(token)}
                            className="w-8 h-8 rounded-lg bg-[var(--ff-profit-soft)] hover:bg-[var(--ff-profit-soft)] transition-colors flex items-center justify-center"
                          >
                            <Edit className="w-3.5 h-3.5 text-[var(--ff-profit)]" />
                          </button>
                          <button aria-label="Delete" title="Delete"
                            onClick={() => handleDelete(token.id, token.name)}
                            disabled={deletingId === token.id}
                            className="disabled:opacity-60 w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] hover:bg-[var(--ff-loss-soft)] transition-colors flex items-center justify-center"
                          >
                            <Trash className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingToken ? 'Edit token' : 'Add new token'}
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">
              Token
            </label>
            <div className="relative">
              <Input
                type={visibleTokens.has('form') ? 'text' : 'password'}
                value={formData.token}
                onChange={(e) => setFormData({ ...formData, token: e.target.value })}
                className={inputClass}
                placeholder="Your Tiingo API token"
              />
              <button
                type="button"
                onClick={() => {
                  const newVisible = new Set(visibleTokens);
                  if (newVisible.has('form')) {
                    newVisible.delete('form');
                  } else {
                    newVisible.add('form');
                  }
                  setVisibleTokens(newVisible);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ff-text-2)]"
              >
                {visibleTokens.has('form') ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {formErrors.token && <FieldError error={{ message: formErrors.token }} />}
          </div>

          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">Name</label>
            <Input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={inputClass}
              placeholder="Token 1"
            />
            {formErrors.name && <FieldError error={{ message: formErrors.name }} />}
          </div>

          <div>
            <label className="text-sm font-medium text-[var(--ff-text-1)]">
              Description (Optional)
            </label>
            <Input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className={inputClass}
              placeholder="Primary token for data collection"
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white"
            >
              {submitting ? 'Saving…' : editingToken ? 'Update' : 'Add'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
