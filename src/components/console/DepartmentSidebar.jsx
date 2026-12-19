import { useMemo, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ChevronRight, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';
import { LAUNCHER_PATH, activeSubpage, itemForPath, subpageHref } from '@/constants/departments';
import TeamArt, { hasTeamArt } from '@/pages/console/launcher/TeamArt';
import { THEMES, artCss } from '@/pages/console/launcher/themes';

// The team picture in the home screen's colours (Logo Balance), so it looks the same here.
const TEAM_ART_CSS = artCss(THEMES[0], '.ff-side-art');
import { cn } from '@/lib/utils';

/**
 * Text sizes follow CLT Connect's sidebar (2026-12-11): pages 14 px medium in 44 px rows with 20 px
 * icons, sub-pages 13 px medium in 36 px rows with their own icons, the team's name 15 px semibold
 * over a 12 px page count, and "All teams" 14 px medium. The current page keeps the same weight.
 *
 * FunFin's sidebar (2026-12-11; restyled from the floating hover rail taken from CLT Connect). The
 * same contents as before (the brand, the way back to All teams, the team, its pages and
 * sub-pages), drawn as one full-height panel: the team's name and page count, a "Find a page"
 * filter for long teams, section headings, sub-pages as an indented tree, and the current page as
 * a soft fill with a sapphire-to-gold bar. It folds to its icons (remembered) and never opens on
 * hover.
 *
 * Below the lg breakpoint the same panel opens as a drawer from the top bar's menu.
 */

const COLLAPSE_KEY = 'ff-console-sidebar-collapsed';
const readCollapsed = () => {
  try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
};

export default function DepartmentSidebar({ department, showLauncher, open: drawerOpen, onClose }) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0'); } catch { /* private mode: not remembered */ }
  };
  return (
    <>
      <aside className={cn('sticky top-0 z-40 hidden h-screen shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block', collapsed ? 'w-[68px]' : 'w-[256px]')}>
        <Sidebar department={department} showLauncher={showLauncher} collapsed={collapsed} onToggle={toggle} />
      </aside>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-[rgba(3,10,23,0.48)]" onClick={onClose} aria-label="Close menu" />
          <motion.div initial={{ x: -320 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 38 }} className="absolute inset-y-0 left-0 w-[268px]">
            <Sidebar department={department} showLauncher={showLauncher} drawer onClose={onClose} />
          </motion.div>
        </div>
      )}
    </>
  );
}

function Sidebar({ department, showLauncher, collapsed = false, onToggle, drawer = false, onClose }) {
  const done = () => { if (drawer) onClose?.(); };
  return <PagePanel department={department} showLauncher={showLauncher} onPick={done} drawer={drawer} onClose={onClose} onToggle={onToggle} slim={collapsed && !drawer} />;
}

