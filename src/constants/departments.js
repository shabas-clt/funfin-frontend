import {
  BarChart3, BookOpen, GraduationCap, Award, UserRound, ShieldCheck, CreditCard, Coins, Tag, Banknote,
  Gamepad2, Bell, Share2, PieChart, ListChecks, ShieldAlert, MessageSquare, FolderTree, Layers,
  CandlestickChart, LineChart, Activity, Trophy, Cpu, Key, LayoutDashboard, Megaphone, Presentation,
  Users, Server, Crown, Briefcase, Star, KeyRound, FlaskConical, Newspaper,
} from 'lucide-react';

/**
 * The console's department registry: the one place that says which page lives where and who sees it.
 *
 * The teams are FunFin's staff roles: Management, Super admin, Admin, IT and Marketing. Each holds the work that
 * role actually does, so a staff member finds their tile at once. A page two teams use sits in both
 * (Payments in Super admin and Admin; Courses in Admin and Marketing). The console remembers which
 * team you came from, so opening a shared page keeps you in your own sidebar (ConsoleLayout).
 * `group` splits a long sidebar into labelled sections.
 *
 * Every path is a route that already exists, so grouping pages here changes no access boundary: the
 * backend still decides what each role may read or change. `roles` lists the staff roles that see a
 * team: super admins see all four, admins see Admin, IT and Marketing, and the marketing role and
 * mentors each have the one team that matches their work and land straight inside it.
 */

export const ACCENTS = {
  sapphire: { from: '#0057A4', to: '#3B8CFF', soft: 'rgba(0, 87, 164, 0.12)', text: '#3B8CFF' },
  gold: { from: '#E5A800', to: '#FDCC03', soft: 'rgba(253, 204, 3, 0.16)', text: '#D99E00' },
  teal: { from: '#008C8A', to: '#00C2BF', soft: 'rgba(0, 170, 167, 0.14)', text: '#00AAA7' },
  emerald: { from: '#059669', to: '#34D399', soft: 'rgba(16, 185, 129, 0.14)', text: '#10B981' },
  rose: { from: '#E11D48', to: '#FF3B69', soft: 'rgba(255, 59, 105, 0.13)', text: '#FF3B69' },
  violet: { from: '#5B4BDB', to: '#8B7CF6', soft: 'rgba(124, 108, 246, 0.14)', text: '#7C6CF6' },
  slate: { from: '#334155', to: '#64748B', soft: 'rgba(100, 116, 139, 0.16)', text: '#64748B' },
};

const ADMIN_ROLES = ['superadmin', 'admin'];

