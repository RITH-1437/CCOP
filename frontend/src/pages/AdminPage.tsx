import { useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Layers,
  Rss,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AdminAnalyticsTab } from '@/components/admin/AdminAnalyticsTab';
import { AdminOpportunitiesTab } from '@/components/admin/AdminOpportunitiesTab';
import { AdminSourcesTab } from '@/components/admin/AdminSourcesTab';
import { AdminTaxonomyTab } from '@/components/admin/AdminTaxonomyTab';
import { AdminUsersTab } from '@/components/admin/AdminUsersTab';

type AdminTabId = 'analytics' | 'opportunities' | 'taxonomy' | 'sources' | 'users';

const ADMIN_TABS: Array<{
  id: AdminTabId;
  label: string;
  icon: typeof BarChart3;
}> = [
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
  { id: 'taxonomy', label: 'Categories & Orgs', icon: Layers },
  { id: 'sources', label: 'Sources & Collector', icon: Rss },
  { id: 'users', label: 'Users & Roles', icon: Users },
];

export function AdminPage() {
  const [activeTab, setActiveTab] = useState<AdminTabId>('analytics');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-blue-700 uppercase dark:text-blue-400">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Administration
          </span>
          <h1 className="font-display mt-1 text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            CCOP Admin Control Center
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage curated opportunities, taxonomy, automated source feeds, user roles, and platform analytics.
          </p>
        </div>
      </div>

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="mt-6 flex gap-2 overflow-x-auto pb-2"
      >
        {ADMIN_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-blue-700 text-white shadow-xs dark:bg-blue-600'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      <div className="mt-6">
        {activeTab === 'analytics' ? <AdminAnalyticsTab /> : null}
        {activeTab === 'opportunities' ? <AdminOpportunitiesTab /> : null}
        {activeTab === 'taxonomy' ? <AdminTaxonomyTab /> : null}
        {activeTab === 'sources' ? <AdminSourcesTab /> : null}
        {activeTab === 'users' ? <AdminUsersTab /> : null}
      </div>
    </div>
  );
}
