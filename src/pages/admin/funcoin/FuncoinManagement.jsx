import { Coins, List, ArrowRightLeft, ShoppingBag, Package } from 'lucide-react';
import { useCachedState } from '@/lib/pageCache';
import PricingTab from './tabs/PricingTab';
import CategoriesTab from './tabs/CategoriesTab';
import TransactionsTab from './tabs/TransactionsTab';
import PurchasesTab from './tabs/PurchasesTab';
import PacksTab from './tabs/PacksTab';
import PageIcon from '@/components/console/PageIcon';

// Tabs are rendered in place (no route params) because most admins will
// flip between pricing / transactions / purchases while investigating a
// single user or a single day's numbers. Route-per-tab would force a
// full data reload each time which isn't worth the deep-link cost.

const TABS = [
  { id: 'pricing', label: 'Pricing', icon: Coins },
  { id: 'packs', label: 'Coin packs', icon: Package },
  { id: 'categories', label: 'Categories', icon: List },
  { id: 'transactions', label: 'Transactions', icon: ArrowRightLeft },
  { id: 'purchases', label: 'Purchases', icon: ShoppingBag },
];

export default function FuncoinManagement() {
  // Cached so coming back to this page reopens the tab the admin was on.
  const [tab, setTab] = useCachedState('funcoin:tab', 'pricing');

  return (
    <div className="space-y-3">
      <div>
        <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
          FunCoin
        </h1>
        <p className="text-sm text-[var(--ff-text-2)] mt-1">
          Set the INR price, manage earn/spend categories, review the ledger,
          and audit coin purchases from the App Store, Google Play and the web.
        </p>
      </div>

      <div className="border-b border-[var(--ff-border)]">
        <nav className="flex gap-1 overflow-x-auto -mb-px" role="tablist" aria-label="FunCoin admin sections">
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
        {tab === 'pricing' && <PricingTab />}
        {tab === 'packs' && <PacksTab />}
        {tab === 'categories' && <CategoriesTab />}
        {tab === 'transactions' && <TransactionsTab />}
        {tab === 'purchases' && <PurchasesTab />}
      </div>
    </div>
  );
}
