import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronRight, KeyRound, LayoutGrid, LogOut, Menu, Moon, Sun } from 'lucide-react';
import ChangePasswordDialog from './ChangePasswordDialog';
import Swal from 'sweetalert2';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/api/axios';
import { LAUNCHER_PATH, ROLE_LABELS } from '@/constants/departments';

const initials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'F';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

/**
 * The bar across the top of the console: where you are (department, then page), the theme switch
 * and your account. On the home screen it carries the logo, since there is no sidebar.
 */
export default function TopBar({ department, page, showLauncher, onMenu }) {
  const { theme, toggle } = useTheme();
  const { admin, logout, impersonator } = useAuth();
  const [changing, setChanging] = useState(false);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const name = admin?.fullName || 'Staff';
  const role = String(admin?.role || '').toLowerCase();

  useEffect(() => {
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const signOut = async () => {
    setOpen(false);
    const result = await Swal.fire({
      title: 'Log out now?',
      text: 'This signs your account out on every browser and device.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: 'var(--ff-loss-fill)',
      cancelButtonColor: 'var(--ff-text-2)',
      confirmButtonText: 'Yes, log out',
    });
    if (!result.isConfirmed) return;
    // End the session on the server too (compliance report S2). Best effort.
    try { await api.post('/admin-auth/logout'); } catch { /* already signed out */ }
    logout();
    navigate('/auth/login', { replace: true });
  };

  return (
    // No divider under the bar: it floats on the canvas (clear on the home screen, so the home
    // screen's own background runs to the top). Its contents keep to the page's width and
    // side padding as ConsoleLayout's <main> (1600 px), so the breadcrumb and the account line up with the
    // content's edges on every screen size.
    <header className={`sticky top-0 z-10 px-4 sm:px-6 lg:px-8 ${department ? 'bg-[rgba(246,248,252,0.9)] backdrop-blur-md dark:bg-[rgba(6,16,29,0.9)]' : ''}`}>
      <div className={`mx-auto flex h-[64px] w-full max-w-[1600px] items-center justify-between gap-3 ${department ? '' : 'ff-home-bar'}`}>
      <div className="flex min-w-0 items-center gap-3">
        {department && (
          <button type="button" onClick={onMenu} className="-ml-1 rounded-lg p-2 text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)] lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
        )}
        {!department && (
          <Link to={showLauncher ? LAUNCHER_PATH : '/'} className="flex shrink-0 items-center">
            <img src="/branding/wordmark-light.png" alt="FunFin" className="ff-logo-light block h-8 w-auto dark:hidden" />
            <img src="/branding/wordmark-dark.png" alt="FunFin" className="ff-logo-dark hidden h-8 w-auto dark:block" />
          </Link>
        )}
        {department && (
          // FunFin's signature: where you are, drawn as numbered steps on a line (team, then page),
          // the same steps the home screen's learning curve uses.
          <nav aria-label="Breadcrumb" className="ff-steps flex min-w-0 items-center text-[13px] font-medium">
            <span className="flex min-w-0 items-center gap-2">
              <span className={`ff-step ${page ? '' : 'ff-step-on'}`}>1</span>
              <span className={`truncate ${page ? 'text-[var(--ff-text-2)]' : 'text-[var(--ff-text-1)]'}`}>{department.name}</span>
            </span>
            {page && <span className="ff-step-line" aria-hidden="true" />}
            {page && (
              <span className="flex min-w-0 items-center gap-2">
                <span className="ff-step ff-step-on">2</span>
                <span className="truncate text-[var(--ff-text-1)]">{page.name}</span>
              </span>
            )}
          </nav>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {showLauncher && department && (
          <Link
            to={LAUNCHER_PATH}
            className="hidden items-center gap-1.5 rounded-lg border border-[var(--ff-border)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--ff-text-2)] transition-colors hover:border-[var(--ff-border-strong)] hover:text-[var(--ff-text-1)] sm:flex"
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Teams
          </Link>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label="Toggle theme"
          className="rounded-full p-2 text-[var(--ff-text-2)] transition-colors hover:bg-[var(--ff-hover)]"
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-[var(--ff-hover)]"
            aria-haspopup="menu"
            aria-expanded={open}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ff-primary)] text-[12px] font-semibold text-white">
              {initials(name)}
            </span>
            <span className="hidden text-left leading-tight md:block">
              <span className="block max-w-[140px] truncate text-[13px] font-semibold text-[var(--ff-text-1)]">{name}</span>
              <span className="block text-[11px] font-medium text-[var(--ff-text-2)]">{ROLE_LABELS[role] || role}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-[var(--ff-text-3)] md:block" />
          </button>
          <AnimatePresence>
            {open && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="ff-card absolute right-0 mt-2 w-60 overflow-hidden rounded-xl"
              >
                <div className="border-b border-[var(--ff-border)] px-4 py-3">
                  <p className="truncate text-[13px] font-semibold text-[var(--ff-text-1)]">{name}</p>
                  <p className="truncate text-[12px] text-[var(--ff-text-2)]">{admin?.email}</p>
                  <span className="mt-2 inline-flex rounded-md border border-[var(--ff-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--ff-text-2)]">
                    {ROLE_LABELS[role] || role}
                  </span>
                </div>
                {impersonator ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      setOpen(false);
                      try { await api.post('/admin-auth/impersonation/stop'); } catch { /* already ended */ }
                      logout();
                    }}
                    className="flex w-full items-center gap-2 px-4 py-3 text-left text-[13px] font-semibold text-[var(--ff-text-1)] transition-colors hover:bg-[var(--ff-hover)]"
                  >
                    <LogOut className="h-4 w-4" /> Exit view as
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setOpen(false); setChanging(true); }}
                      className="flex w-full items-center gap-2 border-b border-[var(--ff-border)] px-4 py-3 text-left text-[13px] font-medium text-[var(--ff-text-1)] transition-colors hover:bg-[var(--ff-hover)]"
                    >
                      <KeyRound className="h-4 w-4 text-[var(--ff-text-2)]" /> Change password
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={signOut}
                      className="flex w-full items-center gap-2 px-4 py-3 text-left text-[13px] font-semibold text-[var(--ff-loss)] transition-colors hover:bg-[var(--ff-hover)]"
                    >
                      <LogOut className="h-4 w-4" /> Log out
                    </button>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      </div>
      {changing && <ChangePasswordDialog onClose={() => setChanging(false)} />}
    </header>
  );
}
