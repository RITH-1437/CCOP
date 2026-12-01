import { useEffect, useState } from 'react';
import { Building2, Layers, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ApiError, adminApi, publicApi } from '@/api/client';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import type { Category, Organization } from '@/types';

const ICON_OPTIONS = ['briefcase', 'graduation-cap', 'laptop', 'award', 'book-open', 'users'];

export function AdminTaxonomyTab() {
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catForm, setCatForm] = useState({ name: '', icon: 'briefcase', description: '' });
  const [savingCat, setSavingCat] = useState(false);

  // Organization modal
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [orgForm, setOrgForm] = useState({ name: '', location: '', website: '', description: '' });
  const [savingOrg, setSavingOrg] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<
    { type: 'category'; item: Category } | { type: 'organization'; item: Organization } | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cats, orgs] = await Promise.all([
        publicApi.getCategories(),
        publicApi.getOrganizations(),
      ]);
      setCategories(cats);
      setOrganizations(orgs);
    } catch {
      toast.error('Failed to load categories and organizations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!catModalOpen && !orgModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (catModalOpen && !savingCat) setCatModalOpen(false);
        if (orgModalOpen && !savingOrg) setOrgModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [catModalOpen, orgModalOpen, savingCat, savingOrg]);

  const openCatModal = (cat?: Category) => {
    if (cat) {
      setEditingCat(cat);
      setCatForm({
        name: cat.name,
        icon: cat.icon ?? 'briefcase',
        description: cat.description ?? '',
      });
    } else {
      setEditingCat(null);
      setCatForm({ name: '', icon: 'briefcase', description: '' });
    }
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const payload = {
        name: catForm.name.trim(),
        icon: catForm.icon,
        description: catForm.description.trim() || null,
      };
      if (editingCat) {
        await adminApi.updateCategory(editingCat.id, payload);
        toast.success('Category updated.');
      } else {
        await adminApi.createCategory(payload);
        toast.success('Category created.');
      }
      setCatModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save category.');
    } finally {
      setSavingCat(false);
    }
  };

  const openOrgModal = (org?: Organization) => {
    if (org) {
      setEditingOrg(org);
      setOrgForm({
        name: org.name,
        location: org.location ?? '',
        website: org.website ?? '',
        description: org.description ?? '',
      });
    } else {
      setEditingOrg(null);
      setOrgForm({ name: '', location: '', website: '', description: '' });
    }
    setOrgModalOpen(true);
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      const payload = {
        name: orgForm.name.trim(),
        location: orgForm.location.trim() || null,
        website: orgForm.website.trim() || null,
        description: orgForm.description.trim() || null,
      };
      if (editingOrg) {
        await adminApi.updateOrganization(editingOrg.id, payload);
        toast.success('Organization updated.');
      } else {
        await adminApi.createOrganization(payload);
        toast.success('Organization created.');
      }
      setOrgModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save organization.');
    } finally {
      setSavingOrg(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'category') {
        await adminApi.deleteCategory(deleteTarget.item.id);
        toast.info('Category deleted.');
      } else {
        await adminApi.deleteOrganization(deleteTarget.item.id);
        toast.info('Organization deleted.');
      }
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Cannot delete item that is still referenced by existing opportunities.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Categories */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <Layers className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            Categories ({categories.length})
          </h2>
          <button
            type="button"
            onClick={() => openCatModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading…</p>
          ) : (
            categories.map((cat) => (
              <div key={cat.id} className="flex items-start justify-between gap-3 py-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                    <CategoryIcon icon={cat.icon} className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {cat.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {cat.description || cat.slug}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openCatModal(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/40 dark:hover:text-blue-400"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'category', item: cat })}
                    aria-label={`Delete ${cat.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Organizations */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <Building2 className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            Organizations ({organizations.length})
          </h2>
          <button
            type="button"
            onClick={() => openOrgModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Organization
          </button>
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading…</p>
          ) : (
            organizations.map((org) => (
              <div key={org.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {org.name}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {org.location || 'Cambodia'} {org.website ? `· ${org.website}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openOrgModal(org)}
                    aria-label={`Edit ${org.name}`}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/40 dark:hover:text-blue-400"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'organization', item: org })}
                    aria-label={`Delete ${org.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Category Modal */}
      {catModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3
                id="cat-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                {editingCat ? 'Edit Category' : 'Add Category'}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="admin-cat-name"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Name *
                </label>
                <input
                  id="admin-cat-name"
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-cat-icon"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Icon
                </label>
                <select
                  id="admin-cat-icon"
                  value={catForm.icon}
                  onChange={(e) => setCatForm((f) => ({ ...f, icon: e.target.value }))}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                >
                  {ICON_OPTIONS.map((icon) => (
                    <option key={icon} value={icon}>
                      {icon}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="admin-cat-desc"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Description
                </label>
                <textarea
                  id="admin-cat-desc"
                  rows={3}
                  value={catForm.description}
                  onChange={(e) => setCatForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {savingCat ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Organization Modal */}
      {orgModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="org-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3
                id="org-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                {editingOrg ? 'Edit Organization' : 'Add Organization'}
              </h3>
              <button
                type="button"
                onClick={() => setOrgModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveOrg} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="admin-org-name"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Name *
                </label>
                <input
                  id="admin-org-name"
                  type="text"
                  required
                  value={orgForm.name}
                  onChange={(e) => setOrgForm((f) => ({ ...f, name: e.target.value }))}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-org-location"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Location
                </label>
                <input
                  id="admin-org-location"
                  type="text"
                  value={orgForm.location}
                  onChange={(e) => setOrgForm((f) => ({ ...f, location: e.target.value }))}
                  placeholder="Phnom Penh, Cambodia"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-org-website"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Website URL
                </label>
                <input
                  id="admin-org-website"
                  type="url"
                  value={orgForm.website}
                  onChange={(e) => setOrgForm((f) => ({ ...f, website: e.target.value }))}
                  placeholder="https://organization.org"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-org-desc"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Description
                </label>
                <textarea
                  id="admin-org-desc"
                  rows={3}
                  value={orgForm.description}
                  onChange={(e) => setOrgForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOrgModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOrg}
                  className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {savingOrg ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type}?`}
        description={`Are you sure you want to delete "${deleteTarget?.item.name}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