// Every page of the console, grouped as the old sidebar was. The Super admin and Admin teams both
// hold all of it: admins carry the same responsibilities as super admins (user, 2026-12-10).
const FULL_CONSOLE = [
  { group: 'Overview', name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
  { group: 'Management', name: 'Admins', path: '/admin/admins', icon: ShieldCheck },
  { group: 'Management', name: 'Mentors', path: '/admin/mentors', icon: UserRound },
  { group: 'Management', name: 'Students', path: '/admin/students', icon: Users },
  { group: 'Management', name: 'Courses', path: '/admin/courses', icon: BookOpen },
  { group: 'Management', name: 'Certificates', path: '/admin/certificates', icon: Award },
  { group: 'Commerce', name: 'Payments', path: '/admin/payments', icon: CreditCard },
  { group: 'Commerce', name: 'FunCoin', path: '/admin/funcoin', icon: Coins },
  { group: 'Commerce', name: 'Coupons', path: '/admin/coupons', icon: Tag },
  { group: 'Engagement', name: 'Live chart', path: '/admin/live-chart', icon: LineChart },
  { group: 'Engagement', name: 'Gamification', path: '/admin/gamification', icon: Gamepad2 },
  { group: 'Engagement', name: 'Notifications', path: '/admin/notifications', icon: Bell },
  { group: 'Community', name: 'Moderation', path: '/admin/moderation', icon: ShieldAlert },
  // Memes' sub-pages are its own routes (`path`), not `?tab=` keys, matching the page's tab strip.
  {
    group: 'Community', name: 'Memes', path: '/admin/memes', icon: MessageSquare,
    subpages: [
      { key: 'all', label: 'All memes', path: '/admin/memes', icon: MessageSquare },
      { key: 'posting', label: 'Posting categories', path: '/admin/memes/posting-categories', icon: FolderTree },
      { key: 'content', label: 'Content categories', path: '/admin/memes/content-categories', icon: Layers },
    ],
  },
  { group: 'Community', name: 'Referral config', path: '/admin/referrals/config', icon: Share2 },
  { group: 'Community', name: 'Referral records', path: '/admin/referrals/records', icon: ListChecks },
  { group: 'Community', name: 'Referral payouts', path: '/admin/referrals/payouts', icon: Banknote },
  { group: 'Community', name: 'Leaderboards', path: '/admin/leaderboards', icon: Trophy },
  { group: 'Simulation trading', name: 'Stock charts', path: '/admin/simulation/stocks', icon: CandlestickChart },
  { group: 'Simulation trading', name: 'Trades monitor', path: '/admin/simulation/trades', icon: Activity },
  { group: 'Simulation trading', name: 'Statistics', path: '/admin/simulation/stats', icon: PieChart },
  { group: 'Live engine', name: 'Engine dashboard', path: '/admin/live-engine/dashboard', icon: Cpu },
  { group: 'Live engine', name: 'Token management', path: '/admin/live-engine/tokens', icon: Key },
  // Super admins only (item `roles`): the Admin team shares this list but can't open the blog.
  { group: 'Website', name: 'Blog', path: '/admin/blog', icon: Newspaper, roles: ['superadmin'] },
];

export const DEPARTMENTS = [
  {
    id: 'management',
    name: 'Management',
    blurb: 'How FunFin is performing, read every way: overall, by module and by role, what learners say, and who works here.',
    icon: BarChart3,
    roles: ['superadmin'],
    items: [
      {
        name: 'Overview', path: '/admin/dashboard', icon: LayoutDashboard,
        subpages: [
          { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { key: 'users', label: 'Users', icon: Users },
        ],
      },
      {
        name: 'Analytics', path: '/admin/analytics', icon: Activity,
        subpages: [
          { key: 'revenue', label: 'Revenue', icon: Banknote },
          { key: 'activity', label: 'All activity', icon: Activity },
        ],
      },
      // Sub-pages are the page's own tabs (`?tab=` in the address), listed under it in the sidebar.
      {
        name: 'By module', path: '/admin/management/modules', icon: Layers,
        subpages: [
          { key: 'superadmin', label: 'Super admin', icon: Crown },
          { key: 'admin', label: 'Admin', icon: Briefcase },
          { key: 'it', label: 'IT', icon: Server },
          { key: 'marketing', label: 'Marketing', icon: Megaphone },
        ],
      },
      {
        name: 'By role', path: '/admin/management/roles', icon: Users,
        subpages: [
          { key: 'staff', label: 'Staff', icon: ShieldCheck },
          { key: 'mentors', label: 'Mentors', icon: Presentation },
          { key: 'learners', label: 'Learners', icon: UserRound },
        ],
      },
      { name: 'Reviews', path: '/admin/management/reviews', icon: Star },
      { name: 'Staff and roles', path: '/admin/admins', icon: ShieldCheck },
    ],
  },
  {
    id: 'superadmin',
    name: 'Super admin',
    blurb: 'Everything in the console, in the order of the old sidebar.',
    icon: Crown,
    roles: ['superadmin'],
    items: FULL_CONSOLE,
  },
  {
    id: 'admin',
    name: 'Admin',
    blurb: 'Running FunFin day to day: the same pages and responsibilities as a super admin.',
    icon: Briefcase,
    roles: ADMIN_ROLES,
    items: FULL_CONSOLE,
  },
  {
    id: 'it',
    name: 'IT',
    blurb: 'Staff access, course testers, the market data engine and the practice-trading simulator.',
    icon: Server,
    roles: ADMIN_ROLES,
    items: [
      // Super admins only (item `roles`): staff passwords and view as.
      { group: 'Access', name: 'Staff access', path: '/admin/staff-access', icon: KeyRound, roles: ['superadmin'] },
      { group: 'Access', name: 'Course testers', path: '/admin/course-testers', icon: FlaskConical },
      { group: 'Market data', name: 'Live engine', path: '/admin/live-engine/dashboard', icon: Cpu },
      { group: 'Market data', name: 'Tokens', path: '/admin/live-engine/tokens', icon: Key },
      { group: 'Market data', name: 'Live chart', path: '/admin/live-chart', icon: LineChart },
      { group: 'Simulator', name: 'Stock charts', path: '/admin/simulation/stocks', icon: CandlestickChart },
      { group: 'Simulator', name: 'Trades monitor', path: '/admin/simulation/trades', icon: Activity },
      { group: 'Simulator', name: 'Simulation stats', path: '/admin/simulation/stats', icon: BarChart3 },
    ],
  },
  {
    id: 'marketing',
    name: 'Marketing',
    blurb: 'The course catalogue and campaigns: push messages, coupons, referrals and rewards.',
    icon: Megaphone,
    roles: ADMIN_ROLES,
    items: [
      { group: 'Catalogue', name: 'Marketing dashboard', path: '/admin/course-insights', icon: PieChart },
      { group: 'Catalogue', name: 'Courses', path: '/admin/courses', icon: BookOpen },
      // Super admins only (item `roles`): posts on the FunFin website. Plain admins can't open it.
      { group: 'Website', name: 'Blog', path: '/admin/blog', icon: Newspaper, roles: ['superadmin'] },
      { group: 'Campaigns', name: 'Notifications', path: '/admin/notifications', icon: Bell },
      { group: 'Campaigns', name: 'Coupons', path: '/admin/coupons', icon: Tag },
      { group: 'Campaigns', name: 'Missions and rewards', path: '/admin/gamification', icon: Gamepad2 },
      { group: 'Referrals', name: 'Referral setup', path: '/admin/referrals/config', icon: Share2 },
      { group: 'Referrals', name: 'Referral records', path: '/admin/referrals/records', icon: ListChecks },
      { group: 'Referrals', name: 'Referral analytics', path: '/admin/referrals/analytics', icon: BarChart3 },
    ],
  },
  // The marketing role's own view of the Marketing team: the pages its backend allows.
  {
    id: 'marketing-team',
    name: 'Marketing',
    blurb: 'The course catalogue and the website blog: what is live, what to fix and how learners respond.',
    icon: Megaphone,
    roles: ['marketing'],
    items: [
      { name: 'Dashboard', path: '/marketing/dashboard', icon: LayoutDashboard },
      { name: 'Courses', path: '/marketing/courses', icon: BookOpen },
      { name: 'Blog', path: '/marketing/blog', icon: Newspaper },
    ],
  },
  {
    id: 'teaching',
    name: 'Teaching',
    blurb: 'Your courses and the lessons inside them.',
    icon: Presentation,
    roles: ['mentor'],
    items: [
      { name: 'My courses', path: '/mentor/courses', icon: BookOpen },
    ],
  },
];

export const LAUNCHER_PATH = '/admin/home';

const roleOf = (role) => String(role || '').toLowerCase();

const forRole = new Map();

/**
 * The departments a staff role can open, in registry order, each with only the pages that role may
 * see (an item's own `roles`, when it has them). Cached per role so the objects stay the same.
 */
export function departmentsFor(role) {
  const r = roleOf(role);
  if (!forRole.has(r)) {
    forRole.set(r, DEPARTMENTS
      .filter((d) => d.roles.includes(r))
      .map((d) => (d.items.some((i) => i.roles)
        ? { ...d, items: d.items.filter((i) => !i.roles || i.roles.includes(r)) }
        : d)));
  }
  return forRole.get(r);
}

/** Roles with more than one department get the home screen of tiles. */
export function hasLauncher(role) {
  return departmentsFor(role).length > 1;
}

// How well an item claims a path: the length of the matched prefix, 0 for none. The longest
// claim wins, so /admin/referrals/config belongs to its own item, not to a shorter neighbour.
const claim = (item, pathname) => {
  const base = item.path;
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return 0;
  return base.length;
};

const bestClaim = (dept, pathname) => dept.items.reduce((best, i) => Math.max(best, claim(i, pathname)), 0);

/**
 * The department (among the role's) that owns a path, or null (the home screen, a stray page).
 * When two departments claim a page equally (a shared page), the one you are already in wins, so
 * opening Payments from Customer support does not move you into Finance.
 */
export function departmentForPath(pathname, role, currentId = null) {
  let winner = null;
  let best = 0;
  for (const dept of departmentsFor(role)) {
    const score = bestClaim(dept, pathname);
    if (score > best || (score === best && score > 0 && dept.id === currentId)) {
      winner = dept;
      best = score;
    }
  }
  return winner;
}

/** The item of a department that owns a path, for the active highlight and the page title. */
export function itemForPath(dept, pathname) {
  if (!dept) return null;
  let winner = null;
  let best = 0;
  for (const item of dept.items) {
    const score = claim(item, pathname);
    if (score > best) {
      winner = item;
      best = score;
    }
  }
  return winner;
}

/**
 * The sub-page the address points at, or the item's first one. A sub-page with its own `path` is
 * matched on the path (exactly, so All memes is not lit on a category page); the rest on `?tab=`.
 */
export function activeSubpage(item, pathname, search) {
  if (!item?.subpages) return null;
  const key = new URLSearchParams(search).get('tab');
  return item.subpages.find((s) => (s.path ? s.path === pathname : s.key === key)) || item.subpages[0];
}

/** Where a sub-page link goes: its own route, or the item's page on that tab. */
export const subpageHref = (item, sub) => sub.path || `${item.path}?tab=${sub.key}`;

/**
 * The page to name in the top bar and beside the title: a sub-page with its own route stands for
 * itself (Posting categories, not Memes); otherwise the item.
 */
export function pageForPath(dept, pathname) {
  const item = itemForPath(dept, pathname);
  const sub = item?.subpages?.find((s) => s.path && s.path !== item.path && s.path === pathname);
  return sub ? { ...item, name: sub.label, icon: sub.icon || item.icon } : item;
}

export const departmentById = (id) => DEPARTMENTS.find((d) => d.id === id) || null;

export const ROLE_LABELS = {
  superadmin: 'Super admin',
  admin: 'Admin',
  marketing: 'Marketing',
  mentor: 'Mentor',
};
