import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Calendar, FileText, Pencil, Trash2, X } from 'lucide-react';
import { applicationsApi } from '@/api/client';
import { ConfirmModal } from '@/components/ConfirmModal';
import { EmptyState } from '@/components/EmptyState';
import { Pagination } from '@/components/Pagination';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Application, ApplicationStatus } from '@/types';
import { APPLICATION_STATUSES, formatDate, getDeadlineInfo } from '@/utils/format';

export function ApplicationsPage() {
  const { refreshMe } = useAuth();
  const toast = useToast();

  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [applications, setApplications] = useState<Application[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [editingNotesApp, setEditingNotesApp] = useState<Application | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Application | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await applicationsApi.list({
        status: statusFilter || undefined,
        page,
        per_page: 12,
      });
      setApplications(res.data);
      setPagination({
        current_page: res.current_page,
        last_page: res.last_page,
        total: res.total,
      });
    } catch {
      toast.error('Failed to load your applications.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, toast]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    if (!editingNotesApp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingNotes) setEditingNotesApp(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingNotesApp, savingNotes]);

  const handleStatusChange = async (app: Application, nextStatus: ApplicationStatus) => {
    const previous = app.status;
    setApplications((prev) =>
      prev.map((item) => (item.id === app.id ? { ...item, status: nextStatus } : item))
    );
    try {
      await applicationsApi.update(app.id, { status: nextStatus });
      toast.success(`Status updated to ${nextStatus}.`);
    } catch {
      setApplications((prev) =>
        prev.map((item) => (item.id === app.id ? { ...item, status: previous } : item))
      );
      toast.error('Could not update application status.');
    }
  };

  const openNotesEditor = (app: Application) => {
    setEditingNotesApp(app);
    setNotesDraft(app.notes ?? '');
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNotesApp) return;
    setSavingNotes(true);
    try {
      const updated = await applicationsApi.update(editingNotesApp.id, {
        notes: notesDraft.trim() || null,
      });
      setApplications((prev) =>
        prev.map((item) => (item.id === editingNotesApp.id ? { ...item, notes: updated.notes } : item))
      );
      toast.success('Application notes saved.');
      setEditingNotesApp(null);
    } catch {
      toast.error('Could not save notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await applicationsApi.remove(deleteTarget.id);
      setApplications((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.info('Application removed from tracker.');
      setDeleteTarget(null);
      refreshMe().catch(() => undefined);
    } catch {
      toast.error('Could not delete application.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Application Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Monitor submission statuses, interview reminders, and personal notes across every opportunity.
          </p>
        </div>
        <Link
          to="/opportunities"
          className="inline-flex items-center self-start rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          Find Opportunities
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('');
            setPage(1);
          }}
          aria-pressed={statusFilter === ''}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            statusFilter === ''
              ? 'bg-blue-700 text-white shadow-xs dark:bg-blue-600'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
          }`}
        >
          All
        </button>
        {APPLICATION_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => {
              setStatusFilter(status);
              setPage(1);
            }}
            aria-pressed={statusFilter === status}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === status
                ? 'bg-blue-700 text-white shadow-xs dark:bg-blue-600'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="mt-6">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : applications.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="h-6 w-6" />}
            title={statusFilter ? `No ${statusFilter} applications` : 'No tracked applications yet'}
            description="Open any opportunity detail page and click Track Application to monitor your progress."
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
          <div className="space-y-4">
            {applications.map((app) => {
              const opp = app.opportunity;
              const deadlineInfo = getDeadlineInfo(opp?.deadline);
              return (
                <div
                  key={app.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-blue-200 hover:shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800/80"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={app.status} />
                      {opp?.category ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {opp.category.name}
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <Calendar className="h-3.5 w-3.5" />
                        Applied {formatDate(app.applied_at)}
                      </span>
                    </div>

                    <Link
                      to={opp ? `/opportunities/${opp.slug}` : '#'}
                      className="font-display block truncate text-base font-bold text-slate-900 transition-colors hover:text-blue-700 dark:text-white dark:hover:text-blue-400"
                    >
                      {opp?.title ?? `Opportunity #${app.opportunity_id}`}
                    </Link>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {opp?.organization?.name ?? 'Organization'} · Deadline: {deadlineInfo.formattedDate}
                    </p>

                    {app.notes ? (
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                        <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{app.notes}</span>
                      </p>
                    ) : null}
                  </div>

                  {/* Inline Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <select
                      aria-label={`Change status for ${opp?.title ?? 'application'}`}
                      value={app.status}
                      onChange={(e) => handleStatusChange(app, e.target.value as ApplicationStatus)}
                      className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 focus:outline-none sm:h-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-500"
                    >
                      {APPLICATION_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => openNotesEditor(app)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:h-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Notes
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(app)}
                      aria-label={`Delete application for ${opp?.title ?? 'opportunity'}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 sm:h-9 sm:w-9 dark:border-slate-700 dark:hover:border-rose-800 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}

            <Pagination
              currentPage={pagination.current_page}
              lastPage={pagination.last_page}
              total={pagination.total}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Notes Drawer / Modal */}
      {editingNotesApp ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notes-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="notes-modal-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  Personal Application Notes
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {editingNotesApp.opportunity?.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingNotesApp(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNotes} className="mt-4 space-y-4">
              <textarea
                rows={5}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                aria-label="Personal application notes"
                placeholder="Write interview prep notes, submission reference ID, or follow-up dates…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
              />

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingNotesApp(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNotes}
                  className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {savingNotes ? 'Saving…' : 'Save Notes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove tracked application?"
        description={`Remove "${deleteTarget?.opportunity?.title ?? 'this application'}" from your application tracker? This action cannot be undone.`}
        confirmLabel="Remove"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
