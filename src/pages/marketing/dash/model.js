import { useEffect, useMemo, useState } from 'react';
import { api } from '@/api/axios';
import { useCachedState } from '@/lib/pageCache';

/**
 * The data behind the marketing dashboard. One request, GET /course-dashboard?days=, the same one the current dashboard makes: no revenue and
 * no learner names, by design.
 */

export const WINDOWS = [
  { key: 7, label: '7 days' },
  { key: 30, label: '30 days' },
  { key: 90, label: '90 days' },
];

export function useMarketingData(days) {
  const [data, setData] = useCachedState(`marketing-dashboard:${days}`, null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(false);
    api.get('/course-dashboard', { params: { days } })
      .then((r) => { if (alive) setData(r); })
      .catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [days, tick, setData]);
  const m = useMemo(() => (data ? build(data, days) : null), [data, days]);
  // `tries` counts retries, so the error picture plays again after a failed one.
  return { m, error: error && !m, stale: error && Boolean(m), reload: () => setTick((t) => t + 1), tries: tick };
}

function build(d, days) {
  const now = d.enrolments?.inWindow || 0;
  const was = d.enrolments?.previousWindow || 0;
  return {
    days,
    catalogue: d.catalogue || {},
    ratings: d.ratings || {},
    enrol: {
      now,
      was,
      total: d.enrolments?.total || 0,
      completed: d.enrolments?.completed || 0,
      change: was ? ((now - was) / was) * 100 : now ? Infinity : null,
    },
    courses: d.topCourses || [],
    // The response as it came, for the headline cards and the lists.
    raw: d,
  };
}
