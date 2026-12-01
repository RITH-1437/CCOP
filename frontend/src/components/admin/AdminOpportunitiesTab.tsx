import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { ApiError, adminApi, publicApi } from '@/api/client';
import { ConfirmModal } from '@/components/ConfirmModal';
import { Pagination } from '@/components/Pagination';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import type { Category, Opportunity, OpportunityStatus, Organization } from '@/types';
import { OPPORTUNITY_STATUSES, formatDate } from '@/utils/format';

interface OpportunityFormState {
  title: string;
  category_id: string;
  organization_id: string;
  location: string;
  deadline: string;
  source_url: string;
  status: OpportunityStatus;
  is_featured: boolean;
  description: string;
  requirements: string;
  benefits: string;
}

const EMPTY_FORM: OpportunityFormState = {
  title: '',
  category_id: '',
  organization_id: '',
  location: '',
  deadline: '',
  source_url: '',
  status: 'Published',
  is_featured: false,
  description: '',
  requirements: '',
  benefits: '',
};

export function AdminOpportunitiesTab() {
  const toast = useToast();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OpportunityStatus | ''>('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [form, setForm] = useState<OpportunityFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Opportunity | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.allSettled([publicApi.getCategories(), publicApi.getOrganizations()]).then(
      ([catRes, orgRes]) => {
        if (catRes.status === 'fulfilled') setCategories(catRes.value);
        if (orgRes.status === 'fulfilled') setOrganizations(orgRes.value);
      }
    );
  }, []);

  const loadOpportunities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listOpportunities({
        q: search.trim() || undefined,
        status: statusFilter || undefined,
        page,
        per_page: 10,
      });
      setOpportunities(res.data);
      setPagination({
        current_page: res.current_page,
        last_page: res.last_page,
        total: res.total,
      });
    } catch {
      toast.error('Failed to load opportunities.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, toast]);

  useEffect(() => {
    loadOpportunities();
  }, [loadOpportunities]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, saving]);

  const openCreateModal = () => {
    setEditingOpp(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0] ? String(categories[0].id) : '',
      organization_id: organizations[0] ? String(organizations[0].id) : '',
    });
    setModalOpen(true);
  };

  const openEditModal = (opp: Opportunity) => {
    setEditingOpp(opp);
    setForm({
      title: opp.title,
      category_id: String(opp.category_id),
      organization_id: String(opp.organization_id),
      location: opp.location ?? '',
      deadline: opp.deadline ? opp.deadline.slice(0, 10) : '',
      source_url: opp.source_url ?? '',
      status: opp.status,
      is_featured: Boolean(opp.is_featured),
      description: opp.description ?? '',
      requirements: opp.requirements ?? '',
      benefits: opp.benefits ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      category_id: Number(form.category_id),
      organization_id: Number(form.organization_id),
      location: form.location.trim() || null,
      deadline: form.deadline || null,
      source_url: form.source_url.trim() || null,
      status: form.status,
      is_featured: form.is_featured,
      description: form.description.trim() || null,
      requirements: form.requirements.trim() || null,
      benefits: form.benefits.trim() || null,
    };

    try {
      if (editingOpp) {
        await adminApi.updateOpportunity(editingOpp.id, payload);
        toast.success('Opportunity updated.');
      } else {
        await adminApi.createOpportunity(payload);
        toast.success('Opportunity created.');
      }
      setModalOpen(false);
      loadOpportunities();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save opportunity.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (opp: Opportunity, nextStatus: OpportunityStatus) => {
    try {
      await adminApi.updateOpportunity(opp.id, { status: nextStatus });
      setOpportunities((prev) =>
        prev.map((item) => (item.id === opp.id ? { ...item, status: nextStatus } : item))
      );
      toast.success(`Status changed to ${nextStatus}.`);
    } catch {
      toast.error('Could not update opportunity status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.deleteOpportunity(deleteTarget.id);
      toast.info('Opportunity deleted.');
      setDeleteTarget(null);
      loadOpportunities();
    } catch {
      toast.error('Could not delete opportunity.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search opportunities"
              placeholder="Search opportunities…"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-blue-500"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as OpportunityStatus | '');
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500"
          >
            <option value="">All Statuses</option>
            {OPPORTUNITY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          New Opportunity
        </button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Title & Organization</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Deadline</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                    Loading opportunities…
                  </td>
                </tr>
              ) : opportunities.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                    No opportunities match your search.
                  </td>
                </tr>
              ) : (
                opportunities.map((opp) => (
                  <tr key={opp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {opp.title}
                        </span>
                        {opp.is_featured ? (
                          <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {opp.organization?.name} · {opp.location || 'Cambodia'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {opp.category?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                      {opp.deadline ? formatDate(opp.deadline) : 'Rolling'}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={opp.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {opp.status !== 'Published' ? (
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(opp, 'Published')}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                          >
                            Publish
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(opp, 'Draft')}
                            className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                          >
                            Draft
                          </button>
                        )}
                        {opp.status !== 'Archived' ? (
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(opp, 'Archived')}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            Archive
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openEditModal(opp)}
                          aria-label={`Edit ${opp.title}`}
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/40 dark:hover:text-blue-400"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(opp)}
                          aria-label={`Delete ${opp.title}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        currentPage={pagination.current_page}
        lastPage={pagination.last_page}
        total={pagination.total}
        onPageChange={setPage}
      />

      {/* Create/Edit Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="opp-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2
                id="opp-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                {editingOpp ? 'Edit Opportunity' : 'Create New Opportunity'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="admin-opp-title"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Title *
                </label>
                <input
                  id="admin-opp-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-opp-category"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Category *
                  </label>
                  <select
                    id="admin-opp-category"
                    required
                    value={form.category_id}
                    onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  >
                    <option value="">Select category…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-opp-org"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Organization *
                  </label>
                  <select
                    id="admin-opp-org"
                    required
                    value={form.organization_id}
                    onChange={(e) => setForm((f) => ({ ...f, organization_id: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  >
                    <option value="">Select organization…</option>
                    {organizations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="admin-opp-location"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Location
                  </label>
                  <input
                    id="admin-opp-location"
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                    placeholder="Phnom Penh"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-opp-deadline"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Deadline
                  </label>
                  <input
                    id="admin-opp-deadline"
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-opp-status"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Status
                  </label>
                  <select
                    id="admin-opp-status"
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as OpportunityStatus }))
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  >
                    {OPPORTUNITY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-opp-url"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Official Source URL
                </label>
                <input
                  id="admin-opp-url"
                  type="url"
                  value={form.source_url}
                  onChange={(e) => setForm((f) => ({ ...f, source_url: e.target.value }))}
                  placeholder="https://example.org/apply"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-opp-description"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Description
                </label>
                <textarea
                  id="admin-opp-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-opp-requirements"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Requirements (one per line)
                  </label>
                  <textarea
                    id="admin-opp-requirements"
                    rows={3}
                    value={form.requirements}
                    onChange={(e) => setForm((f) => ({ ...f, requirements: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-opp-benefits"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Benefits (one per line)
                  </label>
                  <textarea
                    id="admin-opp-benefits"
                    rows={3}
                    value={form.benefits}
                    onChange={(e) => setForm((f) => ({ ...f, benefits: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))}
                  className="h-4 w-4 accent-blue-700 dark:accent-blue-500"
                />
                Feature this opportunity on the homepage
              </label>

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {saving ? 'Saving…' : editingOpp ? 'Save Changes' : 'Create Opportunity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete opportunity?"
        description={`Delete "${deleteTarget?.title}" permanently? Any linked bookmarks and applications will also be removed.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
