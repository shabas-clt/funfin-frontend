import Cookies from 'js-cookie';

/**
 * Where the panel's sign-in token lives.
 *
 * Your own session: the `ff_admin_token` cookie, shared by every tab.
 * A super admin's "view as" session: sessionStorage in the one tab opened for it, so it never
 * replaces the super admin's own session in their other tabs, and closing the tab drops it.
 */
export const COOKIE_KEY = 'ff_admin_token';
const VIEW_AS_KEY = 'ff_view_as_token';

export function isViewingAs() {
  try { return Boolean(sessionStorage.getItem(VIEW_AS_KEY)); } catch { return false; }
}

export function getToken() {
  try {
    const viewAs = sessionStorage.getItem(VIEW_AS_KEY);
    if (viewAs) return viewAs;
  } catch { /* storage blocked */ }
  return Cookies.get(COOKIE_KEY);
}

export function setViewAsToken(token) {
  sessionStorage.setItem(VIEW_AS_KEY, token);
}

/** Your own session's token (after sign-in or a password change). */
export function setOwnToken(token) {
  Cookies.set(COOKIE_KEY, token, {
    expires: 1,
    secure: location.protocol === 'https:',
    sameSite: 'strict',
  });
}

/** Forget this tab's token: only the view-as one if this tab holds one, else your own. */
export function clearToken() {
  if (isViewingAs()) {
    sessionStorage.removeItem(VIEW_AS_KEY);
    return;
  }
  Cookies.remove(COOKIE_KEY);
}
