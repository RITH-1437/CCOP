import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BellRing,
  BookmarkPlus,
  Filter,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { opportunitiesApi, publicApi } from '@/api/client';
import { EmptyState } from '@/components/EmptyState';
import { OpportunityCard } from '@/components/OpportunityCard';
import { Pagination } from '@/components/Pagination';
import { SaveSearchModal } from '@/components/SaveSearchModal';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useAuth } from '@/context/AuthContext';
import type {
  Category,
  Opportunity,
  OpportunityQueryParams,
  Organization,
  SavedSearchFilters,
} from '@/types';

const DEADLINE_WINDOWS: Array<{ value: '' | 'open' | '7' | '14' | '30'; label: string }> = [
  { value: '', label: 'All deadlines' },
  { value: 'open', label: 'Open only' },
  { value: '7', label: 'Within 7 days' },
  { value: '14', label: 'Within 14 days' },
  { value: '30', label: 'Within 30 days' },
];

const SORT_OPTIONS: Array<{ value: 'latest' | 'deadline' | 'popular'; label: string }> = [
  { value: 'latest', label: 'Latest' },
  { value: 'deadline', label: 'Deadline soonest' },
  { value: 'popular', label: 'Most popular' },
];

export function OpportunitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { isAuthenticated } = useAuth();

  const qParam = searchParams.get('q') ?? '';
  const categoryParam = searchParams.get('category') ?? '';
  const orgParam = searchParams.get('organization_id') ?? '';
  const locationParam = searchParams.get('location') ?? '';
  const deadlineParam = (searchParams.get('deadline_window') ?? '') as '' | 'open' | '7' | '14' | '30';
  const sortParam = (searchParams.get('sort') ?? 'latest') as 'latest' | 'deadline' | 'popular';
  const pageParam = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchDraft, setSearchDraft] = useState(qParam);
  const [locationDraft, setLocationDraft] = useState(locationParam);
  const [categories, setCategories] = useState<Category[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);

  useEffect(() => {
    setSearchDraft(qParam);
  }, [qParam]);

  useEffect(() => {
    setLocationDraft(locationParam);
  }, [locationParam]);

  // '/' keyboard shortcut to focus search input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    Promise.allSettled([publicApi.getCategories(), publicApi.getOrganizations()]).then(
      ([catRes, orgRes]) => {
        if (catRes.status === 'fulfilled') setCategories(catRes.value);
        if (orgRes.status === 'fulfilled') setOrganizations(orgRes.value);
      }
    );
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const params: OpportunityQueryParams = {
      q: qParam || undefined,
      category: categoryParam || undefined,
      organization_id: orgParam || undefined,
      location: locationParam || undefined,
      deadline_window: deadlineParam || undefined,
      sort: sortParam,
      page: pageParam,
      per_page: 12,
    };

    opportunitiesApi
      .list(params)
      .then((res) => {
        if (!active) return;
        setOpportunities(res.data);
        setPagination({
          current_page: res.current_page,
          last_page: res.last_page,
          total: res.total,
        });
      })
      .catch(() => {
        if (active) setOpportunities([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [qParam, categoryParam, orgParam, locationParam, deadlineParam, sortParam, pageParam]);

  const updateParam = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (!val) next.delete(key);
      else next.set(key, val);
    });
    if (resetPage) next.delete('page');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchDraft('');
    setLocationDraft('');
    setSearchParams({});
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam({ q: searchDraft.trim() || null, location: locationDraft.trim() || null });
  };

  const activeCategoryName =
    categories.find((c) => c.slug === categoryParam)?.name ?? categoryParam;
  const activeOrgName =
    organizations.find((o) => String(o.id) === orgParam)?.name ?? orgParam;

  const hasActiveFilters = Boolean(
    qParam || categoryParam || orgParam || locationParam || deadlineParam || sortParam !== 'latest'
  );

  const savedFilters: SavedSearchFilters = {
    q: qParam || undefined,
    category: categoryParam || undefined,
    organization_id: orgParam || undefined,
    location: locationParam || undefined,
    deadline_window: deadlineParam || undefined,
    sort: sortParam !== 'latest' ? sortParam : undefined,
  };

  const filterSummary = [
    qParam ? `Search: “${qParam}”` : null,
    categoryParam ? `Category: ${activeCategoryName}` : null,
    orgParam ? `Organization: ${activeOrgName}` : null,
    locationParam ? `Location: ${locationParam}` : null,
    deadlineParam
      ? DEADLINE_WINDOWS.find((option) => option.value === deadlineParam)?.label ?? null
      : null,
    sortParam !== 'latest'
      ? `Sort: ${SORT_OPTIONS.find((option) => option.value === sortParam)?.label ?? sortParam}`
      : null,
  ].filter((item): item is string => Boolean(item));

  const suggestedSearchName = (
    [
      qParam ? `“${qParam}”` : null,
      categoryParam ? activeCategoryName : null,
      orgParam ? activeOrgName : null,
      locationParam,
      deadlineParam
        ? DEADLINE_WINDOWS.find((option) => option.value === deadlineParam)?.label ?? null
        : null,
    ]
      .filter((item): item is string => Boolean(item))
      .join(' · ') || 'All opportunities'
  ).slice(0, 100);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Explore Opportunities
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search verified internships, scholarships, jobs, fellowships, and workshops across Cambodia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => setSaveModalOpen(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                Save this search
              </button>
              <Link
                to="/saved-searches"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <BellRing className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                Saved searches
              </Link>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => setShowFiltersMobile((prev) => !prev)}
            aria-expanded={showFiltersMobile}
            aria-controls="mobile-filters-panel"
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 sm:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            {showFiltersMobile ? 'Hide Filters' : 'Filters'}
          </button>
        </div>
      </div>

      {/* Search & Filter Panel */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search by title, skills, or keywords… (Press /)"
              aria-label="Search opportunities"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-12 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
            />
            <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 sm:inline dark:border-slate-600 dark:bg-slate-700">
              /
            </kbd>
          </div>

          <div className="relative sm:w-52">
            <MapPin
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={locationDraft}
              onChange={(e) => setLocationDraft(e.target.value)}
              placeholder="Location (e.g. Phnom Penh)"
              aria-label="Filter by location"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
            />
          </div>

          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            Apply
          </button>
        </form>

        {/* Category Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateParam({ category: null })}
            aria-pressed={!categoryParam}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              !categoryParam
                ? 'bg-blue-700 text-white shadow-xs dark:bg-blue-600'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                updateParam({ category: categoryParam === cat.slug ? null : cat.slug })
              }
              aria-pressed={categoryParam === cat.slug}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                categoryParam === cat.slug
                  ? 'bg-blue-700 text-white shadow-xs dark:bg-blue-600'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Selectors */}
        <div
          id="mobile-filters-panel"
          className={`mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3 dark:border-slate-800 ${
            showFiltersMobile ? 'grid' : 'hidden sm:grid'
          }`}
        >
          <div>
            <label
              htmlFor="org-filter"
              className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Organization
            </label>
            <select
              id="org-filter"
              value={orgParam}
              onChange={(e) => updateParam({ organization_id: e.target.value || null })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
            >
              <option value="">All Organizations</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="deadline-filter"
              className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Deadline Window
            </label>
            <select
              id="deadline-filter"
              value={deadlineParam}
              onChange={(e) => updateParam({ deadline_window: e.target.value || null })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
            >
              {DEADLINE_WINDOWS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sort-filter"
              className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Sort By
            </label>
            <select
              id="sort-filter"
              value={sortParam}
              onChange={(e) => updateParam({ sort: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active filters:
            </span>
            {qParam ? (
              <button
                type="button"
                onClick={() => updateParam({ q: null })}
                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
              >
                Query: “{qParam}”
                <X className="h-3 w-3" />
              </button>
            ) : null}
            {categoryParam ? (
              <button
                type="button"
                onClick={() => updateParam({ category: null })}
                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
              >
                Category: {activeCategoryName}
                <X className="h-3 w-3" />
              </button>
            ) : null}
            {orgParam ? (
              <button
                type="button"
                onClick={() => updateParam({ organization_id: null })}
                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
              >
                Org: {activeOrgName}
                <X className="h-3 w-3" />
              </button>
            ) : null}
            {locationParam ? (
              <button
                type="button"
                onClick={() => updateParam({ location: null })}
                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
              >
                Location: {locationParam}
                <X className="h-3 w-3" />
              </button>
            ) : null}
            {deadlineParam ? (
              <button
                type="button"
                onClick={() => updateParam({ deadline_window: null })}
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
              >
                {DEADLINE_WINDOWS.find((d) => d.value === deadlineParam)?.label}
                <X className="h-3 w-3" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear all
            </button>
          </div>
        ) : null}
      </div>

      {/* Results Header */}
      <div className="mt-6 flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
        <p aria-live="polite">
          {loading
            ? 'Loading opportunities…'
            : `Showing ${opportunities.length} of ${pagination.total.toLocaleString()} opportunities`}
        </p>
      </div>

      {/* Results Grid */}
      <div className="mt-4">
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : opportunities.length === 0 ? (
          <EmptyState
            title="No matching opportunities found"
            description="Try removing one or more filters or broadening your search terms."
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset filters
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-8">
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {opportunities.map((opp) => (
                <OpportunityCard key={opp.id} opportunity={opp} />
              ))}
            </div>

            <Pagination
              currentPage={pagination.current_page}
              lastPage={pagination.last_page}
              total={pagination.total}
              onPageChange={(nextPage) => {
                updateParam({ page: String(nextPage) }, false);
                const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
              }}
            />
          </div>
        )}
      </div>

      <SaveSearchModal
        open={saveModalOpen}
        initialName={suggestedSearchName}
        filters={savedFilters}
        filterSummary={filterSummary}
        onClose={() => setSaveModalOpen(false)}
        onSaved={() => setSaveModalOpen(false)}
      />
    </div>
  );
}
