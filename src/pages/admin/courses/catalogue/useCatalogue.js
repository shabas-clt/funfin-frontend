import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { toast } from 'react-toastify';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';
import { formatInr, formatUsd, parseServerDate } from '@/lib/format';
import { panelBasePath } from '@/lib/panel';

/**
 * The data and actions behind the Courses page (CourseList.jsx). One read, GET /courses?limit=200: the whole catalogue with live counts, issues, enrolments and
 * rating (backend app/services/course_listing.py). Tabs, search and sort then happen here, so
 * switching them is instant. A catalogue past 200 courses would need the paged list again.
 */

const CHECKS = [
  ['Lessons', /no lessons/i],
  ['Videos', /failed|processing/i],
  ['Cover', /cover/i],
  ['Description', /description/i],
  ['Stores', /app store|google play/i],
];

export const TABS = [
  { key: 'all', label: 'All' },
  { key: 'fix', label: 'Needs a fix' },
  { key: 'done', label: 'Complete' },
  { key: 'draft', label: 'Draft' },
];

// The three tiers a course is made for (Course.level on the backend).
export const LEVELS = [
  { key: 'beginner', label: 'Beginner', short: 'Beg', color: '#079982' },
  { key: 'intermediate', label: 'Intermediate', short: 'Int', color: '#B38400' },
  { key: 'advanced', label: 'Advanced', short: 'Adv', color: '#005494' },
];


export const SORTS = [
  { key: 'new', label: 'Newest', by: (c) => c.createdMs },
  { key: 'enrolled', label: 'Most enrolled', by: (c) => c.enrolments },
  { key: 'fixes', label: 'Most to fix', by: (c) => c.issues.length },
  { key: 'title', label: 'A to Z', by: (c) => c.title.toLowerCase(), asc: true },
];

const initials = (title = '') => title.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

function shape(c) {
  const live = (c.state || (c.isPublished ? 'published' : 'draft')) === 'published';
  const issues = c.issues || [];
  const created = parseServerDate(c.createdAt);
  return {
    id: c.id,
    title: c.title || 'Untitled course',
    initials: initials(c.title),
    photo: c.photo || null,
    live,
    // draft: not published. fix: live with something missing. done: live and complete.
    status: !live ? 'draft' : issues.length ? 'fix' : 'done',
    issues,
    checks: CHECKS.map(([label, re]) => ({ label, ok: !issues.some((i) => re.test(i)) })),
    modules: c.moduleCount ?? 0,
    lessons: c.videoCount ?? 0,
    enrolments: c.enrolments ?? 0,
    completed: c.completed ?? 0,
    finish: c.enrolments ? Math.round(((c.completed ?? 0) / c.enrolments) * 100) : null,
    rating: c.averageRating ?? null,
    reviews: c.reviewCount ?? 0,
    price: c.priceUsd != null ? (Number(c.priceUsd) === 0 ? 'Free' : formatUsd(c.priceUsd)) : formatInr(c.priceInr),
    priceSub: c.priceUsd != null && Number(c.priceUsd) > 0 ? formatInr(c.priceInr) : '',
    created,
    createdMs: created ? created.getTime() : 0,
    level: LEVELS.some((l) => l.key === c.level) ? c.level : 'beginner',
    tags: c.tags || [],
  };
}

// `force` ('loading' | 'empty' | 'error') pins a state so it can be looked at (`?state=` on the page).
export function useCatalogue(force = null) {
  const navigate = useNavigate();
  const base = panelBasePath(useLocation().pathname);
  // Marketing uploads, edits and publishes; it does not see learner progress or delete courses.
  const isMarketing = base === '/marketing';
  // A mentor's page is "My courses": only the courses they created, the only ones they may change.
  const isMentor = base === '/mentor';
  const [raw, setRaw] = useCachedState(`courses:${base}`, null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  const [tab, setTab] = useCachedState(`courses:${base}:tab`, 'all');
  const [q, setQ] = useCachedState(`courses:${base}:q`, '');
  const [sort, setSort] = useCachedState(`courses:${base}:sort`, 'new');

  useEffect(() => {
    let alive = true;
    setError(false);
    api.get('/courses', { params: { limit: 200, skip: 0, ...(isMentor ? { mine: true } : {}) } })
      .then((r) => { if (alive) setRaw(r.courses || []); })
      .catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [tick, setRaw, isMentor]);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  const all = useMemo(() => (force === 'empty' ? [] : (raw || []).map(shape)), [raw, force]);
  const counts = useMemo(() => ({
    all: all.length,
    fix: all.filter((c) => c.status === 'fix').length,
    done: all.filter((c) => c.status === 'done').length,
    draft: all.filter((c) => c.status === 'draft').length,
  }), [all]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const s = SORTS.find((x) => x.key === sort) || SORTS[0];
    return all
      .filter((c) => tab === 'all' || c.status === tab)
      .filter((c) => !needle || c.title.toLowerCase().includes(needle))
      .sort((a, b) => {
        const x = s.by(a);
        const y = s.by(b);
        return (x > y ? 1 : x < y ? -1 : 0) * (s.asc ? 1 : -1);
      });
  }, [all, tab, q, sort]);

  const toggle = async (c) => {
    const ok = await Swal.fire({
      title: `${c.live ? 'Unpublish' : 'Publish'} "${c.title}"?`,
      text: c.live ? 'Students will no longer see this course.' : 'Students will be able to see and purchase this course.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: c.live ? 'Unpublish' : 'Publish',
      confirmButtonColor: 'var(--ff-primary)',
    });
    if (!ok.isConfirmed) return;
    try {
      await api.post(`/courses/${c.id}/${c.live ? 'unpublish' : 'publish'}`);
      toast.success(c.live ? 'Course moved to draft' : 'Course published');
      reload();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update state');
    }
  };
  const remove = async (c) => {
    const ok = await Swal.fire({
      title: `Delete "${c.title}"?`,
      text: 'This removes the course, all its modules, and videos. This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-loss-fill)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Delete',
    });
    if (!ok.isConfirmed) return;
    try {
      await api.delete(`/courses/${c.id}`);
      toast.success('Course deleted');
      reload();
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to delete course');
    }
  };

  return {
    loading: force === 'loading' || (!force && raw == null && !error),
    error: force === 'error' || (!force && error && raw == null),
    // A refresh failed while the last list is still on screen.
    stale: !force && error && raw != null,
    reload,
    // Counts the attempts, so the error picture plays again after a failed retry.
    tries: tick,
    all,
    rows,
    counts,
    tab, setTab, q, setQ, sort, setSort,
    act: {
      open: (c) => navigate(`${base}/courses/${c.id}/edit`),
      create: () => navigate(`${base}/courses/new`),
      toggle,
      // Not offered to marketing: the backend refuses both for that role.
      progress: isMarketing ? null : (c) => navigate(`${base}/courses/${c.id}/progress`),
      remove: isMarketing ? null : remove,
    },
  };
}
