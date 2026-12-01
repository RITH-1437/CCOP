import { useEffect, useState } from 'react';
import { Pencil, Play, Plus, RefreshCw, Rss, Trash2, X } from 'lucide-react';
import { ApiError, adminApi, publicApi } from '@/api/client';
import { ConfirmModal } from '@/components/ConfirmModal';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import type { Category, OpportunitySource, Organization, SyncSummary } from '@/types';
import { formatDate } from '@/utils/format';

interface SourceFormState {
  name: string;
  url: string;
  source_type: string;
  default_category_id: string;
  default_organization_id: string;
  is_active: boolean;
}

const EMPTY_SOURCE: SourceFormState = {
  name: '',
  url: '',
  source_type: 'json',
  default_category_id: '',
  default_organization_id: '',
  is_active: true,
};

export function AdminSourcesTab() {
  const toast = useToast();

  const [sources, setSources] = useState<OpportunitySource[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [syncSummary, setSyncSummary] = useState<SyncSummary | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<OpportunitySource | null>(null);
  const [form, setForm] = useState<SourceFormState>(EMPTY_SOURCE);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<OpportunitySource | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [srcRes, catRes, orgRes] = await Promise.all([
        adminApi.listSources(),
        publicApi.getCategories(),
        publicApi.getOrganizations(),
      ]);
      setSources(srcRes);
      setCategories(catRes);
      setOrganizations(orgRes);
    } catch {
      toast.error('Failed to load opportunity sources.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, saving]);

  const openModal = (src?: OpportunitySource) => {
    if (src) {
      setEditingSource(src);
      setForm({
        name: src.name,
        url: src.url,
        source_type: src.source_type || 'json',
        default_category_id: src.default_category_id ? String(src.default_category_id) : '',
        default_organization_id: src.default_organization_id
          ? String(src.default_organization_id)
          : '',
        is_active: Boolean(src.is_active),
      });
    } else {
      setEditingSource(null);
      setForm(EMPTY_SOURCE);
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        url: form.url.trim(),
        source_type: form.source_type,
        default_category_id: form.default_category_id ? Number(form.default_category_id) : null,
        default_organization_id: form.default_organization_id
          ? Number(form.default_organization_id)
          : null,
        is_active: form.is_active,
      };
      if (editingSource) {
        await adminApi.updateSource(editingSource.id, payload);
        toast.success('Source feed updated.');
      } else {
        await adminApi.createSource(payload);
        toast.success('Source feed added.');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not save source feed.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (src: OpportunitySource) => {
    try {
      const updated = await adminApi.updateSource(src.id, { is_active: !src.is_active });
      setSources((prev) => prev.map((item) => (item.id === src.id ? updated : item)));
      toast.info(`${src.name} ${updated.is_active ? 'enabled' : 'paused'}.`);
    } catch {
      toast.error('Failed to update source state.');
    }
  };

  const handleSyncNow = async (sourceId?: number) => {
    if (sourceId) setSyncingId(sourceId);
    else setSyncingAll(true);

    try {
      const summary = await adminApi.syncSources(sourceId);
      setSyncSummary(summary);
      toast.success(
        `Sync complete: ${summary.total_imported} opportunities imported across ${summary.synced_sources} source(s).`
      );
      loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Source synchronization failed.');
    } finally {
      setSyncingAll(false);
      setSyncingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.deleteSource(deleteTarget.id);
      toast.info('Source deleted.');
      setDeleteTarget(null);
      loadAll();
    } catch {
      toast.error('Could not delete source.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Automated Sources & Collector
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure external JSON, RSS, or Atom opportunity feeds and run on-demand ingestion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingAll}
            onClick={() => handleSyncNow()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-800 transition-colors hover:bg-blue-100 disabled:opacity-60 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-950"
          >
            <RefreshCw className={`h-4 w-4 ${syncingAll ? 'animate-spin' : ''}`} />
            {syncingAll ? 'Syncing…' : 'Sync Now'}
          </button>

          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            Add Source
          </button>
        </div>
      </div>

      {/* Live Sync Summary Banner */}
      {syncSummary ? (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 shadow-xs dark:border-blue-800/70 dark:bg-blue-950/30">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-blue-900 dark:text-blue-200">
              Last Sync Summary: {syncSummary.total_imported} imported from{' '}
              {syncSummary.synced_sources} source(s)
            </p>
            <button
              type="button"
              onClick={() => setSyncSummary(null)}
              className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300"
            >
              Dismiss
            </button>
          </div>
          {syncSummary.results && syncSummary.results.length > 0 ? (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {syncSummary.results.map((r) => (
                <div
                  key={r.source_id}
                  className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 text-xs dark:bg-slate-900/70"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {r.name}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {r.status} · +{r.imported_count}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Sources List */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            Loading sources…
          </div>
        ) : sources.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <Rss className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              No feed sources configured
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add a JSON, RSS, or Atom endpoint to collect opportunities automatically.
            </p>
          </div>
        ) : (
            sources.map((src) => (
            <div
              key={src.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {src.name}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {src.source_type}
                  </span>
                  <StatusBadge
                    status={src.is_active ? 'active' : 'inactive'}
                    label={src.is_active ? 'Active' : 'Paused'}
                  />
                  {src.last_error ? <StatusBadge status="error" label="Sync error" /> : null}
                </div>

                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{src.url}</p>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Last synced: {src.last_synced_at ? formatDate(src.last_synced_at, true) : 'Never'}{' '}
                  · Imported: {src.last_imported_count}
                  {src.last_status ? ` · Status: ${src.last_status}` : ''}
                </p>

                {src.last_error ? (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{src.last_error}</p>
                ) : null}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncingId === src.id}
                  onClick={() => handleSyncNow(src.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 disabled:opacity-60 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950"
                >
                  <Play className="h-3.5 w-3.5" />
                  {syncingId === src.id ? 'Syncing…' : 'Sync'}
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleActive(src)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {src.is_active ? 'Pause' : 'Activate'}
                </button>

                <button
                  type="button"
                  onClick={() => openModal(src)}
                  aria-label={`Edit ${src.name}`}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/40 dark:hover:text-blue-400"
                >
                  <Pencil className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(src)}
                  aria-label={`Delete ${src.name}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="source-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3
                id="source-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                {editingSource ? 'Edit Source Feed' : 'Add Opportunity Source'}
              </h3>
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
                  htmlFor="admin-source-name"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Source Name *
                </label>
                <input
                  id="admin-source-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="ASEAN Scholarships Feed"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-source-url"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Feed URL *
                </label>
                <input
                  id="admin-source-url"
                  type="url"
                  required
                  value={form.url}
                  onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                  placeholder="https://example.org/opportunities.json"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="admin-source-type"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Type
                  </label>
                  <select
                    id="admin-source-type"
                    value={form.source_type}
                    onChange={(e) => setForm((f) => ({ ...f, source_type: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  >
                    <option value="json">JSON</option>
                    <option value="rss">RSS</option>
                    <option value="html">HTML</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-source-category"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Default Category
                  </label>
                  <select
                    id="admin-source-category"
                    value={form.default_category_id}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, default_category_id: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  >
                    <option value="">None</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-source-org"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Default Org
                  </label>
                  <select
                    id="admin-source-org"
                    value={form.default_organization_id}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, default_organization_id: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                  >
                    <option value="">None</option>
                    {organizations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                  className="h-4 w-4 accent-blue-700 dark:accent-blue-500"
                />
                Source is active for automated sync
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {saving ? 'Saving…' : 'Save Source'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete feed source?"
        description={`Remove "${deleteTarget?.name}" from the collector configuration?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
