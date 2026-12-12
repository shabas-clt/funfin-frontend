import { Link } from 'react-router-dom';
import { BookOpen, Check, Flag, UserPlus, Users, Wallet } from 'lucide-react';
import { Fig, cx, ink2, ink3 } from './parts';

/**
 * The day's five figures, each drawn as the thing it counts (home design "Learning curve"):
 *
 *   Learners       a student ID card: lanyard clip, header band, photo frame, barcode
 *   New sign-ups   a registration form: ruled lines, margin, a ticked box, a folded corner
 *   Revenue        a banknote: cut corners, an inner frame, a fine engraved pattern, a seal
 *
 * Kept small and quiet (72 px tall, 18 px figures) so they sit under the team cards, not over them.
 *   Enrolments     an admission ticket: a tear-off stub behind a perforation, notched top and bottom
 *   Open reports   a flag on a pole, with a swallowtail edge
 *
 * Colours are the console's roles, so they follow light and dark. Every card links to its page.
 * The wrapper's drop-shadow (.ff-carve-wrap) outlines the cut edges.
 */

const mono = "font-[ui-monospace,'SF_Mono',Menlo,Consolas,monospace]";
const base = 'ff-card ff-carve group relative flex h-full min-h-[72px] overflow-visible rounded-lg transition-[border-color] duration-200 hover:border-[var(--ff-primary)]';
// The label, then a note for the two figures the period switch does not change.
const PERIOD = { learners: 'all time', reports: 'right now' };
// Windowed figures carry no suffix: the period switch above the row says it.
const period = (k) => PERIOD[k.key] || '';
const Label = ({ k }) => (
  <span className={cx('block truncate text-[11.5px] leading-4', ink2)}>
    {k.label}{period(k) && <span className={ink3}> · {period(k)}</span>}
  </span>
);
// The figure, then its change against the previous period (wraps under it when the card is narrow).
const Num = ({ k }) => <Fig value={k.value} format={k.format} change={k.change} className="text-[18px] !font-semibold !leading-6 !tracking-tight" />;

function LearnerId({ k }) {
  return (
    <Link to={k.to} state={{ department: k.dept }} className={cx(base, 'ff-obj-id flex-col')}>
      <span className="ff-obj-clip" aria-hidden="true" />
      <span className="flex h-[15px] items-center justify-between rounded-t-[7px] bg-[var(--ff-primary)] px-2.5 text-white">
        <span className={cx(mono, 'text-[7.5px] font-bold tracking-[0.18em]')}>USER ID</span>
        <span className="text-[8.5px] font-bold lowercase tracking-tight opacity-90">funfin</span>
      </span>
      <span className="flex flex-1 items-center gap-2.5 px-2.5 py-1.5">
        <span className="flex h-8 w-7 shrink-0 items-center justify-center rounded border border-[var(--ff-border)] bg-[var(--ff-primary-soft)]">
          <Users className="h-4 w-4 text-[var(--ff-link)]" strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <Label k={k} />
          <Num k={k} />
        </span>
        <span className="ff-obj-barcode self-end" aria-hidden="true" />
      </span>
    </Link>
  );
}

function SignupForm({ k }) {
  return (
    <Link to={k.to} state={{ department: k.dept }} className={cx(base, 'ff-obj-form flex-col px-3 pb-1.5 pl-6 pt-1.5')}>
      <span className="flex items-center gap-1.5">
        <span className="flex h-3 w-3 items-center justify-center rounded-[2px] bg-[var(--ff-primary)]"><Check className="h-2 w-2 text-white" strokeWidth={3.5} /></span>
        <span className={cx(mono, 'text-[7.5px] font-bold tracking-[0.18em]', ink3)}>SIGN-UP FORM</span>
      </span>
      <span className="mt-0.5 flex items-center gap-2">
        <UserPlus className="h-4 w-4 shrink-0 text-[var(--ff-link)]" strokeWidth={1.8} aria-hidden="true" />
        <span className="min-w-0">
          <Label k={k} />
          <Num k={k} />
        </span>
      </span>
    </Link>
  );
}

function Banknote({ k }) {
  return (
    <Link to={k.to} state={{ department: k.dept }} className={cx(base, 'ff-obj-note items-center gap-2.5 px-3.5')}>
      <span className="ff-obj-note-frame" aria-hidden="true" />
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-[var(--mix-2)] bg-[var(--ff-surface)]">
        <Wallet className="h-4 w-4 text-[var(--ff-link)]" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="relative min-w-0 flex-1">
        <Label k={k} />
        <Num k={k} />
      </span>
    </Link>
  );
}

function Ticket({ k }) {
  return (
    <Link to={k.to} state={{ department: k.dept }} className={cx(base, 'ff-obj-ticket items-stretch')}>
      <span className="flex min-w-0 flex-1 items-center gap-2.5 px-3">
        <BookOpen className="h-4 w-4 shrink-0 text-[var(--ff-link)]" strokeWidth={1.8} aria-hidden="true" />
        <span className="min-w-0">
          <Label k={k} />
          <Num k={k} />
        </span>
      </span>
      <span className="flex w-[30px] shrink-0 items-center justify-center border-l-[1.5px] border-dashed border-[var(--ff-border-strong)] bg-[var(--ff-primary-soft)]">
        <span className={cx(mono, 'text-[8px] font-bold tracking-[0.2em] text-[var(--ff-on-primary-soft)]')} style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>ADMIT</span>
      </span>
    </Link>
  );
}

function ReportFlag({ k }) {
  const clear = Number(k.value) === 0;
  return (
    <span className="relative flex h-full">
      <span className="ff-obj-pole" aria-hidden="true" />
      <Link to={k.to} state={{ department: k.dept }} className={cx(base, 'ff-obj-flag flex-1 items-center gap-2.5 pl-3 pr-7')}>
        <Flag className={cx('h-4 w-4 shrink-0', clear ? 'text-[var(--ff-link)]' : 'text-[var(--ff-reward-ink)]')} strokeWidth={1.8} aria-hidden="true" />
        <span className="min-w-0">
          <Label k={k} />
          <span className="flex items-center gap-1.5"><Num k={k} />{clear && <Check className="h-3.5 w-3.5 text-[var(--ff-link)]" strokeWidth={2.6} aria-label="all clear" />}</span>
        </span>
      </Link>
    </span>
  );
}

const OBJECT = { learners: LearnerId, signups: SignupForm, revenue: Banknote, enrolments: Ticket, reports: ReportFlag };

export default function FigureObject({ k }) {
  const C = OBJECT[k.key];
  if (!C) return null;
  return <C k={k} />;
}
