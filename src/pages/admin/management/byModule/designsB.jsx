import { CountUp } from '@/components/console/motion';
import { Kpi, KpiArt, cx } from '../../analytics/kit';
import {
  Art, Box, Extra, Figure, KDelta, Label, Panels, Rise, SectionTitle, ShareBar, Stagger, Sub,
  cols, hasArt, ink1, ink2, ink3,
} from './parts';
import { allKpis, leadKpi } from './model';
import { OpenTeam, TeamStrip } from './designsA';

/** Trial designs 11–20 for By module. Same props as designs 1–10, plus `allModels` and `setTab`. */

// 11 ─ Team picker: the four teams as cards with their headline figure; the pick opens below.
function TeamPicker({ model, team, note, tab, tabs, allModels, setTab, teams }) {
  return (
    <div className="space-y-3">
      <Stagger className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tabs.map((t) => {
          const k = leadKpi(allModels[t.key]);
          const T = teams[t.key];
          const on = t.key === tab;
          return (
            <Rise key={t.key}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setTab(t.key)}
                className={cx('ff-card flex h-full w-full flex-col gap-3 rounded-2xl p-4 text-left transition-colors', on ? 'border-[var(--ff-primary)] ring-1 ring-[var(--ff-primary)]' : 'hover:border-[var(--ff-border-strong)]')}
              >
                <span className="flex items-center gap-2">
                  {T && <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--ff-border)]', on ? 'bg-[var(--ff-primary)] text-white' : 'bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]')}><T.icon className="h-4 w-4" strokeWidth={1.8} /></span>}
                  <span className={cx('text-[14px] font-semibold', ink1)}>{t.label}</span>
                </span>
                <span>
                  <Figure k={k} size="sm" />
                  <span className={cx('mt-1 block text-[11.5px]', ink2)}>{k.label}</span>
                </span>
              </button>
            </Rise>
          );
        })}
      </Stagger>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-2">
        <p className={cx('text-[12.5px]', ink2)}><b className={cx('font-semibold', ink1)}>{team?.name}</b> · {note}</p>
        {team && <OpenTeam team={team} />}
      </div>
      {model.groups.map((g) => (
        <Stagger key={g.key} className={cx('grid gap-3', cols(g.kpis.length, { phone2: true }))}>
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
      ))}
      <Panels panels={model.panels} />
    </div>
  );
}

