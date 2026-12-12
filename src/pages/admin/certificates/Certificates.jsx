import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { RefreshCw, PenLine } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { certificatesApi } from '@/api/certificatesApi';
import { useAuth } from '../../../context/AuthContext';
import CertificatesTable from '../../../components/admin/certificates/CertificatesTable';
import CertificateFilters from '../../../components/admin/certificates/CertificateFilters';
import CertificateDetailsModal from '../../../components/admin/certificates/CertificateDetailsModal';
import DeleteCertificateDialog from '../../../components/admin/certificates/DeleteCertificateDialog';
import CertificateSignaturesModal from '../../../components/admin/certificates/CertificateSignaturesModal';
import { useCachedState, hasCached, useLatestRequest } from '@/lib/pageCache';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, StaleNote } from '@/components/console/StatePanel';

export default function Certificates() {
  const { isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  // List, filters and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background.
  const [certificates, setCertificates] = useCachedState('certificates:rows', []);
  const [total, setTotal] = useCachedState('certificates:total', 0);
  const [page, setPage] = useCachedState('certificates:page', 1);
  const [filters, setFilters] = useCachedState('certificates:filters', {
    q: '',
    revoked: '',
    sort_by: 'issuedAt',
    order: 'desc',
  });
  const debouncedQ = useDebouncedValue(filters.q);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = loading && !hasCached('certificates:rows');
  const isRefreshing = loading && !showSkeleton;
  const request = useLatestRequest();
  const [selected, setSelected] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [showSignatures, setShowSignatures] = useState(false);
  // A failed load: with rows on screen they stay (a stale note says so); with none, an error state.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  // The filters and page behind the rows on screen. A failed load for others clears the rows
  // rather than leave a list that doesn't match them; a failed refresh keeps them.
  const queryKey = [page, debouncedQ, filters.revoked, filters.sort_by, filters.order].join('|');
  const [shownKey, setShownKey] = useCachedState('certificates:shownKey', null);

  const limit = 20;

  const loadCertificates = async () => {
    if (!isAuthenticated) return;
    const id = request.begin();
    const key = queryKey;
    // Rows already on screen stay (dimmed) while this runs; the Refresh button shows it is working.
    setLoading(true);

    try {
      const params = {
        skip: (page - 1) * limit,
        limit,
        ...(debouncedQ && { q: debouncedQ }),
        ...(filters.revoked !== '' && { revoked: filters.revoked }),
        sort_by: filters.sort_by,
        order: filters.order,
      };

      const data = await certificatesApi.list(params);
      if (!request.isLatest(id)) return;
      const rows = data.items || [];
      const count = data.total || 0;
      // A page left empty (its last certificate was deleted): go to the last page that has rows.
      const lastPage = Math.max(1, Math.ceil(count / limit));
      if (!rows.length && page > lastPage) {
        setPage(lastPage);
        return;
      }
      setCertificates(rows);
      setTotal(count);
      setLoadError(false);
      setShownKey(key);
    } catch (error) {
      if (!request.isLatest(id)) return;
      if (shownKey !== key) {
        setCertificates([]);
        setTotal(0);
        setShownKey(key);
      }
      setLoadError(true);
      console.error('Certificates fetch error:', error);
    } finally {
      if (request.isLatest(id)) setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, page, debouncedQ, filters.revoked, filters.sort_by, filters.order]);

  const handleRefresh = () => loadCertificates();
  const retry = () => {
    setTries((t) => t + 1);
    loadCertificates();
  };
  const filtersActive = Boolean(debouncedQ || filters.revoked !== '');
  const resetAllFilters = () => {
    setFilters((prev) => ({ ...prev, q: '', revoked: '' }));
    setPage(1);
  };
  const q = debouncedQ.trim();

  const handleViewDetails = (cert) => {
    setSelected(cert);
    setShowDetails(true);
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await certificatesApi.remove(toDelete.certificateId);
      toast.success('Certificate deleted');
      setToDelete(null);
      loadCertificates();
    } catch (error) {
      const message = typeof error === 'string' ? error : 'Failed to delete certificate';
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / limit);
  const showingFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const showingTo = Math.min(page * limit, total);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Certificates</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">
            Issued course-completion certificates
          </p>
        </div>
        <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowSignatures(true)}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[var(--ff-border)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-hover)] transition-colors text-sm font-medium"
        >
          <PenLine className="w-4 h-4" />
          Signatures
        </button>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ff-primary)] text-white rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
        </div>
      </div>

      <CertificateSignaturesModal isOpen={showSignatures} onClose={() => setShowSignatures(false)} />

      <CertificateFilters filters={filters} setFilters={setFilters} setPage={setPage} />

      {loadError && certificates.length > 0 && <StaleNote onRetry={retry} />}

      {showSkeleton ? (
        <div className="ff-card rounded-2xl p-6">
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-4 w-28" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="w-20 h-8" />
              </div>
            ))}
          </div>
        </div>
      ) : certificates.length === 0 && loadError ? (
        <ErrorState card what="the certificates" onRetry={retry} retrying={loading} tries={tries} />
      ) : certificates.length === 0 && filtersActive ? (
        <StatePanel
          card
          art="results"
          title="No certificate matches"
          text={q ? `Nothing matches “${q}”. Try another word or clear the filters.` : 'Nothing in this filter. Try another one.'}
          secondary={{ label: 'Clear filters', onClick: resetAllFilters }}
        />
      ) : certificates.length === 0 ? (
        <StatePanel card art="box" title="No certificates yet" text="Certificates appear here when learners finish a course." />
      ) : (
        <div className={`space-y-5 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
          <CertificatesTable
            certificates={certificates}
            onViewDetails={handleViewDetails}
            onDelete={setToDelete}
          />

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-2">
            <span className="text-[var(--ff-text-2)] text-sm">
              Showing {showingFrom}–{showingTo} of {total}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1 || loading}
                  className="px-4 py-2 bg-[var(--ff-sunken)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
                >
                  Previous
                </button>
                <span className="text-[var(--ff-text-1)] text-sm">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages || loading}
                  className="px-4 py-2 bg-[var(--ff-sunken)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-hover)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors text-sm font-medium"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showDetails && selected && (
        <CertificateDetailsModal
          certificate={selected}
          onClose={() => {
            setShowDetails(false);
            setSelected(null);
          }}
        />
      )}

      {toDelete && (
        <DeleteCertificateDialog
          certificate={toDelete}
          deleting={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
