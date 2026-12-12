import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Kpi, cx } from '../../analytics/kit';
import {
  Art, Box, Extra, Figure, KDelta, Label, Panels, Rise, SectionTitle, ShareBar, Stagger, Sub,
  cols, hasArt, ink1, ink2, ink3,
} from './parts';
import { allKpis, leadKpi } from './model';

/**
 * Trial designs 1–10 for By module. Each takes the same props:
 *   { model, team, note, tab } — model from model.jsx, team from departments.js.
 * Same boxed look throughout (DESIGN.md: one sapphire accent, hairline cards, 16 px radius); they
 * differ in arrangement and density.
 */

/** The team's one-line banner, shared by most designs. */
export function TeamStrip({ team, note, className }) {
  if (!team) return null;
  return (
    <div className={cx('ff-card flex items-center gap-3 rounded-2xl px-4 py-3', className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ff-border)] bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]">
        <team.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cx('text-[14px] font-semibold leading-5', ink1)}>{team.name}</p>
        <p className={cx('text-[12px] leading-4', ink2)}>{note}</p>
      </div>
      <OpenTeam team={team} />
    </div>
  );
}

export const OpenTeam = ({ team, className }) => (
  <Link to={team.items[0].path} state={{ department: team.id }} className={cx('inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[var(--ff-link)] hover:underline', className)}>
    Open team <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
  </Link>
);

const kindOf = (k) => (k.series?.length ? k.seriesKind || 'area' : k.pct != null ? 'ring' : 'none');

/** The console's own KPI tile, fed from a model figure. */
const KitKpi = ({ k, ...rest }) => (
  <Kpi id={`bm1-${k.id}`} icon={k.icon} label={k.label} value={k.value} format={k.format} sub={k.sub} delta={k.delta} deltaBy={k.deltaBy} deltaVs={k.deltaVs} tone={k.tone} kind={kindOf(k)} series={k.series} pct={k.pct} artH={kindOf(k) === 'ring' ? 56 : 44} className="h-full" {...rest} />
);

// 1 ─ Tidy grid: today's page with its spacing fixed. Rows sized to their count, figures on one line.
function TidyGrid({ model, team, note }) {
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      {model.groups.map((g) => (
        <Stagger key={g.key} className={cx('grid gap-3', cols(g.kpis.length))}>
          {g.kpis.map((k) => <Rise key={k.id}><KitKpi k={k} /></Rise>)}
        </Stagger>
      ))}
      <Panels panels={model.panels} />
    </div>
  );
}

// 2 ─ Lead hero: the tab's headline figure as a large card with its graph, up to four figures in a
// 2 × 2 beside it (so the hero never grows taller than its neighbours), any others in a row below.
function LeadHero({ model, team, note }) {
  const lead = leadKpi(model);
  const rest = allKpis(model).filter((k) => k !== lead);
  const side = rest.slice(0, 4);
  const below = rest.slice(4);
  const small = (k) => (
    <div className="ff-card flex h-full flex-col gap-2 rounded-2xl p-4">
      <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
      <Figure k={k} size="sm" />
      <Sub k={k} />
      {k.share != null && <ShareBar k={k} className="mt-auto pt-1" />}
    </div>
  );
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Rise initial="hidden" animate="show" className="xl:col-span-5">
          <div className="ff-card flex h-full flex-col gap-4 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3"><Label k={lead} /><KDelta k={lead} /></div>
            <div>
              <Figure k={lead} size="xl" />
              <Sub k={lead} className="mt-2" />
            </div>
            <div className="mt-auto">{hasArt(lead) ? <Art k={lead} h={72} ring={88} /> : <ShareBar k={lead} />}</div>
          </div>
        </Rise>
        <Stagger className="grid grid-cols-2 gap-3 xl:col-span-7">
          {side.map((k, i) => (
            <Rise key={k.id} className={cx(side.length % 2 === 1 && i === side.length - 1 && 'col-span-2')}>{small(k)}</Rise>
          ))}
        </Stagger>
      </div>
      {below.length > 0 && (
        <Stagger className={cx('grid gap-3', cols(below.length, { phone2: true }))}>
          {below.map((k) => <Rise key={k.id}>{small(k)}</Rise>)}
        </Stagger>
      )}
      <Panels panels={model.panels} />
    </div>
  );
}

// 3 ─ Sections: each group under its own heading, with its figures and then its panels.
function Sections({ model, team, note }) {
  return (
    <div className="space-y-6">
      <TeamStrip team={team} note={note} />
      {model.groups.map((g) => (
        <section key={g.key} className="space-y-3">
          <SectionTitle aside={`${g.kpis.length} figures`}>{g.title}</SectionTitle>
          <Stagger className={cx('grid gap-3', cols(g.kpis.length, { phone2: true }))}>
            {g.kpis.map((k) => (
              <Rise key={k.id}>
                <div className="ff-card flex h-full flex-col gap-2 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
                  <Figure k={k} />
                  <Sub k={k} />
                  <div className="mt-auto pt-1"><Extra k={k} h={36} ring={48} /></div>
                </div>
              </Rise>
            ))}
          </Stagger>
          <Panels panels={model.panels.filter((p) => p.group === g.key)} />
        </section>
      ))}
    </div>
  );
}

