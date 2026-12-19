import { useSearchParams } from 'react-router-dom';
import useLauncherData from './launcher/useLauncherData';
import TeamHome from './TeamHome';

/**
 * The Teams home screen for admins and super admins, the page you land on after signing in: a
 * greeting, the day's key figures, then one tile per team (Management, Super admin, Admin, IT,
 * Marketing, as the role allows). The whole tile opens that team's pages.
 *
 * The layout is TeamHome, drawn as the Ink design's wide team tiles (styles/ink.css, chosen on
 * 2026-12-19). It replaces "Learning curve" (launcher/designsE.jsx).
 */
export default function Launcher() {
  const [params, setParams] = useSearchParams();
  // The period for the windowed figures (`?days=7|30|90`), chosen on the page; 30 by default.
  const days = [7, 30, 90].includes(Number(params.get('days'))) ? Number(params.get('days')) : 30;
  const c = { ...useLauncherData(days), setDays: (d) => setParams((p) => { p.set('days', String(d)); return p; }, { replace: true }) };
  return <TeamHome c={c} />;
}
