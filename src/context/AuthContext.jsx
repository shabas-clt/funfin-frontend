import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { clearToken, getToken, isViewingAs, setOwnToken, setViewAsToken } from '@/lib/authToken';
import { api } from '@/api/axios';
import { clearPageCache } from '@/lib/pageCache';
import { setSentryAdmin } from '@/lib/sentry';

const AuthContext = createContext(null);

const PROFILE_KEY = 'ff_admin_profile';
const AUTH_EXPIRED_EVENT = 'ff-auth-expired';
const AUTH_FORBIDDEN_EVENT = 'ff-auth-forbidden';
const TWO_FACTOR_SETUP_EVENT = 'ff-2fa-setup-required';
const SETUP_KEY = 'ff_admin_2fa_setup';

// Profile saved by the last check in this tab. With a token cookie present it
// lets the panel render at once on reload; the server check below still runs
// and logs out if the token or role is no longer valid.
const readCachedProfile = () => {
  if (!getToken()) return null;
  try {
    const raw = sessionStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [cachedProfile] = useState(readCachedProfile);
  // null = still checking, false = unauthenticated, true = authenticated
  const [isAuthenticated, setIsAuthenticated] = useState(cachedProfile ? true : null);
  const [admin, setAdmin] = useState(cachedProfile);
  // { id, email, sessionId } of the super admin when this tab is a "view as" session.
  const [impersonator, setImpersonator] = useState(null);
  // True while a staff member who must use 2FA hasn't set it up: their token
  // only reaches the setup page, so every protected route sends them there.
  const [twoFactorSetupRequired, setTwoFactorSetupRequired] = useState(
    () => sessionStorage.getItem(SETUP_KEY) === '1',
  );

  const setSetupRequired = useCallback((value) => {
    setTwoFactorSetupRequired(value);
    try {
      if (value) sessionStorage.setItem(SETUP_KEY, '1');
      else sessionStorage.removeItem(SETUP_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const logout = useCallback(() => {
    clearPageCache();
    const wasViewingAs = isViewingAs();
    clearToken();
    if (wasViewingAs) {
      // A view-as tab that ended (Exit, revoked or expired) goes back to your own session.
      sessionStorage.removeItem(PROFILE_KEY);
      window.location.assign('/admin/staff-access');
      return;
    }
    sessionStorage.removeItem(PROFILE_KEY);
    sessionStorage.removeItem(SETUP_KEY);
    setTwoFactorSetupRequired(false);
    setIsAuthenticated(false);
    setAdmin(null);
    setImpersonator(null);
  }, []);

  // Tag error reports with the signed-in admin (id and role only).
  useEffect(() => {
    setSentryAdmin(admin);
  }, [admin]);

  useEffect(() => {
    const hydrateSession = async () => {
      const token = getToken();
      if (!token) {
        setIsAuthenticated(false);
        setAdmin(null);
        return;
      }

      try {
        const res = await api.get('/admin-auth/profile');
        const profile = res?.admin || null;
        if (!profile) {
          logout();
          return;
        }

        setAdmin(profile);
        setImpersonator(res?.impersonator || null);
        setSetupRequired(Boolean(res?.twoFactorSetupRequired));
        setIsAuthenticated(true);
        try {
          sessionStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
        } catch {
          // ignore storage errors
        }
      } catch {
        logout();
      }
    };

    hydrateSession();
  }, [logout, setSetupRequired]);

  useEffect(() => {
    const handleAuthExpired = () => {
      logout();
    };

    const handleRoleForbidden = () => {
      logout();
    };

    const handleSetupRequired = () => {
      setSetupRequired(true);
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    window.addEventListener(AUTH_FORBIDDEN_EVENT, handleRoleForbidden);
    window.addEventListener(TWO_FACTOR_SETUP_EVENT, handleSetupRequired);

    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
      window.removeEventListener(AUTH_FORBIDDEN_EVENT, handleRoleForbidden);
      window.removeEventListener(TWO_FACTOR_SETUP_EVENT, handleSetupRequired);
    };
  }, [logout, setSetupRequired]);

  const login = (token, adminProfile, { setupRequired = false } = {}) => {
    clearPageCache();
    setSetupRequired(setupRequired);
    // SameSite=Strict blocks CSRF; Secure ensures HTTPS-only in prod.
    // Not HttpOnly because JS must read it for Bearer auth headers — backend should
    // ideally set the cookie directly to get true HttpOnly protection.
    setOwnToken(token);
    setIsAuthenticated(true);
    if (adminProfile) {
      setAdmin(adminProfile);
      try {
        sessionStorage.setItem(PROFILE_KEY, JSON.stringify(adminProfile));
      } catch {
        // ignore
      }
    } else {
      setAdmin(null);
    }
  };

  // A super admin opened this tab to view the panel as `profile`. The token stays in this tab.
  const beginViewAs = useCallback((token, profile, who) => {
    clearPageCache();
    setViewAsToken(token);
    setAdmin(profile);
    setImpersonator(who);
    setIsAuthenticated(true);
    try { sessionStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* ignore */ }
  }, []);

  // Your password changed: the server ended your other sessions and sent this one a new token.
  const replaceOwnToken = useCallback((token) => { if (!isViewingAs()) setOwnToken(token); }, []);

  return (
    <AuthContext.Provider value={{ isAuthenticated, admin, login, logout, twoFactorSetupRequired, impersonator, beginViewAs, replaceOwnToken }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
};
