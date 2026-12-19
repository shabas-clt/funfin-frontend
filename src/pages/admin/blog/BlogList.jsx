import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import { Archive, Edit2, Plus, RefreshCw, Search, Send, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { blogApi } from '@/api/blogApi';
import { serverErrorMessage } from '@/lib/validation/serverErrors';
import { formatShortDate } from '@/lib/format';
import { panelBasePath } from '@/lib/panel';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';
import { StatePanel, ErrorState, TableState, StaleNote } from '@/components/console/StatePanel';
import { Pager, SkeletonRows } from '@/components/admin/payments/PurchaseTable';

/**
 * Blog: the posts on the FunFin website. Super admins (/admin/blog) and the marketing role
 * (/marketing/blog) write, publish and delete them; plain admins don't see the page.
 *
 * The list is searched by title and filtered by status on the server, newest change first.
 * States: first load (skeleton rows), couldn't load (with Try again), no posts yet (with New post),
 * nothing matches (with Clear). A failed refresh keeps the last list and says so.
 */

const PAGE_SIZE = 20;
const COLS = 7;

const STATUS_TABS = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Drafts' },
  { key: 'published', label: 'Published' },
];

function StatusBadge({ status }) {
  const published = status === 'published';
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
      published
        ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
        : 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]'
    }`}>
      {published ? 'Published' : 'Draft'}
    </span>
  );
}

function Tags({ tags = [] }) {
  if (!tags.length) return <span className="text-[var(--ff-text-3)]">—</span>;
  const shown = tags.slice(0, 3);
  return (
    <div className="flex max-w-[220px] flex-wrap gap-1">
      {shown.map((t) => (
        <span key={t} className="rounded-md bg-[var(--ff-sunken)] px-1.5 py-0.5 text-[11px] text-[var(--ff-text-2)]">{t}</span>
      ))}
      {tags.length > shown.length && (
        <span className="px-1 py-0.5 text-[11px] text-[var(--ff-text-3)]" title={tags.slice(3).join(', ')}>+{tags.length - shown.length}</span>
      )}
    </div>
  );
}

export default function BlogList() {
  const base = panelBasePath(useLocation().pathname);
  // List, page, search and filter are cached, so coming back to this page shows the last list at
  // once and refreshes it in the background.
  const [rows, setRows] = useCachedState('blog:rows', []);
  const [total, setTotal] = useCachedState('blog:total', 0);
  const [skip, setSkip] = useCachedState('blog:skip', 0);
  const [search, setSearch] = useCachedState('blog:search', '');
  const [status, setStatus] = useCachedState('blog:status', '');
  const q = useDebouncedValue(search.trim(), 300);
  const [loading, setLoading] = useState(true);
  // Set when the last load failed; cleared when one succeeds.
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  // The post whose publish or delete is being sent, so it can't be sent twice.
  const [busyId, setBusyId] = useState(null);
  const showSkeleton = loading && !hasCached('blog:rows');
  const isRefreshing = loading && !showSkeleton;
  const { begin: beginRequest, isLatest } = useLatestRequest();
  const restorePage = usePageRestore();

  const load = useCallback(async (nextSkip = 0) => {
    const id = beginRequest();
    setLoading(true);
    try {
      const params = { skip: nextSkip, limit: PAGE_SIZE };
      if (status) params.status = status;
      if (q) params.q = q;
      const res = await blogApi.list(params);
      if (!isLatest(id)) return;
      const list = res?.items || [];
      const count = res?.total || 0;
      // Deleting the last post on a page leaves it empty: go to the last real page.
      if (!list.length && nextSkip > 0 && count > 0) {
        load(Math.floor((count - 1) / PAGE_SIZE) * PAGE_SIZE);
        return;
      }
      setRows(list);
      setTotal(count);
      setSkip(nextSkip);
      setLoadError(false);
    } catch (err) {
      if (!isLatest(id)) return;
      setLoadError(true);
      setTries((n) => n + 1);
      toast.error(serverErrorMessage(err, 'Couldn’t load the posts'));
    } finally {
      if (isLatest(id)) setLoading(false);
    }
  }, [status, q, beginRequest, isLatest, setRows, setTotal, setSkip]);

  useEffect(() => {
    // On open, refresh the page you were on; after a search or filter change, go back to page one.
    load(restorePage(skip, [load]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const retry = () => load(skip);

  const togglePublish = async (row) => {
    const published = row.status === 'published';
    const confirm = await Swal.fire({
      title: published ? 'Unpublish this post?' : 'Publish this post?',
      text: published
        ? 'It comes off the website and goes back to drafts. You can publish it again later.'
        : 'It goes live on the FunFin website for everyone to read.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-primary)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: published ? 'Unpublish' : 'Publish',
    });
    if (!confirm.isConfirmed) return;
    setBusyId(row.id);
    try {
      const res = published ? await blogApi.unpublish(row.id) : await blogApi.publish(row.id);
      toast.success(published ? 'Moved to drafts' : 'Published on the website');
      // Under a status filter the post now belongs to the other tab: reload. Otherwise update it in place.
      if (status) load(skip);
      else setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...res } : r)));
    } catch (err) {
      toast.error(serverErrorMessage(err, published ? 'Couldn’t unpublish the post' : 'Couldn’t publish the post'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (row) => {
    const confirm = await Swal.fire({
      title: 'Delete this post?',
      text: row.status === 'published'
        ? `“${row.title}” is live: it comes off the website and is deleted for good. This can’t be undone.`
        : `“${row.title}” is deleted for good. This can’t be undone.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-loss-fill)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
    });
    if (!confirm.isConfirmed) return;
    setBusyId(row.id);
    try {
      await blogApi.remove(row.id);
      toast.success('Post deleted');
      load(skip);
    } catch (err) {
      toast.error(serverErrorMessage(err, 'Couldn’t delete the post'));
    } finally {
      setBusyId(null);
    }
  };

  const filtered = Boolean(q || status);
  const clearFilters = () => { setSearch(''); setStatus(''); };

  let emptyState;
  if (loadError && rows.length === 0) {
    emptyState = <ErrorState compact what="the posts" onRetry={retry} retrying={loading} tries={tries} />;
  } else if (filtered) {
    const what = status === 'draft' ? 'drafts' : status === 'published' ? 'published posts' : 'posts';
    emptyState = (
      <StatePanel
        compact
        art="results"
        title={`No ${what} match`}
        text={q ? `Nothing matches “${q}”. Try another word or clear the search.` : `There are no ${what} yet.`}
        secondary={{ label: 'Show all posts', onClick: clearFilters }}
      />
    );
  } else {
    emptyState = (
      <StatePanel
        compact
        art="drafts"
        title="No posts yet"
        text="Write the first post. It stays a draft until you publish it on the website."
        action={{ label: 'New post', icon: Plus, to: `${base}/blog/new` }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />Blog</h1>
          <p className="mt-1 text-sm text-[var(--ff-text-2)]">Posts on the FunFin website. New posts start as drafts; only published posts are shown to readers.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={retry}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--ff-border)] px-4 py-2 text-sm font-medium text-[var(--ff-text-1)] transition-colors hover:bg-[var(--ff-hover)] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to={`${base}/blog/new`}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--ff-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--ff-primary-pressed)]"
          >
            <Plus className="h-4 w-4" />
            New post
          </Link>
        </div>
      </div>

      <Card className="border border-[var(--ff-border)] bg-[var(--ff-surface)]">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ff-text-1)]">
                Posts <span className="text-xs text-[var(--ff-text-2)]">({total})</span>
              </h3>
              {loadError && rows.length > 0 && <StaleNote onRetry={retry} />}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex items-center gap-0.5 rounded-lg bg-[var(--ff-sunken)] p-0.5" role="group" aria-label="Status">
                {STATUS_TABS.map((t) => (
                  <button
                    key={t.key || 'all'}
                    type="button"
                    onClick={() => setStatus(t.key)}
                    aria-pressed={status === t.key}
                    className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors ${
                      status === t.key
                        ? 'bg-[var(--ff-surface)] text-[var(--ff-text-1)] shadow-sm'
                        : 'text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ff-text-3)]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search titles"
                  aria-label="Search titles"
                  className="w-full rounded-lg border border-[var(--ff-border-control)] bg-[var(--ff-surface)] py-2 pl-9 pr-3 text-sm sm:w-64"
                />
              </div>
            </div>
          </div>

          <div className="-mx-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ff-panel-head)] text-left text-xs font-medium text-[var(--ff-text-2)]">
                <tr>
                  <th className="px-4 py-2.5 text-xs font-medium">Title</th>
                  <th className="px-4 py-2.5 text-xs font-medium">Category</th>
                  <th className="px-4 py-2.5 text-xs font-medium">Status</th>
                  <th className="px-4 py-2.5 text-xs font-medium">Tags</th>
                  <th className="px-4 py-2.5 text-xs font-medium">Published</th>
                  <th className="px-4 py-2.5 text-xs font-medium">Updated</th>
                  <th className="px-4 py-2.5 text-xs font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton && !loadError && <SkeletonRows cols={COLS} />}
                {(!showSkeleton || loadError) && rows.length === 0 && <TableState colSpan={COLS}>{emptyState}</TableState>}
                {!showSkeleton && rows.map((row) => {
                  const published = row.status === 'published';
                  const busy = busyId === row.id;
                  return (
                    <tr key={row.id} className="hover:bg-[var(--ff-hover)]">
                      <td className="max-w-[340px] px-4 py-2.5">
                        <Link to={`${base}/blog/${row.id}/edit`} className="line-clamp-2 font-medium text-[var(--ff-text-1)] hover:text-[var(--ff-link)] hover:underline">
                          {row.title}
                        </Link>
                        <div className="truncate font-mono text-[11px] text-[var(--ff-text-3)]">/{row.slug}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-[var(--ff-text-2)]">{row.category || '—'}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={row.status} />
                        {row.seo?.noindex && <div className="mt-1 text-[11px] text-[var(--ff-text-3)]">Hidden from search</div>}
                      </td>
                      <td className="px-4 py-2.5"><Tags tags={row.tags} /></td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-[var(--ff-text-2)]">{formatShortDate(row.publishedAt)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-[var(--ff-text-2)]">{formatShortDate(row.updatedAt)}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3 whitespace-nowrap">
                          <Link to={`${base}/blog/${row.id}/edit`} className="inline-flex items-center gap-1 text-xs text-[var(--ff-link)] hover:underline">
                            <Edit2 className="h-3 w-3" />
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => togglePublish(row)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 text-xs text-[var(--ff-text-2)] hover:underline disabled:opacity-60"
                          >
                            {published ? <Archive className="h-3 w-3" /> : <Send className="h-3 w-3" />}
                            {published ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(row)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 text-xs text-[var(--ff-loss)] hover:underline disabled:opacity-60"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pager skip={skip} total={total} pageSize={PAGE_SIZE} loading={loading} onPage={load} />
        </CardContent>
      </Card>
    </div>
  );
}
