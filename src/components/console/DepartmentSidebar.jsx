import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ChevronRight, Pin, PinOff, X } from 'lucide-react';
import { LAUNCHER_PATH, activeSubpage, itemForPath, subpageHref } from '@/constants/departments';
import { cn } from '@/lib/utils';

/**
 * The team's own pages, drawn the way CLT Connect draws its department rail, in DESIGN.md colours.
 *
 * Two states of one design: floating (a slim icon rail that opens while you point at it) and
 * pinned (held open). Either way the page makes room for the open rail. The pin is remembered. Below the lg breakpoint the same rail opens as a drawer from the top bar's menu.
 */

const PIN_KEY = 'ff-console-rail-pinned';
const OPEN_MS = 170; // wait this long after the pointer arrives, so crossing the rail does not open it
const CLOSE_MS = 380;
const EASE = 'ease-[cubic-bezier(0.22,1,0.36,1)]';
const WIDTH_OPEN = '16.5rem';
const WIDTH_CLOSED = '4.25rem';

const readPinned = () => {
  try { return localStorage.getItem(PIN_KEY) === '1'; } catch { return false; }
};

export default function DepartmentSidebar({ department, showLauncher, open: drawerOpen, onClose }) {
  const [pinned, setPinned] = useState(readPinned);
  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    try { localStorage.setItem(PIN_KEY, next ? '1' : '0'); } catch { /* private mode: not remembered */ }
  };

  return (
    <>
      <Rail department={department} showLauncher={showLauncher} pinned={pinned} onTogglePin={togglePin} />
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-[rgba(3,10,23,0.48)]" onClick={onClose} aria-label="Close menu" />
          <motion.div
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            className="absolute inset-y-0 left-0"
          >
            <Rail department={department} showLauncher={showLauncher} drawer onClose={onClose} />
          </motion.div>
        </div>
      )}
    </>
  );
}

