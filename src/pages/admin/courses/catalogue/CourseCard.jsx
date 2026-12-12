import { useState } from 'react';
import { ImagePlus, PlayCircle, Star } from 'lucide-react';
import { cx, num } from '../../analytics/kit';
import { LEVELS } from './useCatalogue';
import { Actions, Status, ink1, ink2, ink3 } from './parts';

/** The cover size the app and this card are drawn for: 16:9, as the app's course pages show it. */
export const COVER_HINT = '1280 × 720';

/**
 * One course in the Grid view, drawn like a course on a video platform: a 16:9 cover that fills
 * the top edge to edge with only the lesson count laid over its corner (covers often carry their own
 * title, so nothing else sits on them), then the title, rating and price, and along the foot the
 * course's state (Complete, N to fix or Draft) and its actions.
 *
 * A course without a cover (or whose cover fails to load) gets a panel in its level's colour that
 * says which picture to add, so the gap reads as a task rather than a broken image.
 */
export function CourseCard({ c, act }) {
  const [broken, setBroken] = useState(false);
  const level = LEVELS.find((l) => l.key === c.level) || LEVELS[0];
  const photo = c.photo && !broken;
  return (
    <article className="group/card w-[300px] shrink-0 snap-start overflow-hidden rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[var(--ff-primary)] hover:shadow-[0_14px_32px_-18px_rgba(0,0,0,0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <button type="button" onClick={() => act.open(c)} aria-label={`Open ${c.title}`} className="relative block aspect-video w-full overflow-hidden bg-[var(--ff-sunken)] text-left">
        {photo ? (
          <>
            <img src={c.photo} alt="" loading="lazy" onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/card:scale-[1.03] motion-reduce:transition-none" />
            {/* A shade along the foot keeps the badges readable on a bright cover. */}
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/50 to-transparent" />
          </>
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${level.color} 20%, var(--ff-surface)), color-mix(in srgb, var(--ff-primary) 8%, var(--ff-surface)))` }}>
            <span className="text-[32px] font-bold leading-none tracking-tight" style={{ color: level.color }}>{c.initials}</span>
            <span className={cx('inline-flex items-center gap-1 text-[12px] font-medium', ink2)}><ImagePlus className="h-3.5 w-3.5" />Add a {COVER_HINT} cover</span>
          </span>
        )}
        <span className={cx('absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium tabular-nums backdrop-blur-md', photo ? 'bg-black/60 text-white' : 'bg-[var(--ff-surface)]/85 text-[var(--ff-text-1)]')}>
          <PlayCircle className="h-3.5 w-3.5" />{num(c.lessons)} lesson{c.lessons === 1 ? '' : 's'}
        </span>
      </button>

      <div className="flex flex-col gap-2 p-4">
        <h3 title={c.title} className={cx('line-clamp-2 min-h-[44px] text-[16px] font-semibold leading-[22px]', ink1)}>
          <button type="button" onClick={() => act.open(c)} className="text-left hover:text-[var(--ff-link)]">{c.title}</button>
        </h3>
        <p className={cx('text-[12px]', ink2)}>{num(c.enrolments)} enrolled · {num(c.modules)} module{c.modules === 1 ? '' : 's'}</p>
        <div className="flex items-center justify-between gap-3">
          {c.rating != null && c.reviews > 0 ? (
            <span className={cx('inline-flex items-center gap-1 text-[12px]', ink2)}>
              <Star className="h-3.5 w-3.5 fill-[#F5B800] text-[#F5B800]" aria-hidden />
              <span className={cx('font-semibold tabular-nums', ink1)}>{Number(c.rating).toFixed(1)}</span>
              <span className="tabular-nums">({num(c.reviews)})</span>
            </span>
          ) : <span className={cx('text-[12px]', ink3)}>No reviews yet</span>}
          <span className={cx('text-[16px] font-semibold tabular-nums', ink1)}>{c.price}</span>
        </div>
        <div className="mt-1 flex items-center justify-between border-t border-[var(--ff-divider)] pt-3">
          <Status c={c} />
          <Actions c={c} act={act} quiet />
        </div>
      </div>
    </article>
  );
}
