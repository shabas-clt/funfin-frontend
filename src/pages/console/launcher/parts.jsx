import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CountUp, Rise, stagger } from '@/components/console/motion';
import { C, Change, KpiArt, cx } from '@/pages/admin/analytics/kit';
import TeamArt, { hasTeamArt } from './TeamArt';

/**
 * Pieces the twenty launcher trial designs share: greeting, figure pills, team icon, figure,
 * sparkline and the tile link. Colours are DESIGN.md roles (--ff-*); one sapphire accent.
 */

export const ink1 = 'text-[var(--ff-text-1)]';
export const ink2 = 'text-[var(--ff-text-2)]';
export const ink3 = 'text-[var(--ff-text-3)]';
export { cx, Rise };

export const Stagger = ({ className, children }) => (
  <motion.div variants={stagger} initial="hidden" animate="show" className={className}>{children}</motion.div>
);

export function Greeting({ c, align = 'center', className }) {
  return (
    <div className={cx(align === 'center' ? 'text-center' : 'text-left', className)}>
      <h1 className={cx('text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]', ink1)}>{c.greeting}, {c.firstName}</h1>
      <p className={cx('mt-2 text-[14px] sm:text-[15px]', ink2)}>
        <span className={cx('font-medium', ink1)}>{c.roleLabel}</span>
        <span className="mx-2 opacity-40">/</span>{c.dateText}
      </p>
    </div>
  );
}

export function Pills({ c, align = 'center', className }) {
  return (
    <div className={cx('flex flex-wrap gap-2', align === 'center' ? 'justify-center' : 'justify-start', className)}>
      {c.kpis.map((k) => (
        <Link key={k.key} to={k.to} state={{ department: k.dept }} className="ff-card rounded-lg px-3.5 py-2 text-[13px] transition-colors hover:border-[var(--ff-primary)]">
          <span className={ink2}>{k.label}</span>{' '}
          <b className={cx('ml-1 font-bold tracking-tight tabular-nums', ink1)}><CountUp value={k.value} format={k.format} /></b>
          {k.change && <Change {...k.change} format={k.format} className="ml-1.5 text-[11.5px]" />}
        </Link>
      ))}
    </div>
  );
}

const ICON = {
  sm: ['h-9 w-9 rounded-lg', 'h-[18px] w-[18px]'],
  md: ['h-11 w-11 rounded-lg', 'h-5 w-5'],
  lg: ['h-14 w-14 rounded-xl', 'h-7 w-7'],
  xl: ['h-16 w-16 rounded-xl', 'h-8 w-8'],
};
// Medium and large team marks are the team's animated picture; small ones stay an outlined icon.
const ART_W = { md: 68, lg: 104, xl: 132 };
export function TeamIcon({ t, size = 'md', solid = false, className, art = true }) {
  if (art && ART_W[size] && hasTeamArt(t.id)) return <TeamArt id={t.id} width={ART_W[size]} />;
  const [box, glyph] = ICON[size];
  return (
    <span className={cx('flex shrink-0 items-center justify-center border', box, solid ? 'border-transparent bg-[var(--ff-primary)] text-white' : 'border-[var(--ff-border)] bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]', className)}>
      <t.icon className={glyph} strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}

/** A figure; with `change` ({ by, pct, vs }) it is followed by its change against the previous period. */
export const Fig = ({ value, format, className, change }) => {
  const n = <span className={cx('font-bold leading-none tracking-tight tabular-nums', ink1, className)}><CountUp value={value} format={format} /></span>;
  if (!change) return n;
  return <span className="inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">{n}<Change {...change} format={format} className="text-[11.5px]" /></span>;
};

/** A team's (or figure's) 30-day series as a small area line. Nothing when there is no series. */
export function Spark({ series, h = 36, id, color }) {
  if (!series || series.length < 2) return null;
  return <KpiArt kind="area" series={series} color={color || C.sapphire} h={h} id={`ln-${id}`} />;
}

/** The whole tile is the link into the team. */
export function TileLink({ t, className, children, plain = false }) {
  return (
    <Link to={t.to} state={{ department: t.id }} className={cx(!plain && 'ff-card ff-tile', 'block', className)}>
      {children}
    </Link>
  );
}

/** One line on what each team does, shown under the team's name on its tile. */
export const TEAM_LINE = {
  management: 'How FunFin is performing, and who works here.',
  superadmin: 'Staff, payments and every page in the console.',
  admin: 'Courses, learners and the day-to-day running.',
  it: 'Staff access, testers, market data and the simulator.',
  marketing: 'The catalogue, campaigns, coupons and referrals.',
  'marketing-team': 'The catalogue: what is live and how learners respond.',
  teaching: 'Your courses and the lessons inside them.',
};

export const pagesText = (t) => `${t.items.length} ${t.items.length === 1 ? 'page' : 'pages'}`;

/** Tiles that wrap and centre, so 3 teams (an admin) sit as neatly as 5 (a super admin). */
export function Wrap({ className, children }) {
  return <Stagger className={cx('flex flex-wrap justify-center', className)}>{children}</Stagger>;
}
