import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { homePathForRole } from '@/lib/panel';
import { clearToken, setViewAsToken } from '@/lib/authToken';

/**
 * Opened in a new tab by Staff access → "View as". The token arrives in the address's #fragment
 * (never sent to a server), is moved into this tab's sessionStorage at once and wiped from the
 * address, so the super admin's own session in their other tabs is untouched.
 */
export default function ViewAsHandoff() {
  const navigate = useNavigate();
  const { beginViewAs } = useAuth();
  const [failed, setFailed] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get('t');
    window.history.replaceState(null, '', window.location.pathname);
    if (!token) { setFailed(true); return; }
    setViewAsToken(token);
    api.get('/admin-auth/profile')
      .then((res) => {
        if (!res?.admin || !res?.impersonator) throw new Error('not a view-as token');
        beginViewAs(token, res.admin, res.impersonator);
        navigate(homePathForRole(String(res.admin.role).toLowerCase()), { replace: true });
      })
      .catch(() => { clearToken(); setFailed(true); });
  }, [beginViewAs, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--ff-canvas)] p-6 font-sans">
      <div className="ff-card max-w-sm rounded-2xl p-6 text-center">
        {failed ? (
          <>
            <p className="text-[15px] font-semibold text-[var(--ff-text-1)]">This view-as link didn't work</p>
            <p className="mt-1 text-[13px] text-[var(--ff-text-2)]">It may have ended already. Start it again from Staff access.</p>
            <button type="button" onClick={() => window.close()} className="mt-4 text-[13px] font-medium text-[var(--ff-link)] hover:underline">Close this tab</button>
          </>
        ) : (
          <p className="text-[13px] text-[var(--ff-text-2)]">Opening the panel as this staff member…</p>
        )}
      </div>
    </div>
  );
}
