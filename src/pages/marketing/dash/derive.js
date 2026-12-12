/**
 * The marketing dashboard's figures, worked out once from the page's two reads
 * (GET /course-dashboard and GET /course-dashboard/videos).
 */

const CHECKS = [
  ['Lessons', /no lessons/i],
  ['Videos', /failed/i],
  ['Cover', /cover/i],
  ['Description', /description/i],
  ['Stores', /app store|google play/i],
];

// `videosError`: the uploads read failed; the Uploads tile says so and offers a retry.
export function derive(m, videos, videosError = false) {
  const d = m.raw;
  const attention = d.attention || [];
  const issuesOf = Object.fromEntries(attention.map((a) => [a.id, a.issues || []]));
  const courses = m.courses.map((c) => {
    const issues = issuesOf[c.id] || [];
    return {
      ...c,
      issues,
      live: c.state === 'published',
      finish: c.enrolments ? Math.round((c.completed / c.enrolments) * 100) : null,
      // What a complete course has; a check fails when one of the course's issues names it.
      checks: CHECKS.map(([label, re]) => ({ label, ok: !issues.some((i) => re.test(i)) })),
    };
  });
  const draft = courses.filter((c) => !c.live);
  const fix = courses.filter((c) => c.live && c.issues.length);
  const done = courses.filter((c) => c.live && !c.issues.length);

  const st = videos?.status || {};
  const hls = videos?.hls || {};
  const total = videos?.totals?.withVideo || 0;
  // One state per lesson video, so the rows add up to the total.
  const rows = [
    { label: 'Ready', n: st.ready || 0, color: 'var(--ff-primary)' },
    { label: 'Served as uploaded', n: st.skipped || 0, color: '#7FA7D4' },
    { label: 'Processing', n: (st.processing || 0) + (st.pending || 0), color: '#B38400' },
    { label: 'Upload failed', n: st.failed || 0, color: 'var(--ff-loss)' },
  ];

  return {
    courses,
    attention,
    draft,
    fix,
    done,
    // Counted over the whole catalogue: `courses` holds only the most-enrolled ten.
    fixCount: attention.filter((a) => a.state === 'published').length,
    doneCount: Math.max(0, (m.catalogue.published || 0) - attention.filter((a) => a.state === 'published').length),
    live: m.catalogue.published || 0,
    drafts: m.catalogue.draft || 0,
    totalCourses: m.catalogue.total ?? courses.length,
    enrolNow: m.enrol.now,
    // The previous window of the same length, for the change shown beside the 30-day figure.
    enrolWas: m.enrol.was,
    enrolDays: m.days,
    enrolAll: m.enrol.total,
    rating: m.ratings.average != null ? `${Number(m.ratings.average).toFixed(1)} / 5` : 'No reviews',
    uploads: {
      error: videosError && !videos,
      loaded: Boolean(videos),
      total,
      rows,
      sum: Math.max(1, rows.reduce((n, r) => n + r.n, 0)),
      streaming: total ? Math.round(((hls.ready || 0) / total) * 100) : 0,
      streamFailed: hls.failed || 0,
    },
  };
}
