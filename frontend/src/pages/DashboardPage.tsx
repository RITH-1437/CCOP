import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BellRing,
  Bookmark as BookmarkIcon,
  Briefcase,
  Calendar,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  applicationsApi,
  bookmarksApi,
  opportunitiesApi,
  recommendationsApi,
} from '@/api/client';
import { EmptyState } from '@/components/EmptyState';
import { OpportunityCard } from '@/components/OpportunityCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import type { Application, Bookmark, Opportunity } from '@/types';
import { formatDate, getDeadlineInfo } from '@/utils/format';

export function DashboardPage() {
  const { user, stats, refreshMe } = useAuth();

  const [recommendations, setRecommendations] = useState<Opportunity[]>([]);
  const [upcoming, setUpcoming] = useState<Opportunity[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    refreshMe().catch(() => undefined);

    Promise.allSettled([
      recommendationsApi.list(),
      opportunitiesApi.list({ deadline_window: '14', sort: 'deadline', per_page: 5 }),
      bookmarksApi.list({ per_page: 4 }),
      applicationsApi.list({ per_page: 5 }),
    ]).then(([recRes, upRes, bmRes, appRes]) => {
      if (!active) return;
      if (recRes.status === 'fulfilled') setRecommendations(recRes.value.slice(0, 3));
      if (upRes.status === 'fulfilled') setUpcoming(upRes.value.data);
      if (bmRes.status === 'fulfilled') setBookmarks(bmRes.value.data);
      if (appRes.status === 'fulfilled') setApplications(appRes.value.data);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [refreshMe]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-blue-700 to-indigo-700 p-6 text-white shadow-sm sm:p-7 dark:from-blue-800 dark:via-blue-800 dark:to-indigo-900">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-blue-50 uppercase ring-1 ring-white/20">
              Personal Command Center
            </span>
            <h1 className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
              Welcome back, {user?.full_name}
            </h1>
            <p className="mt-1 text-sm text-blue-100">
              Track upcoming deadlines, saved opportunities, and personalized career matches.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
            >
              <UserCheck className="h-4 w-4 text-blue-100" />
              Profile & Interests
            </Link>
            <Link
              to="/saved-searches"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
            >
              <BellRing className="h-4 w-4 text-blue-100" />
              Saved Searches
            </Link>
            <Link
              to="/opportunities"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-blue-800 shadow-xs transition-colors hover:bg-blue-50"
            >
              Explore Opportunities
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          to="/bookmarks"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
        >
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Saved Bookmarks
            </p>
            <p className="font-display mt-1 text-3xl font-bold text-slate-900 dark:text-white">
              {stats?.bookmarks_count ?? bookmarks.length}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700 transition-transform group-hover:scale-105 dark:bg-indigo-950/60 dark:text-indigo-300">
            <BookmarkIcon className="h-6 w-6" />
          </div>
        </Link>

        <Link
          to="/applications"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
        >
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Tracked Applications
            </p>
            <p className="font-display mt-1 text-3xl font-bold text-slate-900 dark:text-white">
              {stats?.applications_count ?? applications.length}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 transition-transform group-hover:scale-105 dark:bg-blue-950/60 dark:text-blue-300">
            <Briefcase className="h-6 w-6" />
          </div>
        </Link>

        <Link
          to="/notifications"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
        >
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Unread Alerts
            </p>
            <p className="font-display mt-1 text-3xl font-bold text-slate-900 dark:text-white">
              {stats?.unread_notifications_count ?? 0}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 transition-transform group-hover:scale-105 dark:bg-amber-950/50 dark:text-amber-400">
            <Bell className="h-6 w-6" />
          </div>
        </Link>
      </div>

      {/* Personalized Recommendations */}
      <section className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-blue-700 uppercase dark:text-blue-400">
              <Sparkles className="h-3.5 w-3.5" />
              Based on your interests
            </span>
            <h2 className="font-display mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Personalized Recommendations
            </h2>
          </div>
          <Link
            to="/profile"
            className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400"
          >
            Update Interests →
          </Link>
        </div>

        <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            Array.from({ length: 3 }).map((_, idx) => <SkeletonCard key={idx} />)
          ) : recommendations.length > 0 ? (
            recommendations.map((opp) => <OpportunityCard key={opp.id} opportunity={opp} />)
          ) : (
            <div className="md:col-span-2 lg:col-span-3">
              <EmptyState
                title="No personalized matches yet"
                description="Add your interest categories (e.g. Internships, Scholarships) in your profile to receive tailored matches."
                action={
                  <Link
                    to="/profile"
                    className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Configure Interests
                  </Link>
                }
              />
            </div>
          )}
        </div>
      </section>

      {/* Two-column Bottom Section: Upcoming Deadlines + Recent Bookmarks & Applications */}
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {/* Upcoming Deadlines */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Calendar className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              Upcoming Deadlines
            </h2>
            <Link
              to="/opportunities?deadline_window=14&sort=deadline"
              className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              See all
            </Link>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <p className="py-6 text-center text-sm text-slate-500">Loading…</p>
            ) : upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No urgent deadlines in the next 14 days.
              </p>
            ) : (
              upcoming.map((opp) => {
                const info = getDeadlineInfo(opp.deadline);
                return (
                  <Link
                    key={opp.id}
                    to={`/opportunities/${opp.slug}`}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {opp.title}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {opp.organization?.name} · {info.formattedDate}
                      </p>
                    </div>
                    <StatusBadge status={info.urgency} label={info.label} />
                  </Link>
                );
              })
            )}
          </div>
        </section>

        {/* Recent Applications & Bookmarks */}
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Recent Applications
              </h2>
              <Link
                to="/applications"
                className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              >
                Manage all
              </Link>
            </div>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {applications.length === 0 ? (
                <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
                  You haven’t logged any applications yet.
                </p>
              ) : (
                applications.slice(0, 4).map((app) => (
                  <div
                    key={app.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/opportunities/${app.opportunity?.slug ?? ''}`}
                        className="truncate text-sm font-semibold text-slate-900 hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400"
                      >
                        {app.opportunity?.title ?? `Opportunity #${app.opportunity_id}`}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Applied {formatDate(app.applied_at)}
                      </p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Recent Bookmarks
              </h2>
              <Link
                to="/bookmarks"
                className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              >
                View saved
              </Link>
            </div>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {bookmarks.length === 0 ? (
                <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
                  No saved bookmarks yet. Tap the heart icon on any opportunity to save it.
                </p>
              ) : (
                bookmarks.slice(0, 3).map((bm) => (
                  <Link
                    key={bm.id}
                    to={`/opportunities/${bm.opportunity?.slug ?? ''}`}
                    className="flex items-center justify-between gap-3 py-3 hover:opacity-80"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {bm.opportunity?.title ?? `Opportunity #${bm.opportunity_id}`}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {bm.opportunity?.organization?.name}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                      Open →
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
