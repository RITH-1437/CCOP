import type {
  AdminAnalytics,
  Application,
  ApplicationStatus,
  AuthResponse,
  Bookmark,
  Category,
  MeResponse,
  Notification,
  NotificationPreference,
  Opportunity,
  OpportunityQueryParams,
  OpportunitySource,
  OpportunityStatus,
  Organization,
  PaginatedResponse,
  PlatformStats,
  RoleName,
  SavedSearch,
  SavedSearchFilters,
  SyncSummary,
  User,
} from '@/types';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
export const TOKEN_STORAGE_KEY = 'ccop_token';

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }

  getFirstFieldError(field: string): string | undefined {
    return this.errors?.[field]?.[0];
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

/**
 * Resolve storage-relative file paths (e.g. "avatars/me.jpg" or "/storage/...") cleanly.
 */
export function getStorageUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) {
    return path;
  }
  const normalized = path.replace(/^\/+/, '');
  const apiOrigin = /^https?:\/\//i.test(API_BASE_URL)
    ? new URL(API_BASE_URL).origin
    : '';

  if (normalized.startsWith('storage/')) {
    return `${apiOrigin}/${normalized}`;
  }
  return `${apiOrigin}/storage/${normalized}`;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
}

function buildQueryString(
  params?: Record<string, string | number | boolean | undefined | null>
): string {
  if (!params) return '';
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, String(value));
    }
  });
  const str = search.toString();
  return str ? `?${str}` : '';
}

function parseErrorPayload(payload: unknown, fallbackStatus: number): ApiError {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const rawErrors =
      record.errors && typeof record.errors === 'object'
        ? (record.errors as Record<string, string[]>)
        : undefined;

    let message =
      typeof record.message === 'string' && record.message.trim()
        ? record.message
        : `Request failed with status ${fallbackStatus}`;

    if (rawErrors) {
      const firstKey = Object.keys(rawErrors)[0];
      const firstMsg = firstKey ? rawErrors[firstKey]?.[0] : undefined;
      if (firstMsg && (!record.message || record.message === 'The given data was invalid.')) {
        message = firstMsg;
      }
    }

    return new ApiError(message, fallbackStatus, rawErrors);
  }
  return new ApiError(`Request failed with status ${fallbackStatus}`, fallbackStatus);
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { body, params, headers: customHeaders, ...init } = options;
  const token = getStoredToken();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const headers = new Headers(customHeaders);
  headers.set('Accept', 'application/json');
  if (!isFormData && body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const url = `${API_BASE_URL}${endpoint}${buildQueryString(params)}`;

  const response = await fetch(url, {
    ...init,
    headers,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : await response.text().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token) {
      setStoredToken(null);
      window.dispatchEvent(new CustomEvent('ccop:unauthorized'));
    }
    throw parseErrorPayload(payload, response.status);
  }

  return payload as T;
}

function unwrapData<T>(payload: T | { data: T }): T {
  if (
    payload &&
    typeof payload === 'object' &&
    'data' in payload &&
    !('current_page' in payload) &&
    !('meta' in payload)
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

function normalizePaginated<T>(payload: unknown): PaginatedResponse<T> {
  if (Array.isArray(payload)) {
    return {
      data: payload as T[],
      current_page: 1,
      last_page: 1,
      per_page: payload.length || 12,
      total: payload.length,
    };
  }

  const obj = (payload ?? {}) as Record<string, unknown>;
  const items = Array.isArray(obj.data) ? (obj.data as T[]) : [];
  const meta = (obj.meta && typeof obj.meta === 'object' ? obj.meta : obj) as Record<string, unknown>;

  return {
    data: items,
    current_page: Number(meta.current_page ?? 1),
    last_page: Number(meta.last_page ?? 1),
    per_page: Number(meta.per_page ?? (items.length || 12)),
    total: Number(meta.total ?? items.length),
  };
}

export const authApi = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const res = await request<AuthResponse | { data: AuthResponse }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    return unwrapData(res);
  },

  async register(payload: {
    full_name: string;
    email: string;
    password: string;
    password_confirmation: string;
    phone?: string;
  }): Promise<AuthResponse> {
    const res = await request<AuthResponse | { data: AuthResponse }>('/auth/register', {
      method: 'POST',
      body: payload,
    });
    return unwrapData(res);
  },

  async logout(): Promise<void> {
    await request<void>('/auth/logout', { method: 'POST' });
  },

  async me(): Promise<MeResponse> {
    const res = await request<MeResponse | User | { data: MeResponse | User }>('/auth/me');
    const unwrapped = unwrapData(res);
    if ('user' in unwrapped) {
      return {
        user: unwrapped.user,
        stats: unwrapped.stats ?? {
          bookmarks_count: 0,
          applications_count: 0,
          unread_notifications_count: 0,
        },
      };
    }
    return {
      user: unwrapped as User,
      stats: {
        bookmarks_count: 0,
        applications_count: 0,
        unread_notifications_count: 0,
      },
    };
  },
};

