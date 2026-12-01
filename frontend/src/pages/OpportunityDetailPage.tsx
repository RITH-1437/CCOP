import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Globe,
  Heart,
  MapPin,
  Sparkles,
} from 'lucide-react';
import {
  ApiError,
  applicationsApi,
  bookmarksApi,
  getStorageUrl,
  opportunitiesApi,
} from '@/api/client';
import { CategoryIcon } from '@/components/CategoryIcon';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Application, ApplicationStatus, Opportunity } from '@/types';
import {
  APPLICATION_STATUSES,
  formatDate,
  getDeadlineInfo,
  getInitials,
  splitLines,
} from '@/utils/format';

export function OpportunityDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { isAuthenticated, refreshMe } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [bookmarked, setBookmarked] = useState(false);
  const [togglingBookmark, setTogglingBookmark] = useState(false);

  const [application, setApplication] = useState<Application | null>(null);
  const [appStatus, setAppStatus] = useState<ApplicationStatus>('Pending');
  const [appNotes, setAppNotes] = useState('');
  const [savingApp, setSavingApp] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setNotFound(false);

    opportunitiesApi
      .getBySlug(slug)
      .then((opp) => {
        if (!active) return;
        setOpportunity(opp);
        setBookmarked(Boolean(opp.is_bookmarked));
        if (opp.user_application) {
          setApplication(opp.user_application);
          setAppStatus(opp.user_application.status);
          setAppNotes(opp.user_application.notes ?? '');
        } else {
          setApplication(null);
          setAppStatus('Pending');
          setAppNotes('');
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          toast.error('Unable to load opportunity details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, toast]);

  const handleToggleBookmark = async () => {
    if (!opportunity) return;
    if (!isAuthenticated) {
      toast.info('Sign in to bookmark opportunities.');
      navigate('/login');
      return;
    }
    if (togglingBookmark) return;

    const next = !bookmarked;
    setBookmarked(next);
    setTogglingBookmark(true);
    try {
      if (next) {
        await bookmarksApi.create(opportunity.id);
        toast.success('Opportunity saved to bookmarks.');
      } else {
        await bookmarksApi.remove(opportunity.id);
        toast.info('Removed from bookmarks.');
      }
      refreshMe().catch(() => undefined);
    } catch {
      setBookmarked(!next);
      toast.error('Failed to update bookmark.');
    } finally {
      setTogglingBookmark(false);
    }
  };

  const handleSaveApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opportunity) return;
    if (!isAuthenticated) {
      toast.info('Please sign in to track your application.');
      navigate('/login');
      return;
    }

    setSavingApp(true);
    try {
      if (application) {
        const updated = await applicationsApi.update(application.id, {
          status: appStatus,
          notes: appNotes.trim() || null,
        });
        setApplication(updated);
        toast.success('Application tracker updated.');
      } else {
        const created = await applicationsApi.create({
          opportunity_id: opportunity.id,
          status: appStatus,
          notes: appNotes.trim() || null,
        });
        setApplication(created);
        toast.success('Application added to your tracker.');
        refreshMe().catch(() => undefined);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save application.');
    } finally {
      setSavingApp(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-6 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-6 grid gap-8 lg:grid-cols-3">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200 lg:col-span-2 dark:bg-slate-800" />
          <div className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (notFound || !opportunity) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="Opportunity not found"
          description="This listing may have been removed or its URL may have changed."
          action={
            <Link
              to="/opportunities"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Explore
            </Link>
          }
        />
      </div>
    );
  }

  const deadlineInfo = getDeadlineInfo(opportunity.deadline);
  const requirementsList = splitLines(opportunity.requirements);
  const benefitsList = splitLines(opportunity.benefits);
  const orgLogoUrl = getStorageUrl(
    opportunity.organization?.logo_url ?? opportunity.organization?.logo
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Link
        to="/opportunities"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Opportunities
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        {/* Main Content */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              {opportunity.category ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                  <CategoryIcon
                    icon={opportunity.category.icon}
                    className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400"
                  />
                  {opportunity.category.name}
                </span>
              ) : null}

              {opportunity.is_featured ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300">
                  <Sparkles className="h-3 w-3" />
                  Featured
                </span>
              ) : null}

              <StatusBadge status={deadlineInfo.urgency} label={deadlineInfo.label} />
            </div>

            <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {opportunity.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-slate-400" />
                {opportunity.organization?.name ?? 'Partner Organization'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-slate-400" />
                {opportunity.location || opportunity.organization?.location || 'Cambodia'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-400" />
                Deadline: {deadlineInfo.formattedDate}
              </span>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6 dark:border-slate-800">
              {opportunity.source_url ? (
                <a
                  href={opportunity.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Apply on Official Source
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}

              <button
                type="button"
                onClick={handleToggleBookmark}
                disabled={togglingBookmark}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  bookmarked
                    ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Heart className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} />
                {bookmarked ? 'Saved' : 'Save Opportunity'}
              </button>
            </div>
          </div>

          {/* Description */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Overview
            </h2>
            <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {opportunity.description || 'No additional description provided.'}
            </div>

            {requirementsList.length > 0 ? (
              <div className="mt-8 border-t border-slate-100 pt-6 dark:border-slate-800">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Requirements & Eligibility
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {requirementsList.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {benefitsList.length > 0 ? (
              <div className="mt-8 border-t border-slate-100 pt-6 dark:border-slate-800">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Benefits & Compensation
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {benefitsList.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                    >
                      <Sparkles
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Interactive Application Tracker Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Track Application
              </h2>
              {application ? <StatusBadge status={application.status} /> : null}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {application
                ? `Tracked since ${formatDate(application.applied_at)}`
                : 'Log your application progress and private notes.'}
            </p>

            {!isAuthenticated ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/60">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Sign in to track your application status and save personal notes.
                </p>
                <Link
                  to="/login"
                  className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Sign in to Track
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSaveApplication} className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="application-status"
                    className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Status
                  </label>
                  <select
                    id="application-status"
                    value={appStatus}
                    onChange={(e) => setAppStatus(e.target.value as ApplicationStatus)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
                  >
                    {APPLICATION_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="application-notes"
                    className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Personal Notes
                  </label>
                  <textarea
                    id="application-notes"
                    rows={3}
                    value={appNotes}
                    onChange={(e) => setAppNotes(e.target.value)}
                    placeholder="Submitted CV v2, interview date, contact person…"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingApp}
                  className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {savingApp
                    ? 'Saving…'
                    : application
                      ? 'Update Application'
                      : 'Start Tracking Application'}
                </button>
              </form>
            )}
          </div>

          {/* Organization Info Card */}
          {opportunity.organization ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                About Organization
              </h2>
              <div className="mt-4 flex items-center gap-3">
                {orgLogoUrl ? (
                  <img
                    src={orgLogoUrl}
                    alt={opportunity.organization.name}
                    className="h-12 w-12 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {getInitials(opportunity.organization.name)}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {opportunity.organization.name}
                  </p>
                  {opportunity.organization.location ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {opportunity.organization.location}
                    </p>
                  ) : null}
                </div>
              </div>

              {opportunity.organization.description ? (
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {opportunity.organization.description}
                </p>
              ) : null}

              {opportunity.organization.website ? (
                <a
                  href={opportunity.organization.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  Visit Official Website
                </a>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