function Rail({ department, showLauncher, pinned = false, onTogglePin, drawer = false, onClose }) {
  const { pathname, search } = useLocation();
  const [hover, setHover] = useState(false);
  const open = drawer || pinned || hover;
  const [expanded, setExpanded] = useState({});
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const later = (fn, ms) => { clearTimeout(timer.current); timer.current = setTimeout(fn, ms); };
  const arrive = () => later(() => setHover(true), OPEN_MS);
  const depart = () => later(() => setHover(false), CLOSE_MS);

  const active = itemForPath(department, pathname);
  const home = showLauncher ? LAUNCHER_PATH : department.items[0].path;
  const label = cn(
    'whitespace-nowrap opacity-0 transition-opacity duration-200',
    'group-data-[open=true]/rail:opacity-100 group-data-[open=true]/rail:delay-150',
  );
  const done = () => { if (drawer) onClose?.(); };
  const DeptIcon = department.icon;

  const nav = (
    <nav
      aria-label={`${department.name} pages`}
      data-open={open}
      onMouseEnter={() => { if (!pinned && !drawer) arrive(); }}
      onMouseLeave={() => { if (!pinned && !drawer) depart(); }}
      onFocus={() => { clearTimeout(timer.current); setHover(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHover(false); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { setHover(false); done(); } }}
      style={{ width: open ? WIDTH_OPEN : WIDTH_CLOSED }}
      className={cn(
        'group/rail flex flex-col overflow-hidden rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-2',
        'shadow-[0_16px_40px_-12px_rgba(0,84,148,0.28)] dark:shadow-none',
        'transition-[width] duration-300 will-change-[width] [contain:layout_paint]', EASE,
        drawer ? 'h-full rounded-l-none' : 'absolute bottom-3 left-2.5 top-2',
      )}
    >
      {/* The brand sits at the top of the rail: the "f" mark while slim, the wordmark when open. */}
      <Link to={home} state={{ department: department.id }} onClick={done} aria-label="FunFin, all teams" className="relative mb-1 flex h-14 shrink-0 items-center rounded-xl pl-[7px]">
        <span className={cn('absolute left-[7px] transition-opacity duration-200', open ? 'opacity-0' : 'opacity-100')}>
          <img src="/branding/mark-light.png" alt="" className="block h-[38px] w-[38px] dark:hidden" draggable={false} />
          <img src="/branding/mark-dark.png" alt="" className="hidden h-[38px] w-[38px] dark:block" draggable={false} />
        </span>
        <span className={label}>
          <img src="/branding/wordmark-light.png" alt="FunFin" className="block h-8 w-auto dark:hidden" draggable={false} />
          <img src="/branding/wordmark-dark.png" alt="FunFin" className="hidden h-8 w-auto dark:block" draggable={false} />
        </span>
      </Link>

      {/* Back to the launcher, and the way to dock the rail open */}
      <div className="flex h-12 shrink-0 items-center">
        {showLauncher ? (
          <Link
            to={LAUNCHER_PATH}
            onClick={done}
            title="All teams"
            className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl pl-[15px] pr-2 text-sm text-[var(--ff-text-2)] transition-colors hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className={label}>All teams</span>
          </Link>
        ) : <span className="flex-1" />}
        {drawer ? (
          <button type="button" onClick={onClose} aria-label="Close menu" className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => { if (pinned) { clearTimeout(timer.current); setHover(true); } onTogglePin?.(); }}
            aria-label={pinned ? 'Unpin the sidebar' : 'Pin the sidebar open'}
            aria-pressed={pinned}
            title={pinned ? 'Unpin' : 'Pin it open'}
            className={cn(
              'mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--ff-text-2)] transition-[opacity,color,background-color] duration-200 hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]',
              'opacity-0 group-data-[open=true]/rail:opacity-100 group-data-[open=true]/rail:delay-100',
              pinned && 'text-[var(--ff-link)]',
            )}
          >
            {pinned ? <PinOff className="h-4 w-4" aria-hidden="true" /> : <Pin className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>

      {/* Which team this is */}
      <div className="flex h-14 shrink-0 items-center gap-3 pl-[15px]">
        <span className="flex h-10 w-5 shrink-0 items-center justify-center text-[var(--ff-link)]">
          <DeptIcon className="h-7 w-7 shrink-0" strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span className={cn(label, 'min-w-0')}>
          <span className="block text-[15px] font-semibold leading-tight text-[var(--ff-text-1)]">{department.name}</span>
          <span className="block text-xs text-[var(--ff-text-2)]">{department.items.length} pages</span>
        </span>
      </div>
      <div className="mx-2 my-2 h-px shrink-0 bg-[var(--ff-border)]" />

      <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {department.items.map((item, i) => {
          const subs = item.subpages;
          const isActive = active?.path === item.path;
          const unfolded = !!subs && (expanded[item.path] ?? isActive);
          const activeSub = isActive ? activeSubpage(item, pathname, search) : null;
          const ItemIcon = item.icon;
          // Long teams (Admin) keep their sections: a label while open, a hairline while slim.
          const heading = item.group && item.group !== department.items[i - 1]?.group ? item.group : null;
          return (
            <li key={item.path + item.name}>
              {heading && (
                <div className={cn('relative h-5', i > 0 ? 'mb-1 mt-2' : 'mb-1')}>
                  {i > 0 && <span className="absolute inset-x-3 top-1/2 h-px bg-[var(--ff-border)] transition-opacity duration-200 group-data-[open=true]/rail:opacity-0" />}
                  <p className={cn(label, 'px-[15px] text-[10.5px] font-semibold uppercase leading-5 tracking-[0.12em] text-[var(--ff-text-3)]')}>{heading}</p>
                </div>
              )}
              <div className="relative">
                <NavLink
                  to={item.path}
                  state={{ department: department.id }}
                  title={item.name}
                  onClick={done}
                  className={cn(
                    'group/item relative isolate flex h-11 items-center gap-3 rounded-2xl pl-[15px] text-[14px] font-medium transition-colors',
                    subs ? 'pr-11' : 'pr-3',
                    isActive ? 'text-white' : 'text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`rail-chip-${department.id}${drawer ? '-drawer' : ''}`}
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 rounded-2xl bg-[var(--ff-primary)] shadow-[0_8px_24px_-8px_rgba(0,84,148,0.75)] dark:shadow-none"
                      transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
                    />
                  )}
                  {ItemIcon && (
                    <ItemIcon className={cn('h-5 w-5 shrink-0 transition-transform duration-300 group-hover/item:scale-110', EASE)} strokeWidth={1.8} aria-hidden="true" />
                  )}
                  <span className={cn(label, 'truncate')}>{item.name}</span>
                </NavLink>
                {subs && (
                  <button
                    type="button"
                    aria-label={`${unfolded ? 'Fold' : 'Unfold'} ${item.name}`}
                    aria-expanded={unfolded}
                    onClick={() => setExpanded((e) => ({ ...e, [item.path]: !unfolded }))}
                    className={cn(
                      'absolute right-1.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg opacity-0 transition-[opacity,background-color] duration-200',
                      'group-data-[open=true]/rail:opacity-70 group-data-[open=true]/rail:delay-100 group-data-[open=true]/rail:hover:opacity-100',
                      isActive ? 'text-white hover:bg-white/15' : 'text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]',
                    )}
                  >
                    <ChevronRight className={cn('h-4 w-4 transition-transform duration-300', EASE, unfolded && 'rotate-90')} aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* The sub-pages: the row's height eases open, so the items below slide down with it. */}
              {subs && (
                <div
                  className={cn(
                    'grid transition-[grid-template-rows,opacity] duration-300', EASE,
                    unfolded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                    'group-data-[open=false]/rail:grid-rows-[0fr] group-data-[open=false]/rail:opacity-0',
                  )}
                >
                  <ul className="ml-[1.55rem] min-h-0 overflow-hidden border-l border-[var(--ff-border)] pl-2">
                    {subs.map((s) => {
                      const on = activeSub?.key === s.key;
                      const SubIcon = s.icon;
                      return (
                        <li key={s.key} className="py-px first:pt-1 last:pb-1">
                          <Link
                            to={subpageHref(item, s)}
                            state={{ department: department.id }}
                            onClick={done}
                            tabIndex={unfolded && open ? undefined : -1}
                            aria-current={on ? 'page' : undefined}
                            className={cn(
                              'flex h-9 items-center gap-2.5 whitespace-nowrap rounded-xl pl-3 pr-2 text-[13px] transition-colors',
                              on ? 'bg-[var(--ff-primary-soft)] font-medium text-[var(--ff-on-primary-soft)]' : 'text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] hover:text-[var(--ff-text-1)]',
                            )}
                          >
                            {SubIcon && <SubIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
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
      </ul>
    </nav>
  );

  if (drawer) return <div className="h-full">{nav}</div>;

  // The aside makes room for the rail whenever it is open (hovered or pinned), so the page moves
  // over with it instead of sitting underneath, as CLT Connect's rail does.
  return (
    <aside className={cn('sticky top-0 z-40 hidden h-screen shrink-0 transition-[width] duration-300 lg:block', EASE, open ? 'w-[17.5rem]' : 'w-[5.25rem]')}>
      {nav}
    </aside>
  );
}