export const profileApi = {
  async updateProfile(payload: {
    full_name: string;
    phone?: string;
    bio?: string | null;
    interests?: string[];
  }): Promise<User> {
    const res = await request<User | { user: User } | { data: User }>('/profile', {
      method: 'PUT',
      body: payload,
    });
    const unwrapped = unwrapData(res);
    return 'user' in unwrapped ? unwrapped.user : unwrapped;
  },

  async uploadAvatar(file: File): Promise<User> {
    const formData = new FormData();
    formData.append('avatar', file);
    const res = await request<User | { user: User } | { data: User }>('/profile/avatar', {
      method: 'POST',
      body: formData,
    });
    const unwrapped = unwrapData(res);
    return 'user' in unwrapped ? unwrapped.user : unwrapped;
  },

  async uploadResume(file: File): Promise<User> {
    const formData = new FormData();
    formData.append('resume', file);
    const res = await request<User | { user: User } | { data: User }>('/profile/resume', {
      method: 'POST',
      body: formData,
    });
    const unwrapped = unwrapData(res);
    return 'user' in unwrapped ? unwrapped.user : unwrapped;
  },

  async changePassword(payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }): Promise<{ message: string }> {
    return request<{ message: string }>('/profile/password', {
      method: 'PUT',
      body: payload,
    });
  },

  async getNotificationPreferences(): Promise<NotificationPreference> {
    const res = await request<NotificationPreference | { data: NotificationPreference }>(
      '/notifications/preferences'
    );
    return unwrapData(res);
  },

  async updateNotificationPreferences(
    payload: Partial<NotificationPreference>
  ): Promise<NotificationPreference> {
    const res = await request<NotificationPreference | { data: NotificationPreference }>(
      '/notifications/preferences',
      {
        method: 'PUT',
        body: payload,
      }
    );
    return unwrapData(res);
  },
};

export const publicApi = {
  async getStats(): Promise<PlatformStats> {
    const res = await request<Record<string, unknown> | { data: Record<string, unknown> }>(
      '/opportunities/stats'
    );
    const raw = unwrapData(res);
    return {
      total_opportunities: Number(raw.total_opportunities ?? 0),
      active_opportunities: Number(raw.active_opportunities ?? raw.open_opportunities ?? 0),
      total_organizations: Number(raw.total_organizations ?? 0),
      total_categories: Number(raw.total_categories ?? 0),
    };
  },

  async getCategories(): Promise<Category[]> {
    const res = await request<Category[] | { data: Category[] }>('/categories');
    return unwrapData(res);
  },

  async getOrganizations(): Promise<Organization[]> {
    const res = await request<Organization[] | { data: Organization[] }>('/organizations');
    return unwrapData(res);
  },
};

export const opportunitiesApi = {
  async list(params: OpportunityQueryParams = {}): Promise<PaginatedResponse<Opportunity>> {
    const isOpenOnly = params.deadline_window === 'open';
    const deadlineWithin =
      params.deadline_window && params.deadline_window !== 'open'
        ? params.deadline_window
        : undefined;

    const res = await request<unknown>('/opportunities', {
      params: {
        q: params.q,
        category: params.category ?? params.category_id,
        organization_id: params.organization_id,
        location: params.location,
        open_only: isOpenOnly ? 1 : undefined,
        deadline_within: deadlineWithin,
        sort: params.sort,
        featured: params.featured ? 1 : undefined,
        status: params.status,
        page: params.page,
        per_page: params.per_page,
      },
    });
    return normalizePaginated<Opportunity>(res);
  },

  async getBySlug(slug: string): Promise<Opportunity> {
    const res = await request<Opportunity | { data: Opportunity }>(`/opportunities/${encodeURIComponent(slug)}`);
    return unwrapData(res);
  },
};

