import { motion } from 'framer-motion';
import { CountUp, InView, Rise, stagger, useReveal } from '@/components/console/motion';
import { C, Change, KpiArt, cx } from '../../analytics/kit';

/**
 * Small pieces the By module trial designs share: a figure's label, number, context line, graph
 * and share bar, a panel box in three looks, and the grid helpers that keep rows full on every
 * screen width. Spacing follows the console's scale: 4 label-to-figure, 8 inside a card, 12
 * between cards, 16 card padding, 24 between sections.
 */

export const ink1 = 'text-[var(--ff-text-1)]';
export const ink2 = 'text-[var(--ff-text-2)]';
export const ink3 = 'text-[var(--ff-text-3)]';

const FIG = {
  xs: 'text-[20px] sm:text-[22px]',
  sm: 'text-[24px] sm:text-[26px]',
  md: 'text-[26px] sm:text-[30px] xl:text-[32px]',
  lg: 'text-[30px] sm:text-[36px]',
  xl: 'text-[36px] sm:text-[44px] xl:text-[52px]',
};

export function Label({ k, className, icon = true }) {
  const Icon = k.icon;
  return (
    <span className={cx('flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase leading-4 tracking-wider', ink2, className)}>
      {icon && Icon && <Icon className="h-4 w-4 shrink-0 text-[var(--ff-link)]" strokeWidth={1.8} aria-hidden="true" />}
      <span className="min-w-0">{k.label}</span>
    </span>
  );
}

export function Figure({ k, size = 'md', className }) {
  return (
    <p className={cx('break-words font-bold leading-none tracking-tight tabular-nums', FIG[size], k.tone || ink1, className)}>
      <CountUp value={k.value} format={k.format} />
    </p>
  );
}

export const Sub = ({ k, className }) => (k.sub ? <p className={cx('text-[12px] leading-4', ink2, className)}>{k.sub}</p> : null);

// The change against the previous period: the percentage, and the difference when the figure has one.
export const KDelta = ({ k }) => <Change pct={k.delta} by={k.deltaBy} format={k.format} vs={k.deltaVs} />;

/** The figure's own graph: its daily series, else its rating ring. Null when it has neither. */
export function Art({ k, h = 44, ring = 56 }) {
  if (k.series?.length) return <KpiArt kind={k.seriesKind || 'area'} series={k.series} color={C.sapphire} h={h} id={`bm-${k.id}`} />;
  if (k.pct != null) return <KpiArt kind="ring" pct={k.pct} color={C.sapphire} h={ring} id={`bm-${k.id}`} />;
  return null;
}
export const hasArt = (k) => !!k.series?.length || k.pct != null;

/** A thin bar for "this is n% of its group", with the percentage written beside it. */
export function ShareBar({ k, className }) {
  const reveal = useReveal(1000, 200);
  if (k.share == null) return null;
  return (
    <div className={cx('w-full', className)}>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-[11px] font-medium">
        <span className={ink3}>{k.shareLabel}</span>
        <span className={cx('tabular-nums', ink2)}>{Math.round(k.share * 100)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ff-sunken)]">
        <div className="h-full rounded-full" style={{ width: `${k.share * 100 * reveal}%`, background: k.shareColor || C.sapphire }} />
      </div>
    </div>
  );
}

/** Whatever the figure can show beneath it: graph, else share bar, else nothing. */
export function Extra({ k, h, ring }) {
  if (hasArt(k)) return <Art k={k} h={h} ring={ring} />;
  if (k.share != null) return <ShareBar k={k} />;
  return null;
}

/** A report panel. look: 'tint' (tinted title bar), 'plain' (title, no bar), 'outline' (no shadow). */
export function Box({ p, look = 'tint', className, pad = 'p-4' }) {
  const head = look === 'tint'
    ? 'border-b border-[var(--ff-divider)] bg-[var(--ff-panel-head)] px-4 py-2.5'
    : 'px-4 pt-4';
  return (
    <section className={cx('flex min-w-0 flex-col overflow-hidden rounded-2xl', look === 'outline' ? 'border border-[var(--ff-border)] bg-[var(--ff-surface)]' : 'ff-card', className)}>
      <header className={cx('flex items-start justify-between gap-3', head)}>
        <div className="min-w-0">
          <h3 className={cx('truncate font-semibold tracking-tight', look === 'tint' ? 'text-[13px]' : 'text-[14px]', ink1)}>{p.title}</h3>
          {p.sub && <p className={cx('mt-0.5 truncate text-[11.5px] font-medium', ink2)}>{p.sub}</p>}
        </div>
        {p.action && <div className="shrink-0 pt-px">{p.action}</div>}
      </header>
      <div className={cx('flex min-w-0 flex-1 flex-col', pad, p.center && 'justify-center')}>
        <InView minHeight={p.minHeight ?? 180} className="w-full">{p.node}</InView>
      </div>
    </section>
  );
}

/** Children rise in one after another. */
export const Stagger = ({ className, children }) => (
  <motion.div variants={stagger} initial="hidden" animate="show" className={className}>{children}</motion.div>
);
export { Rise };

/**
 * Grid classes for n cards, so a row is never left half empty: 3 sit as 3, 4 as 2 then 4,
 * 5 and more as 2 then 3 then 4. Phones get two columns from `phone2`, else one.
 */
export function cols(n, { phone2 = false, max = 4 } = {}) {
  const base = phone2 ? 'grid-cols-2' : 'grid-cols-1';
  if (n <= 1) return base;
  if (n === 2) return `${base} sm:grid-cols-2`;
  if (n === 3) return `${base} sm:grid-cols-3`;
  if (n === 4 || max === 4) return `${base} sm:grid-cols-2 xl:grid-cols-4`;
  return `${base} sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4`;
}

/** 12-column spans for a panel by its size, at the width where side by side starts to fit. */
export const panelSpan = (p, { wide = 'lg:col-span-7 xl:col-span-8', narrow = 'lg:col-span-5 xl:col-span-4' } = {}) => (
  p.size === 'full' ? 'lg:col-span-12' : p.size === 'wide' ? wide : narrow
);

/** The panels in a 12-column grid, wide and narrow sharing a row. */
export function Panels({ panels, look, gap = 'gap-3', wide, narrow }) {
  if (!panels.length) return null;
  return (
    <Stagger className={cx('grid grid-cols-1 lg:grid-cols-12', gap)}>
      {panels.map((p) => (
        <Rise key={p.id} className={cx('flex', panelSpan(p, { wide, narrow }))}><Box p={p} look={look} className="w-full" /></Rise>
      ))}
    </Stagger>
  );
}

/** An 11 px uppercase heading with a hairline running to the right edge. */
export function SectionTitle({ children, aside }) {
  return (
    <div className="flex items-center gap-3">
      <h2 className={cx('shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em]', ink2)}>{children}</h2>
      <span className="h-px flex-1 bg-[var(--ff-divider)]" />
      {aside && <span className={cx('shrink-0 text-[11px] font-medium', ink3)}>{aside}</span>}
    </div>
  );
}
