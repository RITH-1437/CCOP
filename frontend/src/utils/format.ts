import type { ApplicationStatus, OpportunityStatus } from '@/types';

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Pending',
  'Reviewed',
  'Accepted',
  'Rejected',
  'Withdrawn',
];

export const OPPORTUNITY_STATUSES: OpportunityStatus[] = [
  'Draft',
  'Published',
  'Archived',
];

export type DeadlineUrgency = 'closed' | 'urgent' | 'soon' | 'open' | 'rolling';

export interface DeadlineInfo {
  urgency: DeadlineUrgency;
  label: string;
  daysRemaining: number | null;
  formattedDate: string;
}

/**
 * Parse a YYYY-MM-DD or ISO timestamp string and compute local calendar days remaining.
 */
export function getDeadlineInfo(deadline?: string | null): DeadlineInfo {
  if (!deadline) {
    return {
      urgency: 'rolling',
      label: 'Rolling / Open',
      daysRemaining: null,
      formattedDate: 'No fixed deadline',
    };
  }

  const dateOnly = deadline.slice(0, 10);
  const parts = dateOnly.split('-').map(Number);
  const target =
    parts.length === 3 && parts.every((n) => !Number.isNaN(n))
      ? new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59)
      : new Date(deadline);

  if (Number.isNaN(target.getTime())) {
    return {
      urgency: 'open',
      label: 'Open',
      daysRemaining: null,
      formattedDate: deadline,
    };
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const diffDays = Math.round((targetStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));

  const formattedDate = target.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (diffDays < 0) {
    return {
      urgency: 'closed',
      label: 'Closed',
      daysRemaining: diffDays,
      formattedDate,
    };
  }
  if (diffDays === 0) {
    return {
      urgency: 'urgent',
      label: 'Closes today',
      daysRemaining: 0,
      formattedDate,
    };
  }
  if (diffDays === 1) {
    return {
      urgency: 'urgent',
      label: 'Closes tomorrow',
      daysRemaining: 1,
      formattedDate,
    };
  }
  if (diffDays <= 7) {
    return {
      urgency: 'urgent',
      label: `Closes in ${diffDays} days`,
      daysRemaining: diffDays,
      formattedDate,
    };
  }
  if (diffDays <= 14) {
    return {
      urgency: 'soon',
      label: `Closes in ${diffDays} days`,
      daysRemaining: diffDays,
      formattedDate,
    };
  }

  return {
    urgency: 'open',
    label: `Open · ${diffDays}d left`,
    daysRemaining: diffDays,
    formattedDate,
  };
}

export function formatDate(value?: string | null, includeTime = false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function formatRelativeTime(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(value);
}

export function getInitials(name?: string | null): string {
  if (!name) return 'CC';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function splitLines(text?: string | null): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}
