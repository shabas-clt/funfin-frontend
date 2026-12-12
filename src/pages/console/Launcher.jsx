import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import useLauncherData from './launcher/useLauncherData';
import { LAUNCHER_E } from './launcher/designsE';
import LauncherBackdrop from './launcher/backdrops';
import DesignSwitcher from '@/pages/admin/management/byModule/DesignSwitcher';

/**
 * The Teams home screen for admins and super admins, the page you land on after signing in: a
 * greeting, the day's key figures, then one tile per team (Management, Super admin, Admin, IT,
 * Marketing, as the role allows). The whole tile opens that team's pages.
 *
 * The layout is "Learning curve" (designsE.jsx), chosen on 2026-12-12 from eleven trial layouts.
 * The other trial layouts are kept out of the repository; on a developer's machine, the local dev
 * server picks up any trial files present in ./launcher (designsA…G.jsx, ThemeTrial.jsx) and shows
 * them with the floating switcher (`?design=1..11`, remembered for the tab). A production build,
 * and a checkout without those files, shows Learning curve alone.
 *
 * Colours are DESIGN.md roles (--ff-* in console.css); type follows CLT Connect (Poppins, bold
 * figures). The market backdrop behind it is ConsoleLayout's.
 */

const CHOSEN = LAUNCHER_E[0];
const DESIGN_KEY = 'ff-launcher-design';

// Development only: every trial design file and the theme trial, if they exist on this machine.
const TRIAL_FILES = import.meta.env.DEV ? import.meta.glob('./launcher/designs*.jsx') : {};
const THEME_TRIAL = import.meta.env.DEV ? import.meta.glob('./launcher/ThemeTrial.jsx') : {};

/** The trial designs in file order (A, B, C, E, F, G gives the eleven, numbered as before). */
function useTrials() {
  const [trials, setTrials] = useState(null);
  const [Theme, setTheme] = useState(null);
  useEffect(() => {
    const paths = Object.keys(TRIAL_FILES).sort();
    if (paths.length < 2) return undefined;
    let alive = true;
    Promise.all(paths.map((p) => TRIAL_FILES[p]())).then((mods) => {
      if (!alive) return;
      setTrials(mods.flatMap((m) => Object.entries(m).filter(([k]) => k.startsWith('LAUNCHER_')).flatMap(([, v]) => v)));
    });
    const themePath = Object.keys(THEME_TRIAL)[0];
    if (themePath) THEME_TRIAL[themePath]().then((m) => { if (alive) setTheme(() => m.default); });
    return () => { alive = false; };
  }, []);
  return { trials, Theme };
}

export default function Launcher() {
  const [params, setParams] = useSearchParams();
  // The period for the windowed figures (`?days=7|30|90`), chosen on the page; 30 by default.
  const days = [7, 30, 90].includes(Number(params.get('days'))) ? Number(params.get('days')) : 30;
  const c = { ...useLauncherData(days), setDays: (d) => setParams((p) => { p.set('days', String(d)); return p; }, { replace: true }) };
  const { trials, Theme } = useTrials();

  const chosenIndex = trials ? Math.max(0, trials.indexOf(CHOSEN)) : 0;
  let index = chosenIndex;
  if (trials) {
    let remembered = 0;
    try { remembered = Number(sessionStorage.getItem(DESIGN_KEY)) || 0; } catch { /* private mode */ }
    const asked = Number(params.get('design')) || remembered || chosenIndex + 1;
    index = Math.min(trials.length, Math.max(1, asked)) - 1;
  }
  const { Component, bg, align } = trials ? trials[index] : CHOSEN;
  useEffect(() => {
    if (!trials) return;
    try { sessionStorage.setItem(DESIGN_KEY, String(index + 1)); } catch { /* private mode */ }
  }, [trials, index]);

  return (
    // Centred in the space under the top bar, so a tall screen does not leave the bottom half empty
    // and a short one still scrolls (min-height, never a fixed height).
    <div className={`ff-launch mx-auto flex min-h-[calc(100dvh-64px-2.5rem)] w-full flex-col pb-20 lg:min-h-[calc(100dvh-64px-3rem)] ${align === 'top' ? 'max-w-[1480px] justify-start pt-8' : 'max-w-[1400px] justify-center pt-6'}`}>
      <LauncherBackdrop kind={bg} />
      <Component key={trials ? index : 'chosen'} c={c} />
      {Theme && <Theme />}
      {trials && <DesignSwitcher designs={trials} index={index} onPick={(i) => setParams((p) => { p.set('design', String(i + 1)); return p; }, { replace: true })} />}
    </div>
  );
}