/** The current team's pages, with a filter, its sections and a tree of sub-pages. */
function PagePanel({ department, showLauncher, onPick, drawer, onClose, onToggle, slim }) {
  const { pathname, search } = useLocation();
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState({});
  const active = itemForPath(department, pathname);
  const term = q.trim().toLowerCase();
  const items = useMemo(() => (term
    ? department.items.filter((it) => it.name.toLowerCase().includes(term) || (it.group || '').toLowerCase().includes(term) || it.subpages?.some((s) => s.label.toLowerCase().includes(term)))
    : department.items), [department.items, term]);
  const DeptIcon = department.icon;

  return (
    <nav aria-label={`${department.name} pages`} className="ff-pages flex h-full min-w-0 flex-col border-r border-[var(--ff-border)]">
      {/* Brand, and the way to fold the panel */}
      <div className={cn('flex h-16 shrink-0 items-center', slim ? 'justify-center' : 'justify-between pl-5 pr-3')}>
        <Link to={showLauncher ? LAUNCHER_PATH : department.items[0].path} onClick={onPick} aria-label="FunFin, all teams" className="flex items-center">
          {/* ff-logo-light for light surfaces, ff-logo-dark for dark ones (styles/ink.css picks the
              dark one wherever its panel is dark, whatever the theme). */}
          {slim ? (
            <>
              <img src="/branding/mark-light.png" alt="" className="ff-logo-light h-9 w-9 dark:hidden" draggable={false} />
              <img src="/branding/mark-dark.png" alt="" className="ff-logo-dark hidden h-9 w-9 dark:block" draggable={false} />
            </>
          ) : (
            <>
              <img src="/branding/wordmark-light.png" alt="FunFin" className="ff-logo-light h-8 w-auto dark:hidden" draggable={false} />
              <img src="/branding/wordmark-dark.png" alt="FunFin" className="ff-logo-dark hidden h-8 w-auto dark:block" draggable={false} />
            </>
          )}
        </Link>
        {!slim && (drawer ? (
          <button type="button" onClick={onClose} aria-label="Close menu" className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]"><X className="h-4 w-4" /></button>
        ) : (
          <button type="button" onClick={onToggle} title="Collapse" aria-label="Collapse the sidebar" className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ff-text-3)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]"><PanelLeftClose className="h-4 w-4" /></button>
        ))}
      </div>

      {/* Back to All teams */}
      {showLauncher && (
        <div className={cn('shrink-0', slim ? 'flex justify-center' : 'px-3')}>
          <Link to={LAUNCHER_PATH} onClick={onPick} title="All teams" className={cn('flex h-11 items-center gap-3 rounded-lg text-[14px] font-medium leading-5 text-[var(--ff-text-2)] transition-colors hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]', slim ? 'w-11 justify-center' : 'px-3')}>
            <ArrowLeft className="h-5 w-5 shrink-0" />{!slim && 'All teams'}
          </Link>
        </div>
      )}

      {/* The team */}
      <div className={cn('mb-2 mt-1 flex shrink-0 items-center gap-2.5', slim ? 'justify-center' : 'mx-3 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-canvas)] p-2.5')} title={slim ? department.name : undefined}>
        {/* The team's picture from the home screen's team cards; its plain icon where it has none. */}
        {hasTeamArt(department.id)
          ? <span className="ff-side-art flex h-10 w-12 shrink-0 items-center justify-center"><style>{TEAM_ART_CSS}</style><TeamArt id={department.id} width={slim ? 44 : 50} /></span>
          : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]"><DeptIcon className="h-[18px] w-[18px]" strokeWidth={1.9} /></span>}
        {!slim && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold leading-[18.75px] text-[var(--ff-text-1)]">{department.name}</span>
            <span className="block text-[12px] font-medium leading-4 text-[var(--ff-text-2)]">{department.items.length} {department.items.length === 1 ? 'page' : 'pages'}</span>
          </span>
        )}
      </div>

      {!slim && department.items.length > 7 && (
        <label className="mx-3 mb-2 flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-canvas)] px-2.5 focus-within:border-[var(--ff-primary)]">
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ff-text-3)]" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a page" aria-label="Find a page" className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--ff-text-1)] !shadow-none !outline-none placeholder:text-[var(--ff-text-3)]" style={{ backgroundImage: 'none' }} />
        </label>
      )}

      <ul className={cn('ff-side-scroll flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pb-4', slim ? 'px-2.5' : 'px-3')}>
        {items.map((item, i) => {
          const isActive = active?.path === item.path;
          const subs = item.subpages;
          const unfolded = !!subs && !slim && (term ? true : (expanded[item.path] ?? isActive));
          const activeSub = isActive ? activeSubpage(item, pathname, search) : null;
          const heading = item.group && item.group !== items[i - 1]?.group ? item.group : null;
          const Icon = item.icon;
          return (
            <li key={item.path + item.name}>
              {heading && (slim
                ? (i > 0 && <span className="mx-auto my-2 block h-px w-6 bg-[var(--ff-border)]" aria-hidden="true" />)
                : <p className="px-2.5 pb-1 pt-4 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--ff-text-3)]">{heading}</p>)}
              <div className="relative">
                <NavLink
                  to={item.path}
                  state={{ department: department.id }}
                  onClick={onPick}
                  title={slim ? item.name : undefined}
                  className={cn('ff-page relative flex h-11 items-center gap-3 rounded-lg text-[14px] font-medium leading-[21px] transition-colors', slim ? 'justify-center' : cn('pl-3', subs ? 'pr-10' : 'pr-3'), isActive ? 'ff-page-on text-[var(--ff-on-primary-soft)]' : 'text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]')}
                >
                  {Icon && <Icon className={cn('h-5 w-5 shrink-0', isActive ? 'text-[var(--ff-link)]' : '')} strokeWidth={1.8} aria-hidden="true" />}
                  {!slim && <span className="truncate">{item.name}</span>}
                </NavLink>
                {subs && !slim && (
                  <button
                    type="button"
                    aria-label={`${unfolded ? 'Fold' : 'Unfold'} ${item.name}`}
                    aria-expanded={unfolded}
                    onClick={() => setExpanded((e) => ({ ...e, [item.path]: !unfolded }))}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ff-text-3)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]"
                  >
                    <ChevronRight className={cn('h-4 w-4 transition-transform duration-200', unfolded && 'rotate-90')} aria-hidden="true" />
                  </button>
                )}
              </div>
              {subs && (
                <div className={cn('grid transition-[grid-template-rows,opacity] duration-300', unfolded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}>
                  <ul className="ml-[21px] min-h-0 overflow-hidden border-l border-[var(--ff-border)] pl-2">
                    {subs.map((s) => {
                      const on = activeSub?.key === s.key;
                      return (
                        <li key={s.key} className="relative py-px first:pt-1 last:pb-1">
                          <span className={cn('absolute -left-2 top-1/2 h-px w-2', on ? 'bg-[var(--ff-primary)]' : 'bg-[var(--ff-border)]')} aria-hidden="true" />
                          <Link
                            to={subpageHref(item, s)}
                            state={{ department: department.id }}
                            onClick={onPick}
                            tabIndex={unfolded ? undefined : -1}
                            aria-current={on ? 'page' : undefined}
                            className={cn('flex h-9 items-center gap-2.5 rounded-md px-3 text-[13px] font-medium leading-[19.5px] transition-colors', on ? 'bg-[var(--ff-primary-soft)] text-[var(--ff-link)]' : 'text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]')}
                          >
                            {s.icon && <s.icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />}
                            <span className="truncate">{s.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
        {!items.length && <li className="px-2.5 py-3 text-[12.5px] text-[var(--ff-text-3)]">No page matches.</li>}
      </ul>
      {slim && (
        <div className="flex shrink-0 justify-center border-t border-[var(--ff-divider)] p-2">
          <button type="button" onClick={onToggle} title="Expand" aria-label="Expand the sidebar" className="flex h-9 w-10 items-center justify-center rounded-lg text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]"><PanelLeftOpen className="h-4 w-4" /></button>
        </div>
      )}
    </nav>
  );
}
