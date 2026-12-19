import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { departmentForPath, hasLauncher, pageForPath } from '@/constants/departments';
import DepartmentSidebar from '@/components/console/DepartmentSidebar';
import ViewAsBanner from '@/components/console/ViewAsBanner';
import TopBar from '@/components/console/TopBar';
import MarketBackdrop from '@/components/console/MarketBackdrop';
import PageFallback from '@/components/shared/PageFallback';
import '@/components/console/console.css';

const CURRENT_KEY = 'ff-console-department';
const readCurrent = () => {
  try { return sessionStorage.getItem(CURRENT_KEY); } catch { return null; }
};
const writeCurrent = (id) => {
  try { sessionStorage.setItem(CURRENT_KEY, id); } catch { /* private mode */ }
};

/**
 * The staff console, for every role. On the home screen there is no sidebar, only the top bar over
 * the department tiles. Inside a department the sidebar lists that department's pages alone. Which
 * departments a role has comes from constants/departments.js; the routes and the backend still
 * decide what each role may open.
 */
export default function ConsoleLayout() {
  const { admin } = useAuth();
  const { theme } = useTheme();
  const role = admin?.role;
  const location = useLocation();
  // A shared page (Payments, Moderation, Course insights) belongs to whichever of its departments
  // you came from: the one a link said (router state), else the one you were last in.
  const preferred = location.state?.department || readCurrent();
  const department = departmentForPath(location.pathname, role, preferred);
  const page = pageForPath(department, location.pathname);
  const showLauncher = hasLauncher(role);
  const [menuOpen, setMenuOpen] = useState(false);
  const prev = useRef(location.pathname);

  useEffect(() => {
    if (department) writeCurrent(department.id);
  }, [department]);

  // Each page starts at the top; the drawer closes when you move.
  useEffect(() => {
    if (prev.current !== location.pathname) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      setMenuOpen(false);
    }
    prev.current = location.pathname;
  }, [location.pathname]);

  return (
    <div className={`ff-console relative min-h-screen font-sans text-[var(--ff-text-1)] ${department ? 'ff-glass' : ''}`}>
      <div className="ff-backdrop" aria-hidden="true" />
      <MarketBackdrop showGlyphs={!department} />
      <div className="relative z-[1] flex items-start">
        {department && (
          <DepartmentSidebar
            department={department}
            showLauncher={showLauncher}
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
          />
        )}
        <div className="min-w-0 flex-1">
          <ViewAsBanner />
          <TopBar department={department} page={page} showLauncher={showLauncher} onMenu={() => setMenuOpen(true)} />
          {/* One page width for every page, shared with the top bar: 16/24/32 px gutters, and on wide
              screens the content stops at 1600 px and centres, so no page sits flush left while
              another floats in the middle. */}
          {/* data-team and data-page let the design's stylesheet (styles/ink.css) tune a team or a page. */}
          <main
            data-team={department?.id}
            data-page={location.pathname.replace(/^\/(admin|mentor|marketing)\//, '').replace(/^courses\/[^/]+\//, 'courses/')}
            className="w-full min-w-0 px-4 pb-8 pt-2 sm:px-6 lg:px-8 lg:pt-4"
          >
            <div className={`mx-auto w-full min-w-0 max-w-[1600px] ${department ? '' : 'ff-home-page'}`}>
              {/* Keyed by theme: charts read DESIGN.md's per-theme chart colours when they draw. */}
              <Suspense key={theme} fallback={<PageFallback />}>
                <Outlet />
              </Suspense>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
