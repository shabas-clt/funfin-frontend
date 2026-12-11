import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, Edit, Trash, Eye, Send, Archive, BarChart3 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { api } from '@/api/axios';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import { formatShortDate, formatInr, formatUsd } from '@/lib/format';
import { useCachedState, hasCached, useLatestRequest, usePageRestore } from '@/lib/pageCache';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { panelBasePath } from '@/lib/panel';
import PageIcon from '@/components/console/PageIcon';

const FILTER_OPTIONS = ['All', 'published', 'draft'];
const PAGE_SIZE = 12;

const stateBadgeClass = (state) => {
  if (state === 'published') return 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]';
  return 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]';
};

const normalizeState = (course) => {
  if (course.state) return course.state;
  // Legacy courses may not have `state` yet; fall back to the boolean flag.
  return course.isPublished ? 'published' : 'draft';
};

export default function CourseList() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = panelBasePath(location.pathname);
  // List, filters and page are cached, so coming back to this page shows the
  // last list at once and refreshes it in the background. The admin and
  // mentor panels share this page, so each keeps its own cache.
  const cacheKey = `courses:${basePath.slice(1)}`;
  // Marketing uploads, edits and publishes courses but doesn't see learner
  // progress or delete courses; the backend refuses both for that role.
  const isMarketing = basePath === '/marketing';
  const [courses, setCourses] = useCachedState(`${cacheKey}:rows`, []);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useCachedState(`${cacheKey}:search`, '');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [filterState, setFilterState] = useCachedState(`${cacheKey}:state`, '');
  const [skip, setSkip] = useCachedState(`${cacheKey}:skip`, 0);
  const [total, setTotal] = useCachedState(`${cacheKey}:total`, 0);
  // Skeleton only when there is nothing to show yet; a refresh keeps the
  // current rows on screen (dimmed).
  const showSkeleton = isLoading && !hasCached(`${cacheKey}:rows`);
  const isRefreshing = isLoading && !showSkeleton;
  const request = useLatestRequest();
  const restorePage = usePageRestore();

  const fetchCourses = async (nextSkip = skip) => {
    const id = request.begin();
    try {
      setIsLoading(true);
      const params = { limit: PAGE_SIZE, skip: nextSkip };
      if (filterState) params.state = filterState;
      if (debouncedSearch.trim()) params.q = debouncedSearch.trim();
      const res = await api.get('/courses', { params });
      if (!request.isLatest(id)) return;
      setCourses(res.courses || []);
      setTotal(res.total || 0);
      setSkip(nextSkip);
    } catch {
      if (!request.isLatest(id)) return;
      setCourses([]);
      setTotal(0);
      toast.error('Failed to load courses');
    } finally {
      if (request.isLatest(id)) setIsLoading(false);
    }
  };

  useEffect(() => {
    // On open, refresh the page the admin was on; after a filter or search
    // change, go back to the first page.
    fetchCourses(restorePage(skip, [filterState, debouncedSearch]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterState, debouncedSearch]);

  const onSearch = (event) => {
    event.preventDefault();
    fetchCourses(0);
  };

  const handleDelete = async (course) => {
    const result = await Swal.fire({
      title: `Delete "${course.title}"?`,
      text: 'This removes the course, all its modules, and videos. This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-loss-fill)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Delete',
    });
    if (!result.isConfirmed) return;
    try {
      await api.delete(`/courses/${course.id}`);
      toast.success('Course deleted');
      fetchCourses();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to delete course');
    }
  };

  const handlePublishToggle = async (course) => {
    const isPublished = normalizeState(course) === 'published';
    const target = isPublished ? 'unpublish' : 'publish';
    const confirm = await Swal.fire({
      title: `${isPublished ? 'Unpublish' : 'Publish'} "${course.title}"?`,
      text: isPublished
        ? 'Students will no longer see this course.'
        : 'Students will be able to see and purchase this course.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: isPublished ? 'Unpublish' : 'Publish',
      confirmButtonColor: 'var(--ff-primary)',
    });
    if (!confirm.isConfirmed) return;
    try {
      await api.post(`/courses/${course.id}/${target}`);
      toast.success(isPublished ? 'Course moved to draft' : 'Course published');
      fetchCourses();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update state');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--ff-text-1)]"><PageIcon />Courses</h1>
          <p className="text-[var(--ff-text-2)] text-sm mt-1">Create, publish, and manage course catalogue</p>
        </div>
        <Button
          onClick={() => navigate(`${basePath}/courses/new`)}
          className="bg-[var(--ff-primary)] hover:bg-[var(--ff-primary-pressed)] text-white shadow-sm flex items-center gap-2 px-4 h-10 w-full sm:w-auto justify-center"
        >
          + New Course
        </Button>
      </div>

      <Card className="border-0 ff-card rounded-2xl overflow-hidden pb-4">
        <CardContent className="p-0">
          <div className="p-4 sm:p-5 flex flex-col md:flex-row md:justify-between md:items-center gap-3">
            <form onSubmit={onSearch} className="relative w-full md:w-[340px]">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ff-text-3)]" />
              <input
                type="text"
                placeholder="Search courses..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-[13px] bg-[var(--ff-surface)] border border-transparent focus:border-[var(--ff-border)] focus:bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-border)] transition-all placeholder:text-[var(--ff-text-3)]"
              />
            </form>
            <div className="flex items-center gap-3 w-full md:w-auto">
              <FilterDropdown options={FILTER_OPTIONS} value={filterState} onChange={setFilterState} />
            </div>
          </div>

          {/* Phone (<md): card stack */}
          <div className={`md:hidden px-3 pb-3 space-y-2 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
            {showSkeleton ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 bg-[var(--ff-sunken)] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <p className="p-6 text-center text-[var(--ff-text-3)] text-sm">No courses found</p>
            ) : courses.map((course) => {
              const state = normalizeState(course);
              return (
                <div key={course.id} className="rounded-xl border border-[var(--ff-border)] p-3 flex gap-3">
                  <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-[var(--ff-sunken)]">
                    {course.photo ? <img src={course.photo} alt="" className="w-full h-full object-cover" /> : null}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[var(--ff-text-1)] truncate">{course.title}</p>
                    <p className="text-xs text-[var(--ff-text-2)]">
                      {course.priceUsd != null ? formatUsd(course.priceUsd) : formatInr(course.priceInr)} · {course.moduleCount ?? course.totalModules ?? 0} mods · {course.videoCount ?? 0} videos
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${stateBadgeClass(state)}`}>{state}</span>
                      <div className="flex items-center gap-1">
                        <button onClick={() => navigate(`${basePath}/courses/${course.id}/edit`)} className="w-8 h-8 rounded-lg bg-[var(--ff-profit-soft)] flex items-center justify-center" aria-label="Edit">
                          <Edit className="w-3.5 h-3.5 text-[var(--ff-profit)]" />
                        </button>
                        {!isMarketing && (
                          <button onClick={() => navigate(`${basePath}/courses/${course.id}/progress`)} className="w-8 h-8 rounded-lg bg-[var(--ff-primary-soft)] flex items-center justify-center" aria-label="Progress">
                            <BarChart3 className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                          </button>
                        )}
                        {!isMarketing && (
                          <button onClick={() => handleDelete(course)} className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] flex items-center justify-center" aria-label="Delete">
                            <Trash className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tablet+: table */}
          <div className="hidden md:block overflow-x-auto px-2">
            <table className="w-full text-[13px] text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-[var(--ff-border)]">
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Course</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] hidden lg:table-cell font-medium">Created</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Price</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">Content</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">State</th>
                  <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
                {showSkeleton ? (
                  <TableSkeleton rows={6} cols={6} />
                ) : courses.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-10 text-center text-[var(--ff-text-3)]">No courses match your filter</td>
                  </tr>
                ) : courses.map((course) => {
                  const state = normalizeState(course);
                  const isPublished = state === 'published';
                  return (
                    <tr key={course.id} className="hover:bg-[var(--ff-hover)] group transition-colors">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden shadow-sm shrink-0 bg-[var(--ff-sunken)]">
                            {course.photo ? <img src={course.photo} alt="course" className="w-full h-full object-cover" /> : null}
                          </div>
                          <div>
                            <p className="font-semibold text-[var(--ff-text-1)] group-hover:text-[var(--ff-link)] transition-colors">{course.title}</p>
                            <p className="text-[11px] text-[var(--ff-text-3)] font-normal">#{course.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 hidden lg:table-cell">{formatShortDate(course.createdAt)}</td>
                      <td className="px-4 py-2.5 text-[var(--ff-text-1)] font-semibold">
                        {course.priceUsd != null ? formatUsd(course.priceUsd) : '—'}
                        <span className="block text-[11px] font-normal text-[var(--ff-text-3)]">{formatInr(course.priceInr)}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        {course.moduleCount ?? course.totalModules ?? 0} mods · {course.videoCount ?? 0} videos
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${stateBadgeClass(state)}`}>{state}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => navigate(`${basePath}/courses/${course.id}/edit`)} className="w-7 h-7 rounded-lg bg-[var(--ff-primary-soft)] hover:bg-[var(--ff-primary-soft)] transition-colors flex items-center justify-center" aria-label="View/Edit">
                            <Eye className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                          </button>
                          {!isMarketing && (
                            <button onClick={() => navigate(`${basePath}/courses/${course.id}/progress`)} className="w-7 h-7 rounded-lg bg-[var(--ff-primary-soft)] hover:bg-[var(--ff-primary-soft)] transition-colors flex items-center justify-center" aria-label="Progress">
                              <BarChart3 className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                            </button>
                          )}
                          <button
                            onClick={() => handlePublishToggle(course)}
                            className={`w-7 h-7 rounded-lg transition-colors flex items-center justify-center ${
                              isPublished
                                ? 'bg-[var(--ff-warning-soft)] hover:bg-[var(--ff-warning-soft)]'
                                : 'bg-[var(--ff-profit-soft)] hover:bg-[var(--ff-profit-soft)]'
                            }`}
                            aria-label={isPublished ? 'Unpublish' : 'Publish'}
                          >
                            {isPublished
                              ? <Archive className="w-3.5 h-3.5 text-[var(--ff-star)]" />
                              : <Send className="w-3.5 h-3.5 text-[var(--ff-profit)]" />}
                          </button>
                          {!isMarketing && (
                            <button onClick={() => handleDelete(course)} className="w-7 h-7 rounded-lg bg-[var(--ff-loss-soft)] hover:bg-[var(--ff-loss-soft)] transition-colors flex items-center justify-center" aria-label="Delete">
                              <Trash className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!showSkeleton && total > PAGE_SIZE && (
            <div className="px-5 pt-2 flex items-center justify-between">
              <p className="text-xs text-[var(--ff-text-2)]">
                Showing {skip + 1}-{Math.min(skip + PAGE_SIZE, total)} of {total}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={skip <= 0 || isLoading}
                  onClick={() => fetchCourses(Math.max(0, skip - PAGE_SIZE))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  Prev
                </button>
                <span className="text-xs text-[var(--ff-text-2)]">{Math.floor(skip / PAGE_SIZE) + 1} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
                <button
                  type="button"
                  disabled={skip + PAGE_SIZE >= total || isLoading}
                  onClick={() => fetchCourses(skip + PAGE_SIZE)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--ff-border)] text-xs text-[var(--ff-text-2)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