// 12 ─ Sapphire band: the screen's one sapphire hero carries the headline figures.
function SapphireBand({ model, team, note }) {
  const lead = leadKpi(model);
  const ks = allKpis(model);
  const inBand = ks.filter((k) => k !== lead).slice(0, 3);
  const below = ks.filter((k) => k !== lead && !inBand.includes(k));
  return (
    <div className="space-y-3">
      <Rise initial="hidden" animate="show">
        <div className="relative overflow-hidden rounded-2xl bg-[var(--ff-primary)] p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[13px] font-semibold">{team && <team.icon className="h-4 w-4" strokeWidth={1.8} />}{team?.name}<span className="font-medium text-white/70">· {note}</span></p>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">{lead.label}</p>
              <p className="mt-1 text-[40px] font-bold leading-none tracking-tight tabular-nums sm:text-[52px]"><CountUp value={lead.value} format={lead.format} /></p>
              <p className="mt-2 text-[12.5px] text-white/75">{lead.sub}</p>
              {lead.series?.length > 0 && <div className="mt-4"><KpiArt kind={lead.seriesKind || 'area'} series={lead.series} color="#ffffff" h={56} id={`bm12-${lead.id}`} /></div>}
            </div>
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl bg-white/15 sm:grid-cols-3 lg:col-span-7">
              {inBand.map((k) => (
                <div key={k.id} className="bg-[var(--ff-primary)] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">{k.label}</p>
                  <p className="mt-1.5 text-[26px] font-bold leading-none tracking-tight tabular-nums"><CountUp value={k.value} format={k.format} /></p>
                  <p className="mt-1.5 text-[11.5px] leading-4 text-white/70">{k.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Rise>
      {below.length > 0 && (
        <Stagger className={cx('grid gap-3', cols(below.length, { phone2: true }))}>
          {below.map((k) => (
            <Rise key={k.id}>
              <div className="ff-card flex h-full flex-col gap-2 rounded-2xl p-4">
                <Label k={k} />
                <Figure k={k} size="sm" />
                <Sub k={k} />
                {k.share != null && <ShareBar k={k} className="mt-auto pt-1" />}
              </div>
            </Rise>
          ))}
        </Stagger>
      )}
      <Panels panels={model.panels} />
    </div>
  );
}

// 13 ─ Outline: hairlines only, no shadows, more air, bigger figures.
function Outline({ model, team, note }) {
  const card = 'rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)]';
  return (
    <div className="space-y-4">
      {team && (
        <div className={cx(card, 'flex flex-wrap items-center gap-3 px-5 py-4')}>
          <team.icon className="h-5 w-5 text-[var(--ff-link)]" strokeWidth={1.8} />
          <p className={cx('text-[14px] font-semibold', ink1)}>{team.name}</p>
          <p className={cx('min-w-0 flex-1 text-[12.5px]', ink2)}>{note}</p>
          <OpenTeam team={team} />
        </div>
      )}
      {model.groups.map((g) => (
        <Stagger key={g.key} className={cx('grid gap-4', cols(g.kpis.length))}>
          {g.kpis.map((k) => (
            <Rise key={k.id}>
              <div className={cx(card, 'flex h-full flex-col gap-3 p-5')}>
                <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
                <Figure k={k} size="lg" />
                <Sub k={k} />
                <div className="mt-auto pt-1"><Extra k={k} h={40} ring={52} /></div>
              </div>
            </Rise>
          ))}
        </Stagger>
      ))}
      <Panels panels={model.panels} look="outline" gap="gap-4" />
    </div>
  );
}

// 14 ─ Board: one white board per group holding soft grey tiles.
function Board({ model, team, note }) {
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      {model.groups.map((g) => (
        <Rise key={g.key} initial="hidden" animate="show">
          <div className="ff-card rounded-2xl p-3">
            <p className={cx('px-1 pb-2.5 pt-1 text-[13px] font-semibold', ink1)}>{g.title}</p>
            <div className={cx('grid gap-2', cols(g.kpis.length, { phone2: true }))}>
              {g.kpis.map((k) => (
                <div key={k.id} className="flex flex-col gap-2 rounded-xl bg-[var(--ff-sunken)] p-4 dark:bg-[var(--ff-raised)]">
                  <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
                  <Figure k={k} />
                  <Sub k={k} />
                  <div className="mt-auto pt-1"><Extra k={k} h={34} ring={46} /></div>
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

// 15 ─ Footer tiles: label and figure above, the context in a tinted footer.
function FooterTiles({ model, team, note }) {
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      {model.groups.map((g) => (
        <Stagger key={g.key} className={cx('grid gap-3', cols(g.kpis.length))}>
          {g.kpis.map((k) => (
            <Rise key={k.id}>
              <div className="ff-card flex h-full flex-col overflow-hidden rounded-2xl">
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
                  <div className="flex items-end justify-between gap-3">
                    <Figure k={k} />
                    {hasArt(k) && <div className={k.pct != null && !k.series?.length ? 'shrink-0' : 'w-[45%] max-w-[160px]'}><Art k={k} h={36} ring={48} /></div>}
                  </div>
                  {k.share != null && <ShareBar k={k} className="mt-auto" />}
                </div>
                <p className={cx('border-t border-[var(--ff-divider)] bg-[var(--ff-panel-head)] px-4 py-2 text-[12px] leading-4', ink2)}>{k.sub}</p>
              </div>
            </Rise>
          ))}
        </Stagger>
      ))}
      <Panels panels={model.panels} />
    </div>
  );
}

// 16 ─ Titled tiles: each figure gets the same tinted title bar as the panels.
function TitledTiles({ model, team, note }) {
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      {model.groups.map((g) => (
        <Stagger key={g.key} className={cx('grid gap-3', cols(g.kpis.length))}>
          {g.kpis.map((k) => (
            <Rise key={k.id}>
              <div className="ff-card flex h-full flex-col overflow-hidden rounded-2xl">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--ff-divider)] bg-[var(--ff-panel-head)] px-4 py-2.5">
                  <Label k={k} />
                  <KDelta k={k} />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <Figure k={k} />
                  <Sub k={k} />
                  <div className="mt-auto pt-1"><Extra k={k} h={36} ring={48} /></div>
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

// 17 ─ Split wide: two wide tiles a row, figure on the left and its graph on the right.
function SplitWide({ model, team, note }) {
  const ks = allKpis(model);
  const kind = (k) => (k.series?.length ? k.seriesKind || 'area' : k.pct != null ? 'ring' : 'none');
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      <Stagger className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {ks.map((k, i) => (
          <Rise key={k.id} className={cx(ks.length % 2 === 1 && i === ks.length - 1 && 'md:col-span-2')}>
            {kind(k) === 'none' ? (
              <div className="ff-card flex h-full flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex min-w-0 flex-col gap-3">
                  <Label k={k} />
                  <div><Figure k={k} size="lg" /><Sub k={k} className="mt-2" /></div>
                </div>
                {k.share != null && <ShareBar k={k} className="sm:max-w-[220px]" />}
              </div>
            ) : (
              <Kpi id={`bm17-${k.id}`} icon={k.icon} label={k.label} value={k.value} format={k.format} sub={k.sub} delta={k.delta} deltaBy={k.deltaBy} deltaVs={k.deltaVs} tone={k.tone} kind={kind(k)} series={k.series} pct={k.pct} layout="split" artH={kind(k) === 'ring' ? 72 : 56} className="h-full" />
            )}
          </Rise>
        ))}
      </Stagger>
      <Panels panels={model.panels} />
    </div>
  );
}

// 18 ─ Bento: the headline tile twice as wide, the rest filling each row to the edge.
const SPAN = { 3: 'xl:col-span-3', 4: 'xl:col-span-4', 6: 'xl:col-span-6', 9: 'xl:col-span-9', 12: 'xl:col-span-12' };
// Lay the tiles into 12-column rows: the headline 6 or 9 wide, the rest 3. Pick the headline
// width that leaves the most tiles on the last row, then share that row evenly, so it is never one
// lone tile stretched across the page.
function bentoSpans(n) {
  const rowsFor = (leadSpan) => {
    const rows = [[]];
    let used = 0;
    for (let i = 0; i < n; i++) {
      const s = i === 0 ? leadSpan : 3;
      if (used + s > 12) { rows.push([]); used = 0; }
      rows[rows.length - 1].push(s);
      used += s;
    }
    return rows;
  };
  const score = (rows) => {
    const last = rows[rows.length - 1];
    return last.reduce((a, b) => a + b, 0) === 12 ? 99 : last.length;
  };
  const rows = [6, 9].map(rowsFor).reduce((best, r) => (score(r) > score(best) ? r : best));
  const last = rows[rows.length - 1];
  if (last.reduce((a, b) => a + b, 0) < 12) {
    const even = 12 / last.length;
    if (Number.isInteger(even) && SPAN[even]) last.fill(even);
    else last[last.length - 1] += 12 - last.reduce((a, b) => a + b, 0);
  }
  return rows.flat();
}
function Bento({ model, team, note }) {
  const lead = leadKpi(model);
  const ks = [lead, ...allKpis(model).filter((k) => k !== lead)];
  const spans = bentoSpans(ks.length);
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-12">
        {ks.map((k, i) => (
          <Rise key={k.id} className={cx(i === 0 ? 'col-span-2' : 'col-span-1 md:col-span-2', SPAN[spans[i]], i > 0 && i === ks.length - 1 && (ks.length % 2 === 0 ? 'col-span-2' : 'md:col-span-4'))}>
            <div className={cx('ff-card flex h-full flex-col gap-2 rounded-2xl p-4', i === 0 && 'xl:p-5')}>
              <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
              <Figure k={k} size={i === 0 ? 'lg' : 'sm'} />
              <Sub k={k} />
              <div className="mt-auto pt-1"><Extra k={k} h={i === 0 ? 64 : 32} ring={i === 0 ? 64 : 44} /></div>
            </div>
          </Rise>
        ))}
      </Stagger>
      <Panels panels={model.panels} />
    </div>
  );
}

// 19 ─ Table: the figures as rows of one table, with a trend column; stacks on phones.
function TableView({ model, team, note }) {
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      <Rise initial="hidden" animate="show">
        <div className="ff-card overflow-hidden rounded-2xl">
          <div className={cx('hidden grid-cols-12 gap-4 border-b border-[var(--ff-divider)] bg-[var(--ff-panel-head)] px-4 py-2 text-[11px] font-semibold uppercase tracking-wider md:grid', ink3)}>
            <span className="col-span-4">Figure</span>
            <span className="col-span-3 text-right">Value</span>
            <span className="col-span-5">Context</span>
          </div>
          {model.groups.map((g) => (
            <div key={g.key}>
              {model.groups.length > 1 && <p className={cx('border-b border-[var(--ff-divider)] px-4 pb-1.5 pt-3 text-[10.5px] font-semibold uppercase tracking-[0.12em]', ink3)}>{g.title}</p>}
              <ul className="divide-y divide-[var(--ff-divider)]">
                {g.kpis.map((k) => (
                  <li key={k.id} className="grid grid-cols-2 items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-12">
                    <div className="md:col-span-4"><Label k={k} /></div>
                    <div className="flex items-center justify-end gap-2 md:col-span-3">
                      <KDelta k={k} />
                      <Figure k={k} size="xs" className="text-right" />
                    </div>
                    <div className="col-span-2 flex items-center gap-4 md:col-span-5">
                      <Sub k={k} className="min-w-0 flex-1" />
                      <div className="w-[120px] shrink-0">
                        {k.series?.length ? <Art k={k} h={28} /> : k.share != null ? <ShareBar k={{ ...k, shareLabel: '' }} /> : k.pct != null ? <ShareBar k={{ ...k, share: k.pct / 100, shareLabel: 'of 5 stars' }} /> : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Rise>
      <Panels panels={model.panels} />
    </div>
  );
}

// 20 ─ Main and aside: panels in the main column, every figure stacked in a column on the right.
function MainAside({ model, team, note }) {
  return (
    <div className="space-y-3">
      <TeamStrip team={team} note={note} />
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
        <div className={cx('order-2 space-y-3 lg:order-1', model.panels.length ? 'lg:col-span-8' : 'hidden')}>
          <Panels panels={model.panels.map((p) => ({ ...p, size: 'full' }))} />
        </div>
        <Stagger className={cx('order-1 grid grid-cols-2 gap-3 lg:order-2 lg:grid-cols-1', model.panels.length ? 'lg:col-span-4' : 'lg:col-span-12 lg:grid-cols-2 xl:grid-cols-4')}>
          {model.groups.map((g) => [
            model.groups.length > 1 && <div key={`${g.key}-t`} className="col-span-2 pt-1 lg:col-span-1"><SectionTitle>{g.title}</SectionTitle></div>,
            ...g.kpis.map((k) => (
              <Rise key={k.id}>
                <div className="ff-card flex h-full flex-col gap-2 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-2"><Label k={k} /><KDelta k={k} /></div>
                  <div className="flex items-end justify-between gap-3">
                    <Figure k={k} size="sm" />
                    {hasArt(k) && <div className={k.series?.length ? 'hidden w-[110px] sm:block' : 'shrink-0'}><Art k={k} h={30} ring={44} /></div>}
                  </div>
                  <Sub k={k} />
                </div>
              </Rise>
            )),
          ])}
        </Stagger>
      </div>
    </div>
  );
}

export const DESIGNS_B = [
  { name: 'Team picker', note: 'Teams as cards with their headline', Component: TeamPicker, ownTabs: true },
  { name: 'Sapphire band', note: 'One sapphire hero with the headline figures', Component: SapphireBand },
  { name: 'Outline', note: 'Hairlines, no shadows, more air', Component: Outline },
  { name: 'Board', note: 'Grey tiles on a white board per group', Component: Board },
  { name: 'Footer tiles', note: 'Context in a tinted footer', Component: FooterTiles },
  { name: 'Titled tiles', note: 'Tiles with the panels’ title bar', Component: TitledTiles },
  { name: 'Split wide', note: 'Two wide tiles a row, graph on the right', Component: SplitWide },
  { name: 'Bento', note: 'Headline double width, rows filled', Component: Bento },
  { name: 'Table', note: 'Figures as table rows with a trend column', Component: TableView },
  { name: 'Main and aside', note: 'Panels left, figures stacked right', Component: MainAside },
];
