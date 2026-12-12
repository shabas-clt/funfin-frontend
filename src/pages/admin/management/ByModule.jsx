import { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { departmentById } from '@/constants/departments';
import { PageHeader, PillToggle } from '../analytics/kit';
import { DAYS, MAIN_SOURCE, OLD_TABS, TABS, TEAM_NOTE, buildModel, useModuleData } from './byModule/model';
import { ErrorState, StaleNote } from '@/components/console/StatePanel';
import { DESIGNS_A } from './byModule/designsA';
import { DESIGNS_B } from './byModule/designsB';
import DesignSwitcher from './byModule/DesignSwitcher';

/**
 * Management → By module: each team on its own tab (Super admin, Admin, IT, Marketing), with the
 * handful of figures and graphs that say how that team's work is going. The tab is `?tab=` in the
 * address, so the sidebar lists the teams. All from endpoints that already exist, fetched once.
 *
 * TRIAL (2026-12-11): twenty layouts of the same content (`?design=1..20`, remembered for the tab),
 * picked from with the floating switcher. Keep the chosen one and delete the rest.
 */

const DESIGNS = [...DESIGNS_A, ...DESIGNS_B];
const DESIGN_KEY = 'ff-by-module-design';
const readDesign = () => {
  try { return Number(sessionStorage.getItem(DESIGN_KEY)) || 1; } catch { return 1; }
};

export default function ByModule() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = OLD_TABS[params.get('tab')] || params.get('tab');
  const tab = TABS.some((t) => t.key === raw) ? raw : 'superadmin';
  const team = departmentById(tab);
  const asked = Number(params.get('design')) || readDesign();
  const index = Math.min(DESIGNS.length, Math.max(1, asked)) - 1;
  const design = DESIGNS[index];

  // Rewrite an old module link (?tab=money) to its team, so the sidebar marks the same tab.
  useEffect(() => {
    if (OLD_TABS[params.get('tab')]) setParams((p) => { p.set('tab', tab); return p; }, { replace: true });
  }, [params, setParams, tab]);
  useEffect(() => {
    try { sessionStorage.setItem(DESIGN_KEY, String(index + 1)); } catch { /* private mode */ }
  }, [index]);

  const setTab = (k) => setParams((p) => { p.set('tab', k); return p; }, { replace: true });
  const setDesign = (i) => setParams((p) => { p.set('design', String(i + 1)); return p; }, { replace: true });

  const load = useModuleData();
  const { data } = load;
  const allModels = useMemo(
    () => (data ? Object.fromEntries(TABS.map((t) => [t.key, buildModel(t.key, data, navigate, load)])) : null),
    // load's identity changes each render; data and its failures carry what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, navigate, load.failed, load.loading],
  );
  const mainMissing = load.missing(MAIN_SOURCE[tab]);
  const teams = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, departmentById(t.key)])), []);
  const { Component } = design;

  return (
    <div className="w-full space-y-4 pb-20">
      <PageHeader title="By module" icon={Layers} description={<>How each team's work is going, last {DAYS} days.</>}>
        {!design.ownTabs && <PillToggle label="Team" options={TABS} value={tab} onChange={setTab} />}
      </PageHeader>
      {load.stale && !mainMissing && <StaleNote onRetry={load.reload} what="the last figures" />}

      {!allModels ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="ff-card h-[150px] animate-pulse rounded-2xl" />)}</div>
      ) : mainMissing ? (
        <ErrorState card what="the figures" onRetry={load.reload} retrying={load.loading} tries={load.tries} />
      ) : (
        <Component
          key={`${tab}-${index}`}
          model={allModels[tab]}
          allModels={allModels}
          tab={tab}
          tabs={TABS}
          setTab={setTab}
          team={team}
          teams={teams}
          note={TEAM_NOTE[tab]}
        />
      )}

      <DesignSwitcher designs={DESIGNS} index={index} onPick={setDesign} />
    </div>
  );
}
