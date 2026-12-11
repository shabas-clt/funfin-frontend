// Staff panels. Admins and super admins use /admin. Mentors and marketing
// each get a courses-only panel that reuses the admin course pages.

const COURSE_PANELS = {
  mentor: '/mentor',
  marketing: '/marketing',
};

/** The panel a page is shown in, from the URL: '/mentor', '/marketing' or '/admin'. */
export function panelBasePath(pathname = '') {
  for (const base of Object.values(COURSE_PANELS)) {
    if (pathname === base || pathname.startsWith(`${base}/`)) return base;
  }
  return '/admin';
}

const HOME_BY_ROLE = {
  mentor: '/mentor/courses',
  marketing: '/marketing/dashboard',
};

/**
 * Where a role lands after sign-in, or when it opens a page it can't use. Admins and super admins
 * land on the home screen of department tiles (constants/departments.js).
 */
export function homePathForRole(role) {
  return HOME_BY_ROLE[String(role || '').toLowerCase()] || '/admin/home';
}
