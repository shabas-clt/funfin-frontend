import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Plus, RefreshCw, MessageSquare, Tag, FolderOpen } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/api/axios';
import { useAuth } from '../../../context/AuthContext';
import CategoriesTable from '../../../components/admin/memes/CategoriesTable';
import AddCategoryDialog from '../../../components/admin/memes/AddCategoryDialog';
import EditCategoryDialog from '../../../components/admin/memes/EditCategoryDialog';
import { useCachedState, hasCached } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

export default function ContentCategories() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  // Cached, so coming back to this page shows the last list at once and
  // refreshes it in the background.
  const [categories, setCategories] = useCachedState('meme-content-categories:rows', []);
  // Set when the last list load failed; cleared once a load succeeds. While a
  // retry runs the error panel stays up with its own "Trying again" state.
  const [loadError, setLoadError] = useState(false);
  const showSkeleton = loading && !loadError && !hasCached('meme-content-categories:rows');
  // Not while the error panel is up: it shows its own retry progress.
  const isRefreshing = loading && !showSkeleton && !(loadError && categories.length === 0);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState(null);

  const loadCategories = async (isRefresh = false) => {
    if (!isAuthenticated) return;
    // A retry after a failure shows its progress on the error panel.
    if (!isRefresh || loadError) setLoading(true);

    try {
      const data = await api.get('/admin/memes/content-categories');
      setCategories(data || []);
      setLoadError(false);
    } catch (error) {
      setLoadError(true);
      console.error('Categories fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const handleAdd = async (formData) => {
    try {
      await api.post('/admin/memes/content-categories', formData);
      toast.success('Category created successfully');
      setShowAddDialog(false);
      loadCategories(true);
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to create category';
      toast.error(message);
      throw error;
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this category?')) return;

    try {
      await api.delete(`/admin/memes/content-categories/${id}`);
      toast.success('Category deleted successfully');
      loadCategories(true);
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to delete category';
      toast.error(message);
    }
  };

  const handleEdit = (category) => {
    setCategoryToEdit(category);
    setShowEditDialog(true);
  };

  const handleEditSave = async (id, data) => {
    try {
      await api.patch(`/admin/memes/content-categories/${id}`, data);
      toast.success('Category updated successfully');
      setShowEditDialog(false);
      setCategoryToEdit(null);
      loadCategories(true);
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to update category';
      toast.error(message);
      throw error;
    }
  };

  const handleToggleActive = async (id, isActive) => {
    try {
      await api.patch(`/admin/memes/content-categories/${id}`, { isActive });
      toast.success(`Category ${isActive ? 'enabled' : 'disabled'} successfully`);
      loadCategories(true);
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to update category';
      toast.error(message);
    }
  };

  const tabs = [
    { name: 'All memes', path: '/admin/memes', icon: MessageSquare },
    { name: 'Posting categories', path: '/admin/memes/posting-categories', icon: Tag },
    { name: 'Content categories', path: '/admin/memes/content-categories', icon: FolderOpen },
  ];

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
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Content categories</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">Manage meme content categories (crypto/stock/trading)</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => loadCategories(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ff-border-strong)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setShowAddDialog(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ff-primary)] text-white rounded-lg hover:bg-[var(--ff-primary-pressed)] transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add category
          </button>
        </div>
      </div>

      {showSkeleton ? (
        <div className="ff-card rounded-2xl p-6">
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="w-24 h-8" />
                <Skeleton className="w-32 h-8" />
                <Skeleton className="w-20 h-6" />
                <Skeleton className="w-16 h-8" />
                <div className="flex-1" />
                <Skeleton className="w-8 h-8 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className={`space-y-3 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
          {loadError && categories.length > 0 && <StaleNote onRetry={() => loadCategories(true)} />}
          <CategoriesTable
            categories={categories}
            empty={
              loadError ? (
                <ErrorState what="the content categories" onRetry={() => loadCategories(true)} retrying={loading} />
              ) : (
                <StatePanel
                  art="box"
                  title="No content categories yet"
                  text="Add the first one. Memes are filed under these categories."
                  action={{ label: 'Add category', icon: Plus, onClick: () => setShowAddDialog(true) }}
                />
              )
            }
            onDelete={handleDelete}
            onEdit={handleEdit}
            onToggleActive={handleToggleActive}
          />
        </div>
      )}

      {showAddDialog && (
        <AddCategoryDialog
          title="Add content category"
          onSave={handleAdd}
          onCancel={() => setShowAddDialog(false)}
        />
      )}

      {showEditDialog && categoryToEdit && (
        <EditCategoryDialog
          category={categoryToEdit}
          onSave={handleEditSave}
          onCancel={() => {
            setShowEditDialog(false);
            setCategoryToEdit(null);
          }}
        />
      )}
    </div>
  );
}
