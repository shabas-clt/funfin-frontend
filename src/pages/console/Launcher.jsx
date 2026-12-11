import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CountUp, Rise, stagger } from '@/components/console/motion';
import useLauncherData from './launcher/useLauncherData';

/**
 * The Teams home screen for admins and super admins: a greeting, the day's key figures as small
 * linked pills, then one square tile per team (Management, Super admin, Admin, IT, Marketing, as
 * the role allows). The whole tile opens that team's pages. Chosen from twenty trial layouts
 * (design 9, "Launcher grid") on 2026-12-10.
 *
 * Colours are DESIGN.md roles (--ff-* in console.css); type follows CLT Connect (Poppins, bold
 * figures). The market backdrop behind it is ConsoleLayout's.
 */

const muted = 'text-[var(--ff-text-2)]';
const strong = 'text-[var(--ff-text-1)]';

export default function Launcher() {
  const c = useLauncherData();
  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <div className="text-center">
        <h1 className={`text-[30px] font-bold leading-tight tracking-tight sm:text-[34px] ${strong}`}>
          {c.greeting}, {c.firstName}
        </h1>
        <p className={`mt-2 text-[15px] ${muted}`}>
          <span className={`font-medium ${strong}`}>{c.roleLabel}</span>
          <span className="mx-2 opacity-40">/</span>{c.dateText}
        </p>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {c.kpis.map((k) => (
          <Link
            key={k.key}
            to={k.to}
            state={{ department: k.dept }}
            className="ff-card rounded-lg px-3.5 py-2 text-[13px] transition-colors hover:border-[var(--ff-primary)]"
          >
            <span className={muted}>{k.label}</span>{' '}
            <b className={`ml-1 font-bold tracking-tight tabular-nums ${strong}`}><CountUp value={k.value} format={k.format} /></b>
          </Link>
        ))}
      </div>

      {/* Tiles wrap and centre, so three teams (an admin) sit as neatly as five (a super admin). */}
      <motion.div variants={stagger} initial="hidden" animate="show" className="mt-10 flex flex-wrap justify-center gap-4">
        {c.teams.map((t) => (
          <Rise key={t.id} className="w-[calc(50%-8px)] sm:w-[200px]">
            <Link
              to={t.to}
              state={{ department: t.id }}
              className="ff-card ff-tile flex aspect-square flex-col items-center justify-center rounded-2xl p-4 text-center"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-lg border border-[var(--ff-border)] bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]">
                <t.icon className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <p className={`mt-4 text-[15px] font-semibold tracking-tight ${strong}`}>{t.name}</p>
              <p className={`mt-0.5 text-[12px] ${muted}`}>{t.items.length} pages</p>
            </Link>
          </Rise>
        ))}
      </motion.div>
    </div>
  );
}
