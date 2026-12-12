import { Gamepad2, Target, HelpCircle, Award, Crown, Zap } from 'lucide-react';
import { useCachedState } from '@/lib/pageCache';
import SpinConfigTab from './tabs/SpinConfigTab';
import MissionsTab from './tabs/MissionsTab';
import ChallengesTab from './tabs/ChallengesTab';
import BadgesTab from './tabs/BadgesTab';
import TitlesTab from './tabs/TitlesTab';
import AchievementRulesTab from './tabs/AchievementRulesTab';
import PageIcon from '@/components/console/PageIcon';

const TABS = [
  { id: 'spin', label: 'Daily spin', icon: Gamepad2 },
  { id: 'missions', label: 'Missions', icon: Target },
  { id: 'challenges', label: 'Daily challenges', icon: HelpCircle },
  { id: 'badges', label: 'Badges', icon: Award },
  { id: 'titles', label: 'Titles', icon: Crown },
  { id: 'rules', label: 'Achievement rules', icon: Zap },
];

export default function GamificationManagement() {
  // Cached so coming back to this page reopens the tab the admin was on.
  const [tab, setTab] = useCachedState('gamification:tab', 'spin');

  return (
    <div className="space-y-3">
      <div>
        <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
          Gamification
        </h1>
        <p className="text-sm text-[var(--ff-text-2)] mt-1">
          Configure the daily spin reward pool, running missions, quiz-style
          daily challenges, and collectible badges and titles.
        </p>
      </div>

      <div className="border-b border-[var(--ff-border)]">
        <nav className="flex gap-1 overflow-x-auto -mb-px" role="tablist">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  active
                    ? 'border-[var(--ff-primary)] text-[var(--ff-link)]'
                    : 'border-transparent text-[var(--ff-text-2)] hover:text-[var(--ff-text-1)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div>
        {tab === 'spin' && <SpinConfigTab />}
        {tab === 'missions' && <MissionsTab />}
        {tab === 'challenges' && <ChallengesTab />}
        {tab === 'badges' && <BadgesTab />}
        {tab === 'titles' && <TitlesTab />}
        {tab === 'rules' && <AchievementRulesTab />}
      </div>
    </div>
  );
}
