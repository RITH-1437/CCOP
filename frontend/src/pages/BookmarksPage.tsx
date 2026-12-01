import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark as BookmarkIcon, Briefcase, Calendar, Trash2 } from 'lucide-react';
import { applicationsApi, bookmarksApi } from '@/api/client';
import { EmptyState } from '@/components/EmptyState';
import { Pagination } from '@/components/Pagination';
import { SkeletonCard } from '@/components/SkeletonCard';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Bookmark } from '@/types';
import { getDeadlineInfo } from '@/utils/format';

export function BookmarksPage() {
  const { refreshMe } = useAuth();
  const toast = useToast();

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [trackingId, setTrackingId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const loadBookmarks = useCallback(async (targetPage: number) => {
    setLoading(true);
    try {
      const res = await bookmarksApi.list({ page: targetPage, per_page: 12 });
      setBookmarks(res.data);
      setPagination({
        current_page: res.current_page,
        last_page: res.last_page,
        total: res.total,
      });
    } catch {
      toast.error('Unable to load bookmarks.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBookmarks(page);
  }, [page, loadBookmarks]);

  const handleRemove = async (opportunityId: number) => {
    setRemovingId(opportunityId);
    try {
      await bookmarksApi.remove(opportunityId);
      setBookmarks((prev) => prev.filter((item) => item.opportunity_id !== opportunityId));
      setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
      toast.info('Removed from bookmarks.');
      refreshMe().catch(() => undefined);
    } catch {
      toast.error('Could not remove bookmark.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleTrackApplication = async (opportunityId: number) => {
    setTrackingId(opportunityId);
    try {
      await applicationsApi.create({
        opportunity_id: opportunityId,
        status: 'Pending',
      });
      toast.success('Added to your Application Tracker!');
      refreshMe().catch(() => undefined);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Already tracked or unable to track application.'
      );
    } finally {
      setTrackingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Saved Bookmarks
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Revisit saved listings, monitor deadlines, and move them directly to your Application Tracker.
          </p>
        </div>
        <Link
          to="/opportunities"
          className="inline-flex items-center self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:border-blue-200 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Discover More
        </Link>
      </div>

      <div className="mt-6">
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : bookmarks.length === 0 ? (
          <EmptyState
            icon={<BookmarkIcon className="h-6 w-6" />}
            title="No saved bookmarks yet"
            description="When you find an interesting internship, scholarship, or fellowship, tap the heart icon to save it here."
            action={
              <Link
                to="/opportunities"
                className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Explore Opportunities
              </Link>
            }
          />
        ) : (
          <div className="space-y-8">
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {bookmarks.map((bm) => {
                const opp = bm.opportunity;
                if (!opp) return null;
                const deadlineInfo = getDeadlineInfo(opp.deadline);
                return (
                  <article
                    key={bm.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-blue-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800/80"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-blue-700 dark:text-blue-400">
                            {opp.category?.name ?? 'Opportunity'}
                          </p>
                          <Link to={`/opportunities/${opp.slug}`}>
                            <h2 className="font-display mt-1 line-clamp-2 text-lg font-semibold text-slate-900 transition-colors hover:text-blue-700 dark:text-white dark:hover:text-blue-400">
                              {opp.title}
                            </h2>
                          </Link>
                          <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                            {opp.organization?.name} · {opp.location || 'Cambodia'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={removingId === opp.id}
                          onClick={() => handleRemove(opp.id)}
                          aria-label={`Remove ${opp.title} from bookmarks`}
                          className="rounded-lg p-2.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 sm:p-1.5 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <StatusBadge status={deadlineInfo.urgency} label={deadlineInfo.label} />
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Calendar className="h-3.5 w-3.5" />
                          {deadlineInfo.formattedDate}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={trackingId === opp.id}
                        onClick={() => handleTrackApplication(opp.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        <Briefcase className="h-3.5 w-3.5" />
                        {trackingId === opp.id ? 'Tracking…' : 'Track Application'}
                      </button>
                      <Link
                        to={`/opportunities/${opp.slug}`}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Details
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            <Pagination
              currentPage={pagination.current_page}
              lastPage={pagination.last_page}
              total={pagination.total}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