export const recommendationsApi = {
  async list(): Promise<Opportunity[]> {
    const res = await request<Opportunity[] | { data: Opportunity[] }>('/recommendations');
    return unwrapData(res);
  },
};

export const bookmarksApi = {
  async list(params?: { page?: number; per_page?: number }): Promise<PaginatedResponse<Bookmark>> {
    const res = await request<unknown>('/bookmarks', { params });
    return normalizePaginated<Bookmark>(res);
  },

  async create(opportunityId: number): Promise<Bookmark> {
    const res = await request<{ bookmarked?: boolean; data?: Bookmark }>('/bookmarks/toggle', {
      method: 'POST',
      body: { opportunity_id: opportunityId },
    });
    if (res?.data) {
      return res.data;
    }
    return {
      id: 0,
      user_id: 0,
      opportunity_id: opportunityId,
      created_at: new Date().toISOString(),
    };
  },

  async remove(opportunityId: number): Promise<void> {
    await request<void>(`/bookmarks/${opportunityId}`, { method: 'DELETE' });
  },
};

export const savedSearchesApi = {
  async list(): Promise<SavedSearch[]> {
    const res = await request<SavedSearch[] | { data: SavedSearch[] }>('/saved-searches');
    return unwrapData(res);
  },

  async create(payload: {
    name: string;
    filters: SavedSearchFilters;
    notifications_enabled?: boolean;
  }): Promise<SavedSearch> {
    const res = await request<SavedSearch | { data: SavedSearch }>('/saved-searches', {
      method: 'POST',
      body: payload,
    });
    return unwrapData(res);
  },

  async update(
    id: number,
    payload: {
      name?: string;
      filters?: SavedSearchFilters;
      notifications_enabled?: boolean;
    }
  ): Promise<SavedSearch> {
    const res = await request<SavedSearch | { data: SavedSearch }>(`/saved-searches/${id}`, {
      method: 'PATCH',
      body: payload,
    });
    return unwrapData(res);
  },

  async toggleNotifications(id: number, enabled?: boolean): Promise<SavedSearch> {
    const res = await request<SavedSearch | { data: SavedSearch }>(
      `/saved-searches/${id}/notifications`,
      {
        method: 'PATCH',
        body: enabled === undefined ? {} : { notifications_enabled: enabled },
      }
    );
    return unwrapData(res);
  },

  async remove(id: number): Promise<void> {
    await request<void>(`/saved-searches/${id}`, { method: 'DELETE' });
  },
};

export const applicationsApi = {
  async list(params?: {
    status?: ApplicationStatus | '';
    page?: number;
    per_page?: number;
  }): Promise<PaginatedResponse<Application>> {
    const res = await request<unknown>('/applications', { params });
    return normalizePaginated<Application>(res);
  },

  async create(payload: {
    opportunity_id: number;
    status?: ApplicationStatus;
    notes?: string | null;
  }): Promise<Application> {
    const res = await request<Application | { data: Application }>('/applications', {
      method: 'POST',
      body: payload,
    });
    return unwrapData(res);
  },

  async update(
    id: number,
    payload: { status?: ApplicationStatus; notes?: string | null }
  ): Promise<Application> {
    const res = await request<Application | { data: Application }>(`/applications/${id}`, {
      method: 'PATCH',
      body: payload,
    });
    return unwrapData(res);
  },

  async remove(id: number): Promise<void> {
    await request<void>(`/applications/${id}`, { method: 'DELETE' });
  },
};

