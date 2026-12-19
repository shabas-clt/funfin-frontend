import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { RefreshCw, MessageSquare, Tag, FolderOpen } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/api/axios';
import { useAuth } from '../../../context/AuthContext';
import MemesTable from '../../../components/admin/memes/MemesTable';
import MemeFilters from '../../../components/admin/memes/MemeFilters';
import MemeDetailsModal from '../../../components/admin/memes/MemeDetailsModal';
import DeleteMemeDialog from '../../../components/admin/memes/DeleteMemeDialog';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

export default function MemesList() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  // List, filters and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [memes, setMemes] = useCachedState('memes:rows', []);
  const [total, setTotal] = useCachedState('memes:total', 0);
  const [page, setPage] = useCachedState('memes:page', 1);
  const [filters, setFilters] = useCachedState('memes:filters', {
    category: '',
    postingCategory: '',
    search: '',
    sortBy: 'latest'
  });
  const debouncedSearch = useDebouncedValue(filters.search);
  // Set when the last list load failed; cleared once a load succeeds. While a
  // retry runs the error panel stays up with its own "Trying again" state.
  const [loadError, setLoadError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = loading && !loadError && !hasCached('memes:rows');
  // Not while the error panel is up: it shows its own retry progress.
  const isRefreshing = loading && !showSkeleton && !(loadError && memes.length === 0);
  const request = useLatestRequest();
  const [selectedMeme, setSelectedMeme] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [memeToDelete, setMemeToDelete] = useState(null);

  const limit = 20;

  const loadMemes = async (isRefresh = false) => {
    if (!isAuthenticated) return;
    const id = request.begin();
    // A retry after a failure shows its progress on the error panel.
    if (!isRefresh || loadError) setLoading(true);

    try {
      const params = {
        skip: (page - 1) * limit,
        limit,
        ...(filters.category && { category: filters.category }),
        ...(filters.postingCategory && { postingCategory: filters.postingCategory }),
        ...(debouncedSearch && { userId: debouncedSearch }),
        sortBy: filters.sortBy
      };

      const data = await api.get('/admin/memes', { params });
      if (!request.isLatest(id)) return;
      setMemes(data.memes || []);
      setTotal(data.total || 0);
      setLoadError(false);
    } catch (error) {
      if (!request.isLatest(id)) return;
      setLoadError(true);
      console.error('Memes fetch error:', error);
    } finally {
      if (request.isLatest(id)) setLoading(false);
    }
  };

  useEffect(() => {
    loadMemes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, page, filters.category, filters.postingCategory, debouncedSearch, filters.sortBy]);

  const handleRefresh = () => {
    loadMemes(true);
  };

  const handleViewDetails = (meme) => {
    setSelectedMeme(meme);
    setShowDetailsModal(true);
  };

  const handleDeleteClick = (meme) => {
    setMemeToDelete(meme);
    setShowDeleteDialog(true);
  };

  const handleDeleteConfirm = async () => {
    if (!memeToDelete || deleting) return;

    setDeleting(true);
    try {
      await api.delete(`/admin/memes/${memeToDelete.id}`);
      toast.success('Meme deleted successfully');
      setShowDeleteDialog(false);
      setMemeToDelete(null);
      loadMemes(true);
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to delete meme';
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / limit);
  const q = filters.search.trim();
  const anyFilter = Boolean(filters.category || filters.postingCategory || q);
  const clearFilters = () => {
    setFilters((prev) => ({ ...prev, category: '', postingCategory: '', search: '' }));
    setPage(1);
  };

  const tabs = [
    { name: 'All memes', path: '/admin/memes', icon: MessageSquare },
    { name: 'Posting categories', path: '/admin/memes/posting-categories', icon: Tag },
    { name: 'Content categories', path: '/admin/memes/content-categories', icon: FolderOpen },
  ];

  const currentTab = tabs.find(tab => tab.path === location.pathname) || tabs[0];

  return (
    <div className="space-y-3">
      {/* Navigation Tabs */}
      <div className="ff-card rounded-2xl p-1">
        <div className="meme-tabs flex gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = location.pathname === tab.path;
            return (
              <button
                key={tab.path}
                onClick={() => navigate(tab.path)}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[var(--ff-primary)] text-white shadow-sm'
                    : 'text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Memes management</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">View and moderate user-posted memes</p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ff-primary)] text-white rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <MemeFilters filters={filters} setFilters={setFilters} setPage={setPage} />

      {loadError && memes.length > 0 && <StaleNote onRetry={handleRefresh} />}

      {showSkeleton ? (
        <div className="ff-card rounded-2xl p-6">
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="w-12 h-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="w-20 h-8" />
              </div>
            ))}
          </div>
        </div>
      ) : loadError && memes.length === 0 ? (
        <ErrorState card what="the memes" onRetry={handleRefresh} retrying={loading} />
      ) : memes.length === 0 && page > 1 ? (
        <StatePanel
          card
          art="results"
          title="Nothing on this page"
          text="This page is past the end of the list. Go back to the first page."
          action={{ label: 'Go to first page', onClick: () => setPage(1) }}
        />
      ) : memes.length === 0 && !anyFilter ? (
        <StatePanel card art="box" title="No memes yet" text="Memes that learners post in the app will show here." />
      ) : memes.length === 0 ? (
        <StatePanel
          card
          art="results"
          title="No meme matches"
          text={q ? `Nothing matches “${q}”. Try another word or clear the filters.` : 'Nothing in this filter. Try another one.'}
          secondary={{ label: 'Clear filters', onClick: clearFilters }}
        />
      ) : (
        <div className={`transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
          <MemesTable
            memes={memes}
            onViewDetails={handleViewDetails}
            onDelete={handleDeleteClick}
          />

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-6">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1 || loading}
                className="px-4 py-2 bg-[var(--ff-sunken)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
              >
                Previous
              </button>
              <span className="text-[var(--ff-text-1)] text-sm">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || loading}
                className="px-4 py-2 bg-[var(--ff-sunken)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {showDetailsModal && selectedMeme && (
        <MemeDetailsModal
          meme={selectedMeme}
          onClose={() => {
            setShowDetailsModal(false);
            setSelectedMeme(null);
          }}
        />
      )}

      {showDeleteDialog && memeToDelete && (
        <DeleteMemeDialog
          meme={memeToDelete}
          onConfirm={handleDeleteConfirm}
          busy={deleting}
          onCancel={() => {
            setShowDeleteDialog(false);
            setMemeToDelete(null);
          }}
        />
      )}
    </div>
  );
}