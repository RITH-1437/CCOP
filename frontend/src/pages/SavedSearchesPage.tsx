import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BellRing, Search, Trash2 } from 'lucide-react';
import { publicApi, savedSearchesApi } from '@/api/client';
import { ConfirmModal } from '@/components/ConfirmModal';
import { EmptyState } from '@/components/EmptyState';
import { useToast } from '@/context/ToastContext';
import type { Category, Organization, SavedSearch, SavedSearchFilters } from '@/types';
import { formatRelativeTime } from '@/utils/format';

const SORT_LABELS: Record<string, string> = {
  deadline: 'Deadline soonest',
  popular: 'Most popular',
};

function describeFilters(
  filters: SavedSearchFilters,
  categories: Category[],
  organizations: Organization[]
): string[] {
  const chips: string[] = [];

  if (filters.q) {
    chips.push(`Search: “${filters.q}”`);
  }

  const categoryValue = filters.category ?? filters.category_id;
  if (categoryValue !== undefined && categoryValue !== null && categoryValue !== '') {
    const category = categories.find(
      (item) => item.slug === String(categoryValue) || String(item.id) === String(categoryValue)
    );
    chips.push(category?.name ?? `Category: ${String(categoryValue)}`);
  }

  if (
    filters.organization_id !== undefined &&
    filters.organization_id !== null &&
    filters.organization_id !== ''
  ) {
    const organization = organizations.find(
      (item) => String(item.id) === String(filters.organization_id)
    );
    chips.push(organization?.name ?? `Organization: ${String(filters.organization_id)}`);
  }

  if (filters.location) {
    chips.push(`Location: ${filters.location}`);
  }

  if (filters.deadline_window === 'open' || filters.open_only) {
    chips.push('Open only');
  } else if (filters.deadline_window) {
    chips.push(`Deadline within ${filters.deadline_window} days`);
  } else if (filters.deadline_within) {
    chips.push(`Deadline within ${filters.deadline_within} days`);
  }

  if (filters.featured || filters.is_featured) {
    chips.push('Featured only');
  }

  if (filters.sort && SORT_LABELS[filters.sort]) {
    chips.push(SORT_LABELS[filters.sort]);
  }

  return chips.length > 0 ? chips : ['All published opportunities'];
}

function buildOpportunitiesUrl(filters: SavedSearchFilters): string {
  const params = new URLSearchParams();

  const setParam = (key: string, value: string | number | boolean | null | undefined) => {
    if (value !== undefined && value !== null && value !== '' && value !== false) {
      params.set(key, String(value));
    }
  };

  setParam('q', filters.q);
  setParam('category', filters.category ?? filters.category_id);
  setParam('organization_id', filters.organization_id);
  setParam('location', filters.location);

  if (filters.deadline_window) {
    setParam('deadline_window', filters.deadline_window);
  } else if (filters.open_only) {
    setParam('deadline_window', 'open');
  } else if (filters.deadline_within) {
    setParam('deadline_window', filters.deadline_within);
  }

  setParam('sort', filters.sort);

  const queryString = params.toString();
  return queryString ? `/opportunities?${queryString}` : '/opportunities';
}

export function SavedSearchesPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedSearch | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      savedSearchesApi.list(),
      publicApi.getCategories(),
      publicApi.getOrganizations(),
    ]).then(([searchResult, categoryResult, organizationResult]) => {
      if (!active) return;

      if (searchResult.status === 'fulfilled') {
        setSavedSearches(searchResult.value);
      } else {
        toast.error('Unable to load saved searches.');
      }

      if (categoryResult.status === 'fulfilled') {
        setCategories(categoryResult.value);
      }

      if (organizationResult.status === 'fulfilled') {
        setOrganizations(organizationResult.value);
      }

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [toast]);

  const handleToggleNotifications = async (savedSearch: SavedSearch) => {
    const nextEnabled = !savedSearch.notifications_enabled;
    setTogglingId(savedSearch.id);
    setSavedSearches((prev) =>
      prev.map((item) =>
        item.id === savedSearch.id ? { ...item, notifications_enabled: nextEnabled } : item
      )
    );

    try {
      const updated = await savedSearchesApi.toggleNotifications(savedSearch.id, nextEnabled);
      setSavedSearches((prev) =>
        prev.map((item) => (item.id === savedSearch.id ? updated : item))
      );
      toast.success(
        updated.notifications_enabled
          ? 'Alerts enabled for this saved search.'
          : 'Alerts paused for this saved search.'
      );
    } catch {
      setSavedSearches((prev) =>
        prev.map((item) =>
          item.id === savedSearch.id
            ? { ...item, notifications_enabled: savedSearch.notifications_enabled }
            : item
        )
      );
      toast.error('Unable to update alerts for this saved search.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    try {
      await savedSearchesApi.remove(deleteTarget.id);
      setSavedSearches((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.success('Saved search deleted.');
    } catch {
      toast.error('Unable to delete this saved search.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Saved Searches
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Re-run your filters in one click and get notified when new matching opportunities are
            published.
          </p>
        </div>
        <Link
          to="/opportunities"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:border-blue-200 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Search className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          Explore Opportunities
        </Link>
      </div>

      <div className="mt-6 space-y-4">
        {loading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))
        ) : savedSearches.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title="No saved searches yet"
            description="Apply filters on the opportunities page, then choose “Save this search” to revisit it and receive alerts for new matches."
            action={
              <Link
                to="/opportunities"
                className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Browse Opportunities
              </Link>
            }
          />
        ) : (
          savedSearches.map((savedSearch) => (
            <article
              key={savedSearch.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-blue-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800/80"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                  <Search className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                      {savedSearch.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        savedSearch.notifications_enabled
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {savedSearch.notifications_enabled ? 'Alerts on' : 'Alerts off'}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {savedSearch.last_notified_at
                      ? `Last checked ${formatRelativeTime(savedSearch.last_notified_at)}`
                      : 'No alerts sent yet'}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {describeFilters(savedSearch.filters, categories, organizations).map((chip) => (
                      <span
                        key={chip}
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <BellRing
                    className="h-4 w-4 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Alerts
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={savedSearch.notifications_enabled}
                    aria-label={`Toggle alerts for ${savedSearch.name}`}
                    disabled={togglingId === savedSearch.id}
                    onClick={() => handleToggleNotifications(savedSearch)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                      savedSearch.notifications_enabled
                        ? 'bg-blue-700 dark:bg-blue-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        savedSearch.notifications_enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {savedSearch.notifications_enabled ? 'On' : 'Off'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(buildOpportunitiesUrl(savedSearch.filters))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Run search
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(savedSearch)}
                    aria-label={`Delete saved search ${savedSearch.name}`}
                    className="rounded-xl border border-slate-200 p-2 text-slate-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:hover:border-rose-800 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete saved search?"
        description={
          deleteTarget
            ? `“${deleteTarget.name}” and its alert settings will be removed. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete search"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
