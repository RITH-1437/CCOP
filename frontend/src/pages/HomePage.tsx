import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  BookmarkCheck,
  Building2,
  Clock,
  Compass,
  GraduationCap,
  Layers,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import { opportunitiesApi, publicApi, recommendationsApi } from '@/api/client';
import { CategoryIcon } from '@/components/CategoryIcon';
import { EmptyState } from '@/components/EmptyState';
import { OpportunityCard } from '@/components/OpportunityCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useAuth } from '@/context/AuthContext';
import type { Category, Opportunity, PlatformStats } from '@/types';

export function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Opportunity[]>([]);
  const [closingSoon, setClosingSoon] = useState<Opportunity[]>([]);
  const [recommendations, setRecommendations] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingRecs, setLoadingRecs] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.allSettled([
      publicApi.getStats(),
      publicApi.getCategories(),
      opportunitiesApi.list({ featured: true, per_page: 6 }),
      opportunitiesApi.list({ deadline_window: '14', sort: 'deadline', per_page: 3 }),
    ]).then(([statsRes, catRes, featRes, soonRes]) => {
      if (!active) return;
      if (statsRes.status === 'fulfilled') setStats(statsRes.value);
      if (catRes.status === 'fulfilled') setCategories(catRes.value);
      if (featRes.status === 'fulfilled') setFeatured(featRes.value.data);
      if (soonRes.status === 'fulfilled') setClosingSoon(soonRes.value.data);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setRecommendations([]);
      return;
    }
    let active = true;
    setLoadingRecs(true);
    recommendationsApi
      .list()
      .then((items) => {
        if (active) setRecommendations(items.slice(0, 3));
      })
      .catch(() => {
        if (active) setRecommendations([]);
      })
      .finally(() => {
        if (active) setLoadingRecs(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/opportunities?q=${encodeURIComponent(trimmed)}` : '/opportunities');
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 text-white dark:border-slate-800">
        <div
          aria-hidden="true"
          className="bg-academic-grid pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-0 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-blue-200 uppercase">
              <GraduationCap className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Empowering Cambodian Students &amp; Graduates
            </span>
            <h1 className="font-display mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Discover verified opportunities to launch your career in Cambodia
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              One centralized hub for scholarships, internships, fellowships, jobs, and training programs — complete with deadline alerts and personal application tracking.
            </p>

            {/* Instant Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mx-auto mt-8 flex max-w-2xl flex-col gap-2.5 rounded-2xl border border-white/20 bg-white/10 p-2 shadow-2xl shadow-blue-950/40 backdrop-blur-md sm:flex-row"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search internships, scholarships, Phnom Penh, CADT…"
                  aria-label="Search opportunities"
                  className="h-11 w-full rounded-xl bg-white/95 pr-4 pl-11 text-sm text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 dark:bg-slate-900/95 dark:text-white dark:placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-500"
              >
                Explore
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {/* Quick Category Links */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
              <span>Popular:</span>
              {['Internships', 'Scholarships', 'Jobs', 'Fellowships'].map((label) => (
                <Link
                  key={label}
                  to={`/opportunities?category=${label.toLowerCase()}`}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 transition-colors hover:border-blue-300/40 hover:bg-white/15 hover:text-white"
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Live Platform Stats Strip */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-4 py-5 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-slate-100 sm:px-6 lg:px-8 dark:sm:divide-slate-800">
          <div className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-slate-50/80 sm:px-4 dark:hover:bg-slate-800/40">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {stats ? (stats.active_opportunities ?? stats.total_opportunities).toLocaleString() : '—'}
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Active Opportunities
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-slate-50/80 sm:px-4 dark:hover:bg-slate-800/40">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {stats ? stats.total_organizations.toLocaleString() : '—'}
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Partner Organizations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-slate-50/80 sm:px-4 dark:hover:bg-slate-800/40">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {stats ? stats.total_categories.toLocaleString() : categories.length || '—'}
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Career Categories
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-slate-50/80 sm:px-4 dark:hover:bg-slate-800/40">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Target className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {stats?.total_users ? stats.total_users.toLocaleString() : '100%'}
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {stats?.total_users ? 'Registered Learners' : 'Verified Listings'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Personalized Recommendations (Authenticated Only) */}
      {isAuthenticated ? (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-blue-700 uppercase dark:text-blue-400">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Tailored for {user?.full_name}
              </span>
              <h2 className="font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                Recommended for You
              </h2>
            </div>
            <Link
              to="/dashboard"
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Open Dashboard →
            </Link>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {loadingRecs ? (
              Array.from({ length: 3 }).map((_, idx) => <SkeletonCard key={idx} />)
            ) : recommendations.length > 0 ? (
              recommendations.map((opp) => <OpportunityCard key={opp.id} opportunity={opp} />)
            ) : (
              <div className="md:col-span-2 lg:col-span-3">
                <EmptyState
                  title="Personalize your feed"
                  description="Select your interest categories in your profile so CCOP can highlight matching opportunities."
                  action={
                    <Link
                      to="/profile"
                      className="inline-flex items-center rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      Set Interests
                    </Link>
                  }
                />
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* Browse by Category */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Browse by Category
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Jump directly into the opportunity track that fits your academic or career stage.
            </p>
          </div>
          <Link
            to="/opportunities"
            className="hidden text-sm font-semibold text-blue-700 hover:text-blue-800 sm:inline dark:text-blue-400 dark:hover:text-blue-300"
          >
            View all →
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                />
              ))
            : categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/opportunities?category=${encodeURIComponent(category.slug)}`}
                  className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition-colors group-hover:bg-blue-700 group-hover:text-white dark:bg-blue-950/60 dark:text-blue-300 dark:group-hover:bg-blue-600">
                    <CategoryIcon icon={category.icon} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-semibold text-slate-900 transition-colors group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-400">
                        {category.name}
                      </h3>
                      {typeof category.opportunities_count === 'number' ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {category.opportunities_count}
                        </span>
                      ) : null}
                    </div>
                    {category.description ? (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {category.description}
                      </p>
                    ) : null}
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* Featured Opportunities */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Featured Opportunities
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Hand-picked programs, scholarships, and placements curated by CCOP editors.
            </p>
          </div>
          <Link
            to="/opportunities"
            className="text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Explore all →
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            Array.from({ length: 6 }).map((_, idx) => <SkeletonCard key={idx} />)
          ) : featured.length > 0 ? (
            featured.map((opp) => <OpportunityCard key={opp.id} opportunity={opp} />)
          ) : (
            <div className="md:col-span-2 lg:col-span-3">
              <EmptyState
                title="No featured listings right now"
                description="Browse the full catalog to discover open internships, scholarships, and fellowships."
                action={
                  <Link
                    to="/opportunities"
                    className="inline-flex items-center rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Browse Catalog
                  </Link>
                }
              />
            </div>
          )}
        </div>
      </section>

      {/* Closing Soon */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-600 uppercase dark:text-amber-400">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Act Before Deadline
            </span>
            <h2 className="font-display mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              Closing Within 14 Days
            </h2>
          </div>
          <Link
            to="/opportunities?deadline_window=14&sort=deadline"
            className="text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            See all urgent →
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            Array.from({ length: 3 }).map((_, idx) => <SkeletonCard key={idx} />)
          ) : closingSoon.length > 0 ? (
            closingSoon.map((opp) => <OpportunityCard key={opp.id} opportunity={opp} />)
          ) : (
            <div className="md:col-span-2 lg:col-span-3">
              <EmptyState
                title="No deadlines closing within 14 days"
                description="Explore all open listings sorted by upcoming deadline."
              />
            </div>
          )}
        </div>
      </section>

      {/* How CCOP Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
              How CCOP Helps You Succeed
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Built for Cambodian students, fresh graduates, and lifelong learners.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 transition-all hover:border-blue-200 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-blue-800/70 dark:hover:bg-slate-800">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700 text-white shadow-xs dark:bg-blue-600">
                <Search className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-base font-semibold text-slate-900 dark:text-white">
                1. Discover Verified Listings
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Filter opportunities by category, organization, location, and remaining deadline window in seconds.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 transition-all hover:border-amber-200 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-amber-800/70 dark:hover:bg-slate-800">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-600 text-white shadow-xs dark:bg-amber-500">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-base font-semibold text-slate-900 dark:text-white">
                2. Never Miss a Deadline
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Bookmark opportunities and receive automated reminders in-app, via email, or Telegram before closing dates.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 transition-all hover:border-indigo-200 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-indigo-800/70 dark:hover:bg-slate-800">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs dark:bg-indigo-500">
                <BookmarkCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-base font-semibold text-slate-900 dark:text-white">
                3. Track Every Application
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Log submissions, update progress from Pending to Accepted, and keep private interview notes organized.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
