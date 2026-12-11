import { useLocation } from 'react-router-dom';
import { DEPARTMENTS, pageForPath } from '@/constants/departments';

/**
 * The icon the sidebar shows for the current page, drawn beside its title as CLT Connect's page
 * headers do. Looks across every team, since a page can sit in more than one.
 */
export default function PageIcon({ className = 'h-5 w-5 text-[var(--ff-link)]' }) {
  const { pathname } = useLocation();
  for (const dept of DEPARTMENTS) {
    const item = pageForPath(dept, pathname);
    if (item?.icon) {
      const Icon = item.icon;
      return <Icon className={className} strokeWidth={1.8} aria-hidden />;
    }
  }
  return null;
}
