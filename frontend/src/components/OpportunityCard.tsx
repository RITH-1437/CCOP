import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Calendar, Heart, MapPin, Sparkles } from 'lucide-react';
import { bookmarksApi, getStorageUrl } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Opportunity } from '@/types';
import { getDeadlineInfo, getInitials } from '@/utils/format';
import { CategoryIcon } from './CategoryIcon';
import { StatusBadge } from './StatusBadge';

interface OpportunityCardProps {
  opportunity: Opportunity;
  onBookmarkChange?: (opportunityId: number, isBookmarked: boolean) => void;
}

export function OpportunityCard({ opportunity, onBookmarkChange }: OpportunityCardProps) {
  const { isAuthenticated, refreshMe } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [bookmarked, setBookmarked] = useState<boolean>(Boolean(opportunity.is_bookmarked));
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    setBookmarked(Boolean(opportunity.is_bookmarked));
  }, [opportunity.is_bookmarked]);

  const deadlineInfo = getDeadlineInfo(opportunity.deadline);
  const orgLogoUrl = getStorageUrl(opportunity.organization?.logo_url ?? opportunity.organization?.logo);

  const handleToggleBookmark = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      toast.info('Please sign in to save opportunities to your bookmarks.');
      navigate('/login');
      return;
    }

    if (toggling) return;
    const nextState = !bookmarked;
    setBookmarked(nextState);
    setToggling(true);

    try {
      if (nextState) {
        await bookmarksApi.create(opportunity.id);
        toast.success('Saved to your bookmarks.');
      } else {
        await bookmarksApi.remove(opportunity.id);
        toast.info('Removed from bookmarks.');
      }
      onBookmarkChange?.(opportunity.id, nextState);
      refreshMe().catch(() => undefined);
    } catch {
      setBookmarked(!nextState);
      toast.error('Could not update bookmark. Please try again.');
    } finally {
      setToggling(false);
    }
  };

  return (
    <article className="group relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700">
      <div>
        {/* Header: Organization + Bookmark */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {orgLogoUrl ? (
              <img
                src={orgLogoUrl}
                alt={opportunity.organization?.name || 'Organization'}
                className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {getInitials(opportunity.organization?.name)}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                <Building2 className="mr-1 inline h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {opportunity.organization?.name ?? 'Partner Organization'}
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                <MapPin className="mr-1 inline h-3 w-3 text-slate-400" aria-hidden="true" />
                {opportunity.location || opportunity.organization?.location || 'Cambodia'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleBookmark}
            disabled={toggling}
            aria-label={bookmarked ? 'Remove from bookmarks' : 'Save to bookmarks'}
            aria-pressed={bookmarked}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors sm:h-9 sm:w-9 ${
              bookmarked
                ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-400'
                : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-rose-400'
            }`}
          >
            <Heart
              className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Title & Excerpt */}
        <Link
          to={`/opportunities/${opportunity.slug}`}
          className="mt-4 block rounded-lg focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400"
        >
          <h3 className="font-display line-clamp-2 text-lg font-semibold leading-snug text-slate-900 transition-colors group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-blue-400">
            {opportunity.title}
          </h3>
        </Link>

        {opportunity.description ? (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {opportunity.description}
          </p>
        ) : null}
      </div>

      {/* Footer Metadata */}
      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          {opportunity.category ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
              <CategoryIcon icon={opportunity.category.icon} className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              {opportunity.category.name}
            </span>
          ) : null}

          {opportunity.is_featured ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Featured
            </span>
          ) : null}

          <StatusBadge status={deadlineInfo.urgency} label={deadlineInfo.label} />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {deadlineInfo.formattedDate}
          </span>
          <Link
            to={`/opportunities/${opportunity.slug}`}
            className="inline-flex items-center gap-1 font-semibold text-blue-700 transition-all group-hover:translate-x-0.5 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Explore
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        </div>
      </div>
    </article>
  );
}
