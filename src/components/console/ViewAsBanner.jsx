import { useState } from 'react';
import { Eye, LogOut } from 'lucide-react';
import { api } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { ROLE_LABELS } from '@/constants/departments';

/**
 * Across the top of a "view as" tab: whose panel this is, who is looking, and Exit. Exit ends the
 * session on the server (the token stops working everywhere) and returns to your own session.
 */
export default function ViewAsBanner() {
  const { admin, impersonator, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!impersonator) return null;

  const exit = async () => {
    setBusy(true);
    try { await api.post('/admin-auth/impersonation/stop'); } catch { /* already ended */ }
    logout();
  };

  const role = String(admin?.role || '').toLowerCase();
  return (
    <div role="status" className="relative z-20 flex items-center justify-between gap-3 bg-[var(--ff-warning-soft)] px-4 py-2 text-[13px] text-[var(--ff-on-warning-soft)] md:px-6 lg:px-8">
      <span className="flex min-w-0 items-center gap-2">
        <Eye className="h-4 w-4 shrink-0" aria-hidden />
        <span className="truncate">
          Viewing as <strong className="font-semibold">{admin?.fullName}</strong> ({ROLE_LABELS[role] || role}).
          {' '}Everything you do is recorded as {impersonator.email}.
        </span>
      </span>
      <button
        type="button"
        onClick={exit}
        disabled={busy}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-current/30 px-3 py-1 font-semibold transition-colors hover:bg-[var(--ff-surface)]"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden /> {busy ? 'Ending…' : 'Exit'}
      </button>
    </div>
  );
}