export const notificationsApi = {
  async list(params?: {
    filter?: 'all' | 'unread';
    unread_only?: boolean;
    page?: number;
    per_page?: number;
  }): Promise<PaginatedResponse<Notification> & { unread_count?: number }> {
    const res = await request<Record<string, unknown>>('/notifications', {
      params: {
        filter: params?.filter,
        unread_only: params?.unread_only ? 1 : undefined,
        page: params?.page,
        per_page: params?.per_page,
      },
    });
    const paginated = normalizePaginated<Notification>(res);
    const meta = (res?.meta && typeof res.meta === 'object' ? res.meta : {}) as Record<string, unknown>;
    const unread =
      typeof res?.unread_count === 'number'
        ? res.unread_count
        : typeof meta.unread_count === 'number'
          ? meta.unread_count
          : undefined;
    return {
      ...paginated,
      unread_count: unread,
    };
  },

  async markRead(id: number): Promise<Notification> {
    const res = await request<Notification | { data: Notification }>(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
    return unwrapData(res);
  },

  async markAllRead(): Promise<{ message?: string }> {
    return request<{ message?: string }>('/notifications/read-all', {
      method: 'POST',
    });
  },
};

export interface OpportunityPayload {
  title: string;
  category_id: number;
  organization_id: number;
  description?: string | null;
  requirements?: string | null;
  benefits?: string | null;
  location?: string | null;
  deadline?: string | null;
  source_url?: string | null;
  status: OpportunityStatus;
  is_featured?: boolean;
}

export interface CategoryPayload {
  name: string;
  slug?: string;
  icon?: string | null;
  description?: string | null;
}

export interface OrganizationPayload {
  name: string;
  website?: string | null;
  location?: string | null;
  description?: string | null;
  logo?: string | null;
}

export interface SourcePayload {
  name: string;
  url: string;
  source_type: string;
  default_category_id?: number | null;
  default_organization_id?: number | null;
  is_active: boolean;
}

export const adminApi = {
  async getAnalytics(): Promise<AdminAnalytics> {
    const res = await request<Record<string, unknown> | { data: Record<string, unknown> }>(
      '/admin/analytics'
    );
    const raw = unwrapData(res);
    const kpis = (raw.kpis ?? {}) as Record<string, unknown>;
    const byCategory = Array.isArray(raw.category_distribution)
      ? raw.category_distribution
      : Array.isArray(raw.by_category)
        ? raw.by_category
        : [];
    const appFunnel = Array.isArray(raw.application_funnel)
      ? raw.application_funnel
      : Object.entries((raw.applications_by_status ?? {}) as Record<string, unknown>).map(
          ([status, count]) => ({
            status: status as ApplicationStatus,
            count: Number(count ?? 0),
          })
        );
    const statusBreakdown = Array.isArray(raw.opportunity_status_breakdown)
      ? raw.opportunity_status_breakdown
      : Object.entries((raw.by_status ?? {}) as Record<string, unknown>).map(
          ([status, count]) => ({
            status: status as OpportunityStatus,
            count: Number(count ?? 0),
          })
        );
    const recentRaw = Array.isArray(raw.recent_activity) ? raw.recent_activity : [];

    return {
      kpis: {
        total_opportunities: Number(kpis.total_opportunities ?? 0),
        active_opportunities: Number(
          kpis.active_opportunities ?? kpis.published_opportunities ?? 0
        ),
        total_users: Number(kpis.total_users ?? 0),
        total_applications: Number(kpis.total_applications ?? 0),
        total_organizations: Number(kpis.total_organizations ?? 0),
        total_bookmarks: Number(kpis.total_bookmarks ?? 0),
      },
      category_distribution: byCategory.map((item) => {
        const row = item as Record<string, unknown>;
        return {
          id: typeof row.id === 'number' ? row.id : undefined,
          name: String(row.name ?? ''),
          slug: typeof row.slug === 'string' ? row.slug : undefined,
          count: Number(row.count ?? row.opportunities_count ?? 0),
        };
      }),
      application_funnel: appFunnel,
      opportunity_status_breakdown: statusBreakdown,
      top_organizations: Array.isArray(raw.top_organizations)
        ? (raw.top_organizations as AdminAnalytics['top_organizations'])
        : [],
      upcoming_deadlines: Array.isArray(raw.upcoming_deadlines)
        ? (raw.upcoming_deadlines as AdminAnalytics['upcoming_deadlines'])
        : [],
      recent_activity: recentRaw.map((item, idx) => {
        const row = item as Record<string, unknown>;
        return {
          id: (row.id as string | number | undefined) ?? idx,
          type: String(row.type ?? 'activity'),
          title: String(row.title ?? ''),
          description:
            typeof row.description === 'string'
              ? row.description
              : typeof row.status === 'string'
                ? `Status: ${row.status}`
                : undefined,
          timestamp: String(row.timestamp ?? ''),
        };
      }),
    };
  },

  async downloadAnalyticsCsv(): Promise<Blob> {
    const token = getStoredToken();
    const response = await fetch(`${API_BASE_URL}/admin/analytics/export`, {
      headers: {
        Accept: 'text/csv',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw parseErrorPayload(payload, response.status);
    }

    return response.blob();
  },

  async listOpportunities(
    params: OpportunityQueryParams = {}
  ): Promise<PaginatedResponse<Opportunity>> {
    const res = await request<unknown>('/admin/opportunities', {
      params: {
        q: params.q,
        category_id: params.category_id,
        organization_id: params.organization_id,
        status: params.status,
        page: params.page,
        per_page: params.per_page,
      },
    });
    return normalizePaginated<Opportunity>(res);
  },

  async createOpportunity(payload: OpportunityPayload): Promise<Opportunity> {
    const res = await request<Opportunity | { data: Opportunity }>('/admin/opportunities', {
      method: 'POST',
      body: payload,
    });
    return unwrapData(res);
  },

  async updateOpportunity(id: number, payload: Partial<OpportunityPayload>): Promise<Opportunity> {
    const res = await request<Opportunity | { data: Opportunity }>(`/admin/opportunities/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return unwrapData(res);
  },

  async deleteOpportunity(id: number): Promise<void> {
    await request<void>(`/admin/opportunities/${id}`, { method: 'DELETE' });
  },

  async createCategory(payload: CategoryPayload): Promise<Category> {
    const res = await request<Category | { data: Category }>('/admin/categories', {
      method: 'POST',
      body: payload,
    });
    return unwrapData(res);
  },

  async updateCategory(id: number, payload: Partial<CategoryPayload>): Promise<Category> {
    const res = await request<Category | { data: Category }>(`/admin/categories/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return unwrapData(res);
  },

  async deleteCategory(id: number): Promise<void> {
    await request<void>(`/admin/categories/${id}`, { method: 'DELETE' });
  },

  async createOrganization(payload: OrganizationPayload): Promise<Organization> {
    const res = await request<Organization | { data: Organization }>('/admin/organizations', {
      method: 'POST',
      body: payload,
    });
    return unwrapData(res);
  },

  async updateOrganization(id: number, payload: Partial<OrganizationPayload>): Promise<Organization> {
    const res = await request<Organization | { data: Organization }>(`/admin/organizations/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return unwrapData(res);
  },

  async deleteOrganization(id: number): Promise<void> {
    await request<void>(`/admin/organizations/${id}`, { method: 'DELETE' });
  },

  async listSources(): Promise<OpportunitySource[]> {
    const res = await request<OpportunitySource[] | { data: OpportunitySource[] }>('/admin/sources');
    return unwrapData(res);
  },

  async createSource(payload: SourcePayload): Promise<OpportunitySource> {
    const res = await request<OpportunitySource | { data: OpportunitySource }>('/admin/sources', {
      method: 'POST',
      body: payload,
    });
    return unwrapData(res);
  },

  async updateSource(id: number, payload: Partial<SourcePayload>): Promise<OpportunitySource> {
    const res = await request<OpportunitySource | { data: OpportunitySource }>(`/admin/sources/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return unwrapData(res);
  },

  async deleteSource(id: number): Promise<void> {
    await request<void>(`/admin/sources/${id}`, { method: 'DELETE' });
  },

  async syncSources(sourceId?: number): Promise<SyncSummary> {
    const endpoint = sourceId ? `/admin/sources/${sourceId}/sync` : '/admin/sources/sync';
    const res = await request<Record<string, unknown>>(endpoint, {
      method: 'POST',
    });
    const sourcesList = Array.isArray(res.sources)
      ? (res.sources as OpportunitySource[])
      : res.data && typeof res.data === 'object'
        ? [res.data as OpportunitySource]
        : [];
    const errors = Array.isArray(res.errors) ? (res.errors as Array<{ source_id?: number; error?: string }>) : [];

    return {
      message: typeof res.message === 'string' ? res.message : undefined,
      synced_sources: Number(res.synced_sources ?? (sourcesList.length || 1)),
      total_imported: Number(res.total_imported ?? res.imported ?? 0),
      results: Array.isArray(res.results)
        ? (res.results as SyncSummary['results'])
        : sourcesList.map((src) => ({
            source_id: src.id,
            name: src.name,
            status: src.last_status ?? 'ok',
            imported_count: Number(src.last_imported_count ?? 0),
            error:
              src.last_error ??
              errors.find((e) => e.source_id === src.id)?.error ??
              null,
          })),
    };
  },

  async listUsers(params?: { q?: string; page?: number; per_page?: number }): Promise<PaginatedResponse<User>> {
    const res = await request<unknown>('/admin/users', { params });
    return normalizePaginated<User>(res);
  },

  async updateUserRole(userId: number, role: RoleName): Promise<User> {
    const res = await request<User | { data: User }>(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: { role },
    });
    return unwrapData(res);
  },
};
