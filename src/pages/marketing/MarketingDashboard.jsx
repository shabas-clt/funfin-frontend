import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useCachedState } from '@/lib/pageCache';
import { api } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { panelBasePath } from '@/lib/panel';
import { ROLE_LABELS } from '@/constants/departments';
import VideoLibrary from './VideoLibrary';
import { useMarketingData } from './dash/model';
import { Glass } from './dash/Glass';
import { derive } from './dash/derive';

/**
 * The marketing dashboard: how the course catalogue and learners are doing. Shown to marketing at
 * /marketing/dashboard and to admins at /admin/course-insights. One request, GET /course-dashboard:
 * no revenue and no learner names, by design.
 *
 * Two views: Overview (dash/Glass.jsx: the catalogue, what to fix and the uploads) and Video library
 * (VideoLibrary.jsx). Marketing's job is putting recorded courses up, so the overview stays short.
 */

// The page's two views; Video library is the full detail behind the Uploads tile.
const VIEWS = [
  { key: 'overview', label: 'Overview' },
  { key: 'videos', label: 'Video library' },
];
// "New" enrolments are counted over the last 30 days.
const DAYS = 30;

// What an empty catalogue looks like, for `?state=empty`.
const EMPTY = {
  days: DAYS, catalogue: { total: 0, published: 0, draft: 0, lessons: 0, hours: 0 }, ratings: { average: null, count: 0 },
  enrol: { now: 0, was: 0, total: 0, completed: 0, change: null }, courses: [],
  raw: { attention: [], recentReviews: [], timeseries: [] },
};
const EMPTY_VIDEOS = { totals: { withVideo: 0 }, status: {}, hls: {} };
// Three courses, none published, for `?state=drafts`.
const DRAFT_TITLES = ['Candlestick Patterns Masterclass', 'Options Trading for Beginners', 'Risk Management Essentials'];
const DRAFTS = {
  ...EMPTY,
  catalogue: { total: 3, published: 0, draft: 3, lessons: 12, hours: 2.5 },
  courses: DRAFT_TITLES.map((title, i) => ({ id: `draft-${i}`, title, photo: null, state: 'draft', lessons: 4, enrolments: 0, newEnrolments: 0, completed: 0, reviewCount: 0, averageRating: null })),
  raw: { ...EMPTY.raw, attention: [{ id: 'draft-2', title: DRAFT_TITLES[2], state: 'draft', issues: ['No cover photo', 'No description'] }] },
};

export default function MarketingDashboard() {
  const navigate = useNavigate();
  const { admin } = useAuth();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'videos' ? 'videos' : 'overview';
  const setView = (k) => setParams((p) => { if (k === 'overview') p.delete('view'); else p.set('view', k); return p; }, { replace: true });
  // `?state=loading|empty|error|uploads-error` pins a state so it can be looked at.
  // On the Video library view, loading / empty / error pin that view's state instead.
  const force = ['loading', 'empty', 'error', 'uploads-error', 'drafts', 'no-videos'].includes(params.get('state')) ? params.get('state') : null;
  const libraryForce = view === 'videos' && ['loading', 'empty', 'error'].includes(force) ? force : null;
  const pageForce = libraryForce ? null : force;
  const { m: live, error: liveError, stale, reload, tries } = useMarketingData(DAYS);
  const [videos, setVideos] = useCachedState('marketing-dashboard:videos', null);
  const [videosError, setVideosError] = useState(false);
  const [videosTick, setVideosTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setVideosError(false);
    api.get('/course-dashboard/videos').then((r) => { if (alive) setVideos(r); }).catch(() => { if (alive) setVideosError(true); });
    return () => { alive = false; };
  }, [setVideos, videosTick]);
  const m = pageForce === 'empty' ? EMPTY : pageForce === 'drafts' ? DRAFTS : pageForce === 'loading' || pageForce === 'error' ? null : live;
  const state = pageForce === 'loading' ? 'loading' : pageForce === 'error' || (!m && liveError) ? 'error' : !m ? 'loading' : 'ready';
  // Course links stay inside whichever panel the page is open in.
  const base = panelBasePath(useLocation().pathname);
  const openCourse = useCallback((id) => navigate(`${base}/courses/${id}/edit`), [navigate, base]);
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (admin?.fullName || '').trim().split(/\s+/)[0] || 'there';
  const role = ROLE_LABELS[admin?.role] || 'Marketing';
  const when = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  const x = useMemo(() => {
    if (!m) return null;
    if (pageForce === 'empty' || pageForce === 'drafts' || pageForce === 'no-videos') return derive(m, EMPTY_VIDEOS);
    if (pageForce === 'uploads-error') return derive(m, null, true);
    return derive(m, videos, videosError);
  }, [m, videos, videosError, pageForce]);

  return (
    <Glass
      x={x}
      m={m}
      state={state}
      onRetry={reload}
      top={{ greeting, firstName, meta: `${role} · ${when} · ${time}`, view, setView, views: VIEWS, tries, stale: !pageForce && stale, onRetry: reload }}
      act={{ onOpen: openCourse, onNew: () => navigate(`${base}/courses/new`), onCourses: () => navigate(`${base}/courses`), onLibrary: () => setView('videos'), onDrafts: () => navigate(`${base}/courses?tab=draft`), onRetryUploads: () => setVideosTick((t) => t + 1) }}
      library={<VideoLibrary onOpenCourse={openCourse} onNew={() => navigate(`${base}/courses/new`)} force={libraryForce} />}
    />
  );
}
