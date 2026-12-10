import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  Compass,
  Download,
  RefreshCw,
  Users,
} from 'lucide-react';
import { adminApi } from '@/api/client';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import type { AdminAnalytics } from '@/types';
import { formatRelativeTime, getDeadlineInfo } from '@/utils/format';

export function AdminAnalyticsTab() {
  const toast = useToast();
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const data = await adminApi.getAnalytics();
      setAnalytics(data);
    } catch {
      toast.error('Unable to load admin analytics.');
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const blob = await adminApi.downloadAnalyticsCsv();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ccop-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Analytics report downloaded.');
    } catch {
      toast.error('Unable to export analytics.');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  if (!analytics) {
    return (
      <EmptyState
        title="Analytics unavailable"
        description="Could not fetch analytics metrics from the backend."
        action={
          <button
            type="button"
            onClick={loadAnalytics}
            className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600"
          >
            Retry
          </button>
        }
      />
    );
  }

  const { kpis } = analytics;
  const maxCatCount = Math.max(1, ...analytics.category_distribution.map((c) => c.count));
  const totalFunnel = Math.max(
    1,
    analytics.application_funnel.reduce((sum, item) => sum + item.count, 0)
  );
  const totalOppStatus = Math.max(
    1,
    analytics.opportunity_status_breakdown.reduce((sum, item) => sum + item.count, 0)
  );

  // SVG bar chart geometry
  const svgWidth = 640;
  const svgHeight = 230;
  const chartPadding = { top: 20, right: 20, bottom: 48, left: 36 };
  const innerWidth = svgWidth - chartPadding.left - chartPadding.right;
  const innerHeight = svgHeight - chartPadding.top - chartPadding.bottom;
  const categories = analytics.category_distribution;
  const slotWidth = categories.length > 0 ? innerWidth / categories.length : innerWidth;
  const barWidth = Math.min(48, Math.max(20, slotWidth * 0.52));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Platform Analytics & Reports
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          <button
            type="button"
            onClick={loadAnalytics}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Total Opportunities
            </span>
            <Compass className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="font-display mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {kpis.total_opportunities.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Active / Published
            </span>
            <BarChart3 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-display mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {kpis.active_opportunities.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Registered Users
            </span>
            <Users className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="font-display mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {kpis.total_users.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Tracked Applications
            </span>
            <Briefcase className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="font-display mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {kpis.total_applications.toLocaleString()}
          </p>
        </div>
      </div>

      {/* SVG Category Distribution + Breakdowns */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Opportunities by Category
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Interactive distribution across CCOP categories
          </p>

          {categories.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No category data yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="h-60 w-full min-w-[460px]"
                role="img"
                aria-label="Category distribution bar chart"
              >
                {/* Horizontal Grid Lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = chartPadding.top + innerHeight * (1 - ratio);
                  const val = Math.round(maxCatCount * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={chartPadding.left}
                        x2={svgWidth - chartPadding.right}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        className="text-slate-200 dark:text-slate-800"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={chartPadding.left - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px]"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Bars */}
                {categories.map((cat, idx) => {
                  const height = (cat.count / maxCatCount) * innerHeight;
                  const x = chartPadding.left + idx * slotWidth + (slotWidth - barWidth) / 2;
                  const y = chartPadding.top + innerHeight - height;
                  const isHovered = hoveredBar === idx;
                  const shortLabel =
                    cat.name.length > 13 ? `${cat.name.slice(0, 12)}…` : cat.name;

                  return (
                    <g
                      key={cat.name}
                      onMouseEnter={() => setHoveredBar(idx)}
                      onMouseLeave={() => setHoveredBar(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={Math.max(4, height)}
                        rx={8}
                        className={
                          isHovered
                            ? 'fill-amber-500 transition-colors'
                            : 'fill-blue-600 transition-colors dark:fill-blue-500'
                        }
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        className="fill-slate-700 text-[11px] font-semibold dark:fill-slate-200"
                      >
                        {cat.count}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y={chartPadding.top + innerHeight + 20}
                        textAnchor="middle"
                        className="fill-slate-500 text-[11px] dark:fill-slate-400"
                      >
                        {shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Application Funnel & Opportunity Status */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Application Funnel
            </h3>
            <div className="mt-4 space-y-3">
              {analytics.application_funnel.map((item) => {
                const pct = Math.round((item.count / totalFunnel) * 100);
                return (
                  <div key={item.status}>
                    <div className="flex items-center justify-between text-xs">
                      <StatusBadge status={item.status} />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Opportunity Status
            </h3>
            <div className="mt-4 space-y-3">
              {analytics.opportunity_status_breakdown.map((item) => {
                const pct = Math.round((item.count / totalOppStatus) * 100);
                return (
                  <div key={item.status} className="flex items-center justify-between text-xs">
                    <StatusBadge status={item.status} />
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {item.count} · {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Top Organizations & Upcoming Deadlines */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Top Organizations
          </h3>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {analytics.top_organizations.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No organization data.</p>
            ) : (
              analytics.top_organizations.map((org) => (
                <div key={org.id} className="flex items-center justify-between py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {org.name}
                    </p>
                    {org.location ? (
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {org.location}
                      </p>
                    ) : null}
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {org.opportunities_count} listings
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <CalendarClock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            Upcoming Deadlines
          </h3>
          <div className="mt-4 overflow-x-auto">
            {analytics.upcoming_deadlines.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No upcoming deadlines.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2 font-semibold">Opportunity</th>
                    <th className="pb-2 font-semibold">Deadline</th>
                    <th className="pb-2 text-right font-semibold">Urgency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analytics.upcoming_deadlines.map((opp) => {
                    const info = getDeadlineInfo(opp.deadline);
                    return (
                      <tr key={opp.id}>
                        <td className="py-2.5 pr-3">
                          <Link
                            to={`/opportunities/${opp.slug}`}
                            className="line-clamp-1 font-semibold text-slate-900 transition-colors hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400"
                          >
                            {opp.title}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                          {info.formattedDate}
                        </td>
                        <td className="py-2.5 text-right">
                          <StatusBadge status={info.urgency} label={info.label} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity Feed */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <Activity className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          Recent Platform Activity
        </h3>
        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {analytics.recent_activity.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No recent activity logged.</p>
          ) : (
            analytics.recent_activity.map((act) => (
              <div key={act.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {act.title}
                  </p>
                  {act.description ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {act.description}
                    </p>
                  ) : null}
                </div>
                <span className="text-xs text-slate-400">
                  {formatRelativeTime(act.timestamp)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
