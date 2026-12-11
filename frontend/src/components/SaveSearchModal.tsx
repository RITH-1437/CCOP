import { useEffect, useState } from 'react';
import { BellRing, BookmarkPlus, X } from 'lucide-react';
import { ApiError, savedSearchesApi } from '@/api/client';
import { useToast } from '@/context/ToastContext';
import type { SavedSearch, SavedSearchFilters } from '@/types';

interface SaveSearchModalProps {
  open: boolean;
  initialName: string;
  filters: SavedSearchFilters;
  filterSummary: string[];
  onClose: () => void;
  onSaved: (savedSearch: SavedSearch) => void;
}

export function SaveSearchModal({
  open,
  initialName,
  filters,
  filterSummary,
  onClose,
  onSaved,
}: SaveSearchModalProps) {
  const toast = useToast();

  const [name, setName] = useState(initialName);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initialName);
    setNotificationsEnabled(true);
    setError(null);
    // Reset the form only when the dialog opens; later parent re-renders
    // (for example when category names finish loading) must not erase typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();

    if (!trimmedName) {
      setError('Give this search a name so you can recognize it later.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const saved = await savedSearchesApi.create({
        name: trimmedName,
        filters,
        notifications_enabled: notificationsEnabled,
      });
      toast.success(
        notificationsEnabled
          ? 'Search saved. We will alert you when new matches are published.'
          : 'Search saved. You can enable alerts later from Saved Searches.'
      );
      onSaved(saved);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.getFirstFieldError('name') ?? err.message
          : 'Unable to save this search. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-search-modal-title"
      aria-describedby="save-search-modal-description"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <BookmarkPlus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="save-search-modal-title"
                className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Save this search
              </h2>
              <p
                id="save-search-modal-description"
                className="mt-1 text-sm text-slate-600 dark:text-slate-300"
              >
                Use the current filters again and get notified when new matching opportunities are
                published.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close save search dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5">
          <label
            htmlFor="saved-search-name"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Search name
          </label>
          <input
            id="saved-search-name"
            type="text"
            required
            maxLength={100}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Remote internships in Phnom Penh"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'saved-search-name-error' : undefined}
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-900"
          />
          {error ? (
            <p
              id="saved-search-name-error"
              role="alert"
              className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              {error}
            </p>
          ) : null}

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Filters being saved
            </p>
            {filterSummary.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {filterSummary.map((label) => (
                  <span
                    key={label}
                    className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
                  >
                    {label}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                All published opportunities (no filters selected).
              </p>
            )}
          </div>

          <label className="mt-4 flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
            <div>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                <BellRing className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                Notify me about new matches
              </span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                Alerts use your in-app, email, and Telegram notification preferences.
              </span>
            </div>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-blue-700 dark:accent-blue-500"
            />
          </label>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {saving ? 'Saving…' : 'Save search'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
