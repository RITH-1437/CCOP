import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Check,
  CheckCheck,
  Clock,
  Info,
  Sparkles,
} from 'lucide-react';
import { notificationsApi } from '@/api/client';
import { EmptyState } from '@/components/EmptyState';
import { Pagination } from '@/components/Pagination';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Notification, NotificationType } from '@/types';
import { formatRelativeTime } from '@/utils/format';

function NotificationIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case 'opportunity':
      return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </div>
      );
    case 'deadline':
      return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
          <Clock className="h-5 w-5" aria-hidden="true" />
        </div>
      );
    case 'application':
      return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
          <Briefcase className="h-5 w-5" aria-hidden="true" />
        </div>
      );
    case 'saved_search':
      return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          <Bell className="h-5 w-5" aria-hidden="true" />
        </div>
      );
    default:
      return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <Info className="h-5 w-5" aria-hidden="true" />
        </div>
      );
  }
}

export function NotificationsPage() {
  const { refreshMe } = useAuth();
  const toast = useToast();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationsApi.list({
        filter,
        unread_only: filter === 'unread',
        page,
        per_page: 15,
      });
      setNotifications(res.data);
      setPagination({
        current_page: res.current_page,
        last_page: res.last_page,
        total: res.total,
      });
    } catch {
      toast.error('Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [filter, page, toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (notif: Notification) => {
    if (notif.is_read) return;
    setNotifications((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, is_read: true } : item))
    );
    try {
      await notificationsApi.markRead(notif.id);
      refreshMe().catch(() => undefined);
    } catch {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, is_read: false } : item))
      );
      toast.error('Failed to mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
      toast.success('All notifications marked as read.');
      refreshMe().catch(() => undefined);
      if (filter === 'unread') {
        loadNotifications();
      }
    } catch {
      toast.error('Could not mark all notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Deadline reminders, new opportunity alerts, and application updates.
          </p>
        </div>

        <button
          type="button"
          disabled={markingAll}
          onClick={handleMarkAllRead}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <CheckCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          {markingAll ? 'Updating…' : 'Mark all as read'}
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="mt-6 flex items-center gap-2">
        {(['all', 'unread'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setFilter(tab);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
              filter === tab
                ? 'bg-blue-700 text-white shadow-xs dark:bg-blue-600'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
            }`}
          >
            {tab === 'all' ? 'All Notifications' : 'Unread Only'}
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="mt-6 space-y-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title={filter === 'unread' ? 'All caught up!' : 'No notifications yet'}
            description={
              filter === 'unread'
                ? 'You have no unread alerts right now.'
                : 'Alerts for upcoming deadlines and matching opportunities will appear here.'
            }
          />
        ) : (
          <>
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-xs transition-colors sm:flex-row sm:items-center ${
                  notif.is_read
                    ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    : 'border-blue-200 bg-blue-50/50 dark:border-blue-800/70 dark:bg-blue-950/25'
                }`}
              >
                <div className="flex items-start gap-4">
                  <NotificationIcon type={notif.type} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {notif.title}
                      </h2>
                      {!notif.is_read ? (
                        <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" aria-label="Unread" />
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {notif.message}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>{formatRelativeTime(notif.created_at)}</span>
                      {notif.action_url ? (
                        notif.action_url.startsWith('/') ? (
                          <Link
                            to={notif.action_url}
                            onClick={() => handleMarkRead(notif)}
                            className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
                          >
                            View details →
                          </Link>
                        ) : (
                          <a
                            href={notif.action_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleMarkRead(notif)}
                            className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
                          >
                            Open link →
                          </a>
                        )
                      ) : null}
                    </div>
                  </div>
                </div>

                {!notif.is_read ? (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(notif)}
                    className="inline-flex shrink-0 items-center gap-1.5 self-end rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:self-center dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    Mark read
                  </button>
                ) : null}
              </div>
            ))}

            <Pagination
              currentPage={pagination.current_page}
              lastPage={pagination.last_page}
              total={pagination.total}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
