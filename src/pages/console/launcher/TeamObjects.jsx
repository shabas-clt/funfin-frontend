import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Fig, TEAM_LINE, TeamIcon, cx, ink1, ink2, ink3 } from './parts';

/**
 * The team cards of home design "Learning curve", each drawn as the thing that team is:
 *
 *   Management    a monitor: a window bar, a gridded screen, a stand underneath
 *   Super admin   a vault door: a thick frame, rivets, hinges on the left, a dial round the picture
 *   Admin         a clipboard: a board with a metal clip, the content on a sheet of paper
 *   IT            a server rack unit: rails with screw holes, vent slots and status lights
 *   Marketing     a coupon: bites out of the sides, a dashed cut line, a PROMO stamp
 *
 * The content is the same in every card: picture, name, one line on the team, then its figure and
 * page count. Decoration is quiet (hairlines, the border colour) so the content leads. Styles are
 * the .ff-team-* rules in console.css.
 */

const mono = "font-[ui-monospace,'SF_Mono',Menlo,Consolas,monospace]";
const KIND = { management: 'monitor', superadmin: 'vault', admin: 'clipboard', it: 'rack', marketing: 'coupon', 'marketing-team': 'coupon' };

function Content({ t, i, dashed }) {
  return (
    <>
      <TeamIcon t={t} size="md" />
      <span className={cx('mt-2 text-[21px] font-semibold leading-tight tracking-tight', ink1)}>{t.name}</span>
      <span className={cx('mt-1 max-w-[30ch] flex-1 text-[13.5px] leading-snug', ink2)}>{TEAM_LINE[t.id] || t.blurb}</span>
      <span className={cx('mt-3 flex w-full items-center justify-between border-t pt-2.5 text-[12px]', dashed ? 'border-dashed border-[var(--ff-border-strong)]' : 'border-[var(--ff-divider)]', ink3)}>
        <span className="min-w-0 truncate text-left">
          {t.figure ? <><Fig value={t.figure.value} format={t.figure.format} className={cx('text-[13px] !font-semibold', ink1)} /> {t.figure.label.split(' · ')[0].split(',')[0].toLowerCase()}</> : `Step ${i + 1}`}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--ff-link)]">{t.items.length} {t.items.length === 1 ? 'page' : 'pages'} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>
      </span>
    </>
  );
}

export default function TeamObject({ t, i, on, onPick }) {
  const kind = KIND[t.id] || 'plain';
  const link = { to: t.to, state: { department: t.id }, onMouseEnter: onPick, onFocus: onPick };
  const ring = on && 'border-[var(--ff-primary)]';

  if (kind === 'monitor') {
    return (
      <Link {...link} className={cx('ff-card ff-team group relative flex h-full flex-col rounded-lg outline-none', ring)}>
        <span className="flex h-7 items-center gap-1.5 border-b border-[var(--ff-divider)] px-3">
          {[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 rounded-full bg-[var(--ff-border-strong)]" />)}
          <span className={cx(mono, 'ml-2 truncate text-[9.5px] tracking-wider', ink3)}>funfin / management</span>
        </span>
        <span className="ff-team-screen flex flex-1 flex-col items-center px-5 pb-3.5 pt-4 text-center"><Content t={t} i={i} /></span>
        <span className="ff-team-stand" aria-hidden="true" />
        <span className="ff-team-base" aria-hidden="true" />
      </Link>
    );
  }

  if (kind === 'vault') {
    return (
      <Link {...link} className={cx('ff-card ff-team ff-team-vault group relative flex h-full flex-col items-center rounded-2xl border-[3px] px-6 pb-3.5 pt-4 text-center outline-none', ring)}>
        <span className="ff-team-vault-ring" aria-hidden="true" />
        {['left-3 top-3', 'right-3 top-3', 'left-3 bottom-3', 'right-3 bottom-3'].map((p) => <span key={p} className={cx('ff-team-rivet absolute', p)} aria-hidden="true" />)}
        <span className="ff-team-hinge top-[22%]" aria-hidden="true" />
        <span className="ff-team-hinge bottom-[22%]" aria-hidden="true" />
        <span className="ff-team-dial relative flex items-center justify-center"><TeamIcon t={t} size="md" /></span>
        <span className={cx('mt-2 text-[21px] font-semibold leading-tight tracking-tight', ink1)}>{t.name}</span>
        <span className={cx('mt-1 max-w-[30ch] flex-1 text-[13.5px] leading-snug', ink2)}>{TEAM_LINE[t.id] || t.blurb}</span>
        <span className={cx('mt-3 flex w-full items-center justify-between border-t border-[var(--ff-divider)] pt-2.5 text-[12px]', ink3)}>
          <span className="min-w-0 truncate text-left">{t.figure ? <><Fig value={t.figure.value} format={t.figure.format} className={cx('text-[13px] !font-semibold', ink1)} /> {t.figure.label.split(' · ')[0].split(',')[0].toLowerCase()}</> : `Step ${i + 1}`}</span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--ff-link)]">{t.items.length} {t.items.length === 1 ? 'page' : 'pages'} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>
        </span>
      </Link>
    );
  }

  if (kind === 'clipboard') {
    return (
      <Link {...link} className={cx('ff-team ff-team-board group relative flex h-full flex-col rounded-xl border p-2.5 pt-5 outline-none', on ? 'border-[var(--ff-primary)]' : 'border-[var(--ff-border-strong)]')}>
        <span className="ff-team-clip" aria-hidden="true" />
        <span className="ff-team-sheet flex flex-1 flex-col items-center rounded-md px-4 pb-3 pt-3.5 text-center"><Content t={t} i={i} /></span>
      </Link>
    );
  }

  if (kind === 'rack') {
    return (
      <Link {...link} className={cx('ff-card ff-team group relative flex h-full rounded-lg outline-none', ring)}>
        <span className="ff-team-rail rounded-l-lg border-r" aria-hidden="true" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex h-6 items-center justify-between border-b border-[var(--ff-divider)] px-3">
            <span className="ff-team-vents" aria-hidden="true" />
            <span className="flex gap-1.5" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--art-up)]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--mix-1)]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--mix-2)]" />
            </span>
          </span>
          <span className="flex flex-1 flex-col items-center px-4 pb-3.5 pt-3 text-center"><Content t={t} i={i} /></span>
        </span>
        <span className="ff-team-rail rounded-r-lg border-l" aria-hidden="true" />
      </Link>
    );
  }

  if (kind === 'coupon') {
    return (
      <Link {...link} className={cx('ff-card ff-team ff-team-coupon group relative flex h-full flex-col items-center rounded-lg px-6 pb-3.5 pt-5 text-center outline-none', ring)}>
        <span className="ff-team-cutline" aria-hidden="true" />
        <span className={cx(mono, 'ff-team-stamp absolute right-3 top-3 text-[9px] font-bold tracking-[0.16em]')} aria-hidden="true">PROMO</span>
        <Content t={t} i={i} dashed />
      </Link>
    );
  }

  return (
    <Link {...link} className={cx('ff-card ff-team group relative flex h-full flex-col items-center rounded-lg px-5 pb-3.5 pt-5 text-center outline-none', ring)}>
      <Content t={t} i={i} />
    </Link>
  );
}
