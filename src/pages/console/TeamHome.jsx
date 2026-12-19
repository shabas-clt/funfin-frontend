import { Link } from 'react-router-dom';
import { ArrowUpRight, Users, UserPlus, Wallet, BookOpen, Flag } from 'lucide-react';
import { artCss, THEMES } from './launcher/themes';
import { TEAM_LINE, TeamIcon, pagesText } from './launcher/parts';

// Match DepartmentSidebar in both themes, including the original launcher.
const teamPalette = artCss(THEMES[0], '.ff-home-page .ffa');

const icons = {learners: Users, signups: UserPlus, revenue: Wallet, enrolments: BookOpen, reports: Flag};

function Trend({ values }) {
  if (!values?.length) return null;
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  if (!range) return null;
  const points = values.map((v, i) => [i * 72 / (values.length - 1), 25 - 22 * (v - min) / range].join(',')).join(' ');
  return <svg aria-hidden="true" viewBox="0 0 72 28" width="64" className="spark">
    <polygon points={'0,28 ' + points + ' 72,28'} fill="currentColor" opacity=".09"/>
    <polyline points={points} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
  </svg>;
}

export default function TeamHome({ c }) {
  return <div className="desk">
    <style>{teamPalette}</style>
    <div className="greeting">
      <div>
        <h1 className="ff-h1-plain text-3xl font-bold tracking-tight sm:text-4xl">{c.greeting}, {c.firstName}</h1>
        <p className="text-[15px] mt-2 text-[var(--ff-text-2)]">{c.roleLabel} · {c.dateText}</p>
      </div>
      <div role="group" aria-label="Period" className="period">
        {[7,30,90].map(d => <button key={d} aria-pressed={c.days === d} onClick={() => c.setDays(d)}
          className="px-3 py-1 rounded-lg text-[12px] font-medium">{d} days</button>)}
      </div>
    </div>
    <section aria-label="Overview" className="figures">
      {c.kpis.map(k => {
        const Icon = icons[k.key];
        return <Link key={k.key} to={k.to} state={{department:k.dept}}>
          <div className="flex items-center gap-2 text-sm font-medium">
            <span className="symbol"><Icon size={17}/></span>{k.label}
          </div>
          <div className="flex items-center justify-between gap-1 my-2">
            <strong className="text-2xl tabular-nums">{k.value == null ? '—' : k.format(k.value)}</strong>
            <Trend values={k.series}/>
          </div>
          <span className="text-xs text-[var(--ff-text-2)]">{k.hint}</span>
        </Link>;
      })}
    </section>
    <section className="team-section">
      <h2 className="text-[16px] font-semibold mb-4">Choose a team</h2>
      <div className="teams">{c.teams.map(t => <Link key={t.id} to={t.to} state={{department:t.id}}>
        <div className="art"><TeamIcon t={t} size="lg"/></div>
        <div className="team-copy">
          <h3 className="text-2xl font-semibold tracking-tight">{t.name}</h3>
          <p className="mt-2 text-[15px] text-[var(--ff-text-2)]">{TEAM_LINE[t.id]}</p>
        </div>
        <div className="team-foot text-xs font-medium">
          <span>{pagesText(t)}</span><ArrowUpRight size={17}/>
        </div>
      </Link>)}</div>
    </section>
  </div>;
}
