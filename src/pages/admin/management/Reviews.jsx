import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Search, Star } from 'lucide-react';
import { api } from '@/api/axios';
import { parseServerDate } from '@/lib/format';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { CountUp, Rise, stagger, useReveal } from '@/components/console/motion';
import { PageHeader, C, Panel, cx, num } from '../analytics/kit';
import { StatePanel, ErrorState } from '@/components/console/StatePanel';

/**
 * Management → Reviews: every lesson review learners have left, newest first. The average and how
 * many of each star are counted over all reviews; click a star row to see only those, or search the
 * comments. GET /management/reviews.
 */

const PAGE = 20;

const when = (v) => parseServerDate(v)?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) || '';

function Stars({ value, size = 'h-3.5 w-3.5' }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cx(size, i <= Math.round(value) ? 'fill-[var(--ff-star)] text-[var(--ff-star)]' : 'text-[var(--ff-border-strong)]')} />
      ))}
    </span>
  );
}

function Distribution({ distribution, count, active, onPick }) {
  const reveal = useReveal(1000, 100);
  const max = Math.max(1, ...Object.values(distribution));
  return (
    <ul className="space-y-2">
      {[5, 4, 3, 2, 1].map((star) => {
        const n = distribution[String(star)] || 0;
        return (
          <li key={star}>
            <button
              type="button"
              onClick={() => onPick(active === star ? null : star)}
              className={cx('flex w-full items-center gap-3 min-h-8 rounded-lg px-2 py-1 text-left transition-colors', active === star ? 'bg-[var(--ff-primary-soft)]' : 'hover:bg-[var(--ff-hover)]')}
            >
              <span className="w-8 shrink-0 text-[12px] font-medium text-[var(--ff-text-2)]">{star} ★</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--ff-primary-soft)]">
                <span className="block h-full rounded-full" style={{ width: `${(n / max) * 100 * reveal}%`, background: C.sapphire }} />
              </span>
              <span className="w-16 shrink-0 text-right text-[12px] tabular-nums text-[var(--ff-text-2)]">
                {num(n)}{count ? ` · ${((n / count) * 100).toFixed(0)}%` : ''}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function Reviews() {
  const [rating, setRating] = useState(null);
  const [q, setQ] = useState('');
  const query = useDebouncedValue(q, 300);
  const [skip, setSkip] = useState(0);
  const [data, setData] = useState(null);
  // A failed load shows an error in the list (the list on screen no longer matches the filters);
  // the overall figures above it keep their last values.
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tries, setTries] = useState(0);

  useEffect(() => { setSkip(0); }, [rating, query]);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setLoading(true);
    api.get('/management/reviews', { params: { skip, limit: PAGE, rating: rating ?? undefined, q: query || undefined } })
      .then((res) => {
        if (!alive) return;
        // A page left empty (fewer reviews than before): show the last page that has some.
        const lastPage = res.total > 0 ? Math.floor((res.total - 1) / PAGE) * PAGE : 0;
        if (!res.reviews?.length && skip > 0 && lastPage < skip) {
          setSkip(lastPage);
          return;
        }
        setData(res);
      })
      .catch(() => { if (alive) setFailed(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [skip, rating, query, tries]);

  const retry = () => setTries((t) => t + 1);
  const filtered = Boolean(rating || query);
  const resetAllFilters = () => {
    setQ('');
    setRating(null);
  };

  const total = data?.total ?? 0;

  return (
    <div className="w-full space-y-3 pb-6 pt-1">
      <PageHeader title="Reviews" icon={Star} description={<>What learners say about each lesson, newest first.</>} />

      <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Rise className="xl:col-span-4">
          <div className="ff-card flex h-full flex-col justify-center rounded-2xl p-5">
            <p className="text-[12px] font-medium text-[var(--ff-text-2)]">Average lesson rating</p>
            <p className="mt-2 text-[44px] font-semibold leading-none tabular-nums text-[var(--ff-text-1)]">
              {data?.average != null ? <CountUp value={data.average} format={(v) => v.toFixed(1)} /> : '—'}
              <span className="ml-1 text-[18px] font-medium text-[var(--ff-text-3)]">/ 5</span>
            </p>
            <div className="mt-3"><Stars value={data?.average || 0} size="h-5 w-5" /></div>
            <p className="mt-2 text-[12.5px] text-[var(--ff-text-2)]">{num(data?.count)} reviews in total</p>
          </div>
        </Rise>
        <Rise className="xl:col-span-8">
          <Panel className="h-full" title="How learners rate lessons" sub={rating ? `Showing ${rating}-star reviews · click again to show all` : 'Click a row to see only those reviews'} minHeight={150}>
            {data ? <Distribution distribution={data.distribution} count={data.count} active={rating} onPick={setRating} /> : <div className="h-[150px]" />}
          </Panel>
        </Rise>
      </motion.div>

      <Panel
        title="All reviews"
        sub={data ? `${num(total)} ${rating ? `${rating}-star ` : ''}review${total === 1 ? '' : 's'}${query ? ` matching “${query}”` : ''}` : 'Loading'}
        action={(
          <label className="relative block w-[220px]">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ff-text-3)]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search comments"
              className="h-9 w-full rounded-lg border border-[var(--ff-border)] bg-transparent pl-8 pr-3 text-[13px] text-[var(--ff-text-1)] outline-none focus:border-[var(--ff-focus)]"
            />
          </label>
        )}
        bodyClass="p-0"
      >
        {failed ? (
          <ErrorState what="the reviews" onRetry={retry} retrying={loading} tries={tries} />
        ) : !data ? (
          <div className="space-y-2 p-5">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-[var(--ff-sunken)]" />)}</div>
        ) : data.reviews.length === 0 && filtered ? (
          <StatePanel
            art="results"
            title="No review matches"
            text={query ? `Nothing matches “${query}”. Try another word or clear the filters.` : 'Nothing in this filter. Try another one.'}
            secondary={{ label: 'Clear filters', onClick: resetAllFilters }}
          />
        ) : data.reviews.length === 0 ? (
          <StatePanel art="box" title="No reviews yet" text="Reviews show here as learners rate lessons in the app." />
        ) : (
          <>
            <ul className={cx('divide-y divide-[var(--ff-border)] transition-opacity', loading && 'opacity-60')}>
              {data.reviews.map((r) => (
                <li key={r.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <Stars value={r.rating} />
                      <span className="text-[12.5px] font-medium text-[var(--ff-text-1)]">{r.author?.name || 'Learner'}</span>
                    </span>
                    <span className="text-[12px] text-[var(--ff-text-3)]">{when(r.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-line break-words text-[13.5px] text-[var(--ff-text-1)]">{r.comment || <span className="italic text-[var(--ff-text-3)]">No comment</span>}</p>
                  <p className="mt-1 text-[12px] text-[var(--ff-text-2)]">{r.courseTitle || 'Deleted course'}{r.lessonTitle ? ` · ${r.lessonTitle}` : ''}</p>
                </li>
              ))}
            </ul>
            {total > PAGE && (
              <div className="flex items-center justify-between border-t border-[var(--ff-border)] px-5 py-3 text-[12.5px] text-[var(--ff-text-2)]">
                <span>{skip + 1}–{Math.min(skip + PAGE, total)} of {num(total)}</span>
                <span className="flex gap-2">
                  <button type="button" disabled={skip === 0 || loading} onClick={() => setSkip((s) => Math.max(0, s - PAGE))} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ff-border)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]" aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
                  <button type="button" disabled={skip + PAGE >= total || loading} onClick={() => setSkip((s) => s + PAGE)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ff-border)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)]" aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
                </span>
              </div>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}