// 4 ─ Ledger strip: each group is one card, its figures in cells split by hairlines.
function LedgerStrip({ model, team, note }) {
  const cellCols = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-1 sm:grid-cols-3', 4: 'grid-cols-2 xl:grid-cols-4' };
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      {model.groups.map((g) => (
        <Rise key={g.key} initial="hidden" animate="show">
          <div className="ff-card overflow-hidden rounded-2xl">
            <div className="border-b border-[var(--ff-divider)] bg-[var(--ff-panel-head)] px-4 py-2.5">
              <h3 className={cx('text-[13px] font-semibold', ink1)}>{g.title}</h3>
            </div>
            <div className={cx('grid gap-px bg-[var(--ff-divider)]', cellCols[g.kpis.length] || cellCols[4])}>
              {g.kpis.map((k) => (
                <div key={k.id} className="flex flex-col gap-2 bg-[var(--ff-surface)] p-4">
                  <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
                  <Figure k={k} />
                  <Sub k={k} />
                  <div className="mt-auto"><Extra k={k} h={32} ring={44} /></div>
                </div>
              ))}
            </div>
          </div>
        </Rise>
      ))}
      <Panels panels={model.panels} />
    </div>
  );
}

// 5 ─ Summary rail: a column listing every figure, the panels beside it.
function SummaryRail({ model, team, note }) {
  const list = (
    <div className="ff-card overflow-hidden rounded-2xl">
      <div className="flex items-center gap-3 border-b border-[var(--ff-divider)] px-4 py-3">
        {team && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]"><team.icon className="h-4 w-4" strokeWidth={1.8} /></span>}
        <div className="min-w-0 flex-1">
          <p className={cx('text-[14px] font-semibold', ink1)}>{team?.name}</p>
          <p className={cx('text-[12px]', ink2)}>{note}</p>
        </div>
      </div>
      {model.groups.map((g) => (
        <div key={g.key}>
          <p className={cx('bg-[var(--ff-panel-head)] px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em]', ink3)}>{g.title}</p>
          <ul className="divide-y divide-[var(--ff-divider)]">
            {g.kpis.map((k) => (
              <li key={k.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <Label k={k} />
                  <Sub k={k} className="mt-1" />
                </div>
                <div className="shrink-0 text-right">
                  <Figure k={k} size="xs" />
                  {k.delta != null && <div className="mt-1"><KDelta k={k} /></div>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {team && <div className="border-t border-[var(--ff-divider)] px-4 py-3"><OpenTeam team={team} /></div>}
    </div>
  );
  return (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
      <Rise initial="hidden" animate="show" className="lg:sticky lg:top-[76px] lg:col-span-5 xl:col-span-4">{list}</Rise>
      <div className="space-y-3 lg:col-span-7 xl:col-span-8">
        {model.panels.length
          ? <Panels panels={model.panels.map((p) => ({ ...p, size: 'full' }))} />
          : <div className="ff-card rounded-2xl p-6 text-center text-[13px] text-[var(--ff-text-2)]">This team has figures only; open the team for its pages.</div>}
      </div>
    </div>
  );
}

// 6 ─ Compact: small tiles, tight gaps, everything above the fold on a laptop.
function Compact({ model, team, note }) {
  const ks = allKpis(model);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
        <p className={cx('text-[12px]', ink2)}><b className={cx('font-semibold', ink1)}>{team?.name}</b> · {note}</p>
        {team && <OpenTeam team={team} />}
      </div>
      <Stagger className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
        {ks.map((k) => (
          <Rise key={k.id}>
            <div className="ff-card flex h-full flex-col gap-1.5 rounded-xl p-3">
              <Label k={k} icon={false} className="text-[10.5px]" />
              <div className="flex items-end justify-between gap-2">
                <Figure k={k} size="xs" />
                <KDelta k={k} />
              </div>
              <p className={cx('truncate text-[11px]', ink3)}>{k.sub}</p>
            </div>
          </Rise>
        ))}
      </Stagger>
      <Panels panels={model.panels} gap="gap-2" />
    </div>
  );
}

// 7 ─ Icon rows: horizontal cards, a bordered icon square on the left.
function IconRows({ model, team, note }) {
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      {model.groups.map((g) => (
        <Stagger key={g.key} className={cx('grid gap-3', cols(g.kpis.length))}>
          {g.kpis.map((k) => (
            <Rise key={k.id}>
              <div className="ff-card flex h-full items-start gap-3 rounded-2xl p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--ff-border)] bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]">
                  <k.icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2"><Label k={k} icon={false} /><KDelta k={k} /></div>
                  <Figure k={k} size="sm" />
                  <Sub k={k} />
                  {k.share != null && <ShareBar k={k} className="pt-1" />}
                </div>
              </div>
            </Rise>
          ))}
        </Stagger>
      ))}
      <Panels panels={model.panels} />
    </div>
  );
}

// 8 ─ Accent rule: plain cards, the headline one marked by a sapphire rule; plain panel titles.
function AccentRule({ model, team, note }) {
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      {model.groups.map((g) => (
        <Stagger key={g.key} className={cx('grid gap-3', cols(g.kpis.length))}>
          {g.kpis.map((k) => (
            <Rise key={k.id}>
              <div className={cx('ff-card relative flex h-full flex-col gap-2 overflow-hidden rounded-2xl p-4', k.lead && 'pl-5')}>
                {k.lead && <span className="absolute inset-y-0 left-0 w-1 bg-[var(--ff-primary)]" aria-hidden="true" />}
                <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
                <Figure k={k} />
                <Sub k={k} />
                <div className="mt-auto pt-1"><Extra k={k} h={40} ring={52} /></div>
              </div>
            </Rise>
          ))}
        </Stagger>
      ))}
      <Panels panels={model.panels} look="plain" />
    </div>
  );
}

// 9 ─ Charts first: the panels lead, the figures follow as a ledger.
function ChartsFirst({ model, team, note }) {
  const ks = allKpis(model);
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      <Panels panels={model.panels} />
      <Rise initial="hidden" animate="show">
        <div className="ff-card overflow-hidden rounded-2xl">
          <div className="grid grid-cols-2 gap-px bg-[var(--ff-divider)] md:grid-cols-4">
            {ks.map((k) => (
              <div key={k.id} className="flex flex-col gap-1.5 bg-[var(--ff-surface)] p-4">
                <Label k={k} />
                <Figure k={k} size="sm" />
                <Sub k={k} />
              </div>
            ))}
            {/* Fill the last row so the hairline grid has no hole. */}
            {Array.from({ length: (4 - (ks.length % 4)) % 4 }, (_, i) => <div key={`f${i}`} className="hidden bg-[var(--ff-surface)] md:block" />)}
            {ks.length % 2 === 1 && <div className="bg-[var(--ff-surface)] md:hidden" />}
          </div>
        </div>
      </Rise>
    </div>
  );
}

// 10 ─ Team card: the team header and every figure inside one card, panels below.
function TeamCard({ model, team, note }) {
  return (
    <div className="space-y-3">
      <Rise initial="hidden" animate="show">
        <div className="ff-card overflow-hidden rounded-2xl">
          {team && (
            <div className="flex flex-wrap items-center gap-3 px-5 py-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--ff-border)] bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]"><team.icon className="h-5 w-5" strokeWidth={1.8} /></span>
              <div className="min-w-0 flex-1">
                <p className={cx('text-[16px] font-semibold', ink1)}>{team.name}</p>
                <p className={cx('text-[12.5px]', ink2)}>{note}</p>
              </div>
              <OpenTeam team={team} />
            </div>
          )}
          {model.groups.map((g) => (
            <div key={g.key} className="border-t border-[var(--ff-divider)]">
              <p className={cx('px-5 pt-3 text-[10.5px] font-semibold uppercase tracking-[0.12em]', ink3)}>{g.title}</p>
              <div className={cx('grid gap-x-6 gap-y-5 px-5 pb-5 pt-3', cols(g.kpis.length, { phone2: true }))}>
                {g.kpis.map((k) => (
                  <div key={k.id} className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
                    <Figure k={k} size="sm" />
                    <Sub k={k} />
                    {k.share != null && <ShareBar k={k} className="pt-1" />}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Rise>
      <Panels panels={model.panels} />
    </div>
  );
}

export const DESIGNS_A = [
  { name: 'Tidy grid', note: "Today's page, spacing fixed", Component: TidyGrid },
  { name: 'Lead hero', note: 'Headline figure large, the rest beside it', Component: LeadHero },
  { name: 'Sections', note: 'Each group with its own figures and panels', Component: Sections },
  { name: 'Ledger strip', note: 'One card per group, cells split by hairlines', Component: LedgerStrip },
  { name: 'Summary rail', note: 'All figures in a column, panels beside', Component: SummaryRail },
  { name: 'Compact', note: 'Small tiles, tight gaps', Component: Compact },
  { name: 'Icon rows', note: 'Horizontal cards with icon squares', Component: IconRows },
  { name: 'Accent rule', note: 'Plain cards, headline marked in sapphire', Component: AccentRule },
  { name: 'Charts first', note: 'Panels lead, figures as a ledger', Component: ChartsFirst },
  { name: 'Team card', note: 'Team and figures in one card', Component: TeamCard },
];
