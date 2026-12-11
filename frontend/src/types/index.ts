export type RoleName = 'Admin' | 'User';

export interface Role {
  id: number;
  name: RoleName | string;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface NotificationPreference {
  id?: number;
  user_id?: number;
  email_enabled: boolean;
  system_enabled: boolean;
  telegram_enabled: boolean;
  telegram_chat_id: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface UserStats {
  bookmarks_count: number;
  applications_count: number;
  unread_notifications_count: number;
  accepted_applications_count?: number;
}

export interface User {
  id: number;
  role_id: number;
  full_name: string;
  email: string;
  phone: string;
  profile_photo: string | null;
  profile_photo_url?: string | null;
  resume: string;
  resume_url?: string | null;
  bio: string | null;
  interests: string[];
  email_verified_at?: string | null;
  role?: Role;
  notification_preference?: NotificationPreference;
  created_at?: string;
  updated_at?: string;
}

export interface AuthResponse {
  token: string;
  token_type?: string;
  user: User;
  stats?: UserStats;
}

export interface MeResponse {
  user: User;
  stats: UserStats;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  description: string | null;
  opportunities_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Organization {
  id: number;
  name: string;
  logo: string | null;
  logo_url?: string | null;
  website: string | null;
  description: string | null;
  location: string | null;
  opportunities_count?: number;
  created_at?: string;
  updated_at?: string;
}

export type OpportunityStatus = 'Draft' | 'Published' | 'Archived';

export interface Opportunity {
  id: number;
  category_id: number;
  organization_id: number;
  created_by: number;
  title: string;
  slug: string;
  description: string | null;
  requirements: string | null;
  benefits: string | null;
  location: string | null;
  deadline: string | null;
  source_url: string | null;
  published_at: string | null;
  status: OpportunityStatus;
  is_featured: boolean;
  is_bookmarked?: boolean;
  user_application?: Application | null;
  applications_count?: number;
  bookmarks_count?: number;
  category?: Category;
  organization?: Organization;
  creator?: Pick<User, 'id' | 'full_name' | 'email'>;
  created_at?: string;
  updated_at?: string;
}

export interface Bookmark {
  id: number;
  user_id: number;
  opportunity_id: number;
  created_at: string;
  opportunity?: Opportunity;
}

export interface SavedSearchFilters {
  q?: string;
  category?: string;
  category_id?: number | string;
  organization_id?: number | string;
  location?: string;
  deadline_window?: '' | 'open' | '7' | '14' | '30';
  deadline_within?: number | string;
  open_only?: boolean;
  featured?: boolean;
  is_featured?: boolean;
  sort?: 'latest' | 'deadline' | 'popular';
}

export interface SavedSearch {
  id: number;
  user_id: number;
  name: string;
  filters: SavedSearchFilters;
  notifications_enabled: boolean;
  last_notified_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export type ApplicationStatus =
  | 'Pending'
  | 'Reviewed'
  | 'Accepted'
  | 'Rejected'
  | 'Withdrawn';

export interface Application {
  id: number;
  user_id: number;
  opportunity_id: number;
  status: ApplicationStatus;
  notes: string | null;
  applied_at: string;
  updated_at: string | null;
  opportunity?: Opportunity;
}

export type NotificationType = 'opportunity' | 'deadline' | 'application' | 'saved_search' | 'system';

export interface Notification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: NotificationType;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

export type SourceType = 'json' | 'rss' | 'atom' | 'html';

export interface OpportunitySource {
  id: number;
  name: string;
  url: string;
  source_type: SourceType | string;
  default_category_id: number | null;
  default_organization_id: number | null;
  is_active: boolean;
  last_synced_at: string | null;
  last_status: string | null;
  last_imported_count: number;
  last_error: string | null;
  default_category?: Category | null;
  default_organization?: Organization | null;
  created_at?: string;
  updated_at?: string;
}

export interface SyncSourceResult {
  source_id: number;
  name: string;
  status: string;
  imported_count: number;
  skipped_count?: number;
  error?: string | null;
}

export interface SyncSummary {
  message?: string;
  synced_sources: number;
  total_imported: number;
  results?: SyncSourceResult[];
}

export interface PlatformStats {
  total_opportunities: number;
  active_opportunities?: number;
  total_organizations: number;
  total_categories: number;
  total_users?: number;
  total_applications?: number;
}

export interface CategoryDistributionItem {
  id?: number;
  name: string;
  slug?: string;
  count: number;
}

export interface StatusCountItem<T extends string = string> {
  status: T;
  count: number;
}

export interface TopOrganizationItem {
  id: number;
  name: string;
  location?: string | null;
  opportunities_count: number;
  applications_count?: number;
}

export interface RecentActivityItem {
  id: string | number;
  type: string;
  title: string;
  description?: string;
  actor?: string;
  timestamp: string;
}

export interface AdminAnalytics {
  kpis: {
    total_opportunities: number;
    active_opportunities: number;
    total_users: number;
    total_applications: number;
    total_organizations?: number;
    total_bookmarks?: number;
  };
  category_distribution: CategoryDistributionItem[];
  application_funnel: StatusCountItem<ApplicationStatus>[];
  opportunity_status_breakdown: StatusCountItem<OpportunityStatus>[];
  top_organizations: TopOrganizationItem[];
  upcoming_deadlines: Opportunity[];
  recent_activity: RecentActivityItem[];
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface OpportunityQueryParams {
  q?: string;
  category?: string;
  category_id?: number | string;
  organization_id?: number | string;
  location?: string;
  deadline_window?: '' | 'open' | '7' | '14' | '30';
  sort?: 'latest' | 'deadline' | 'popular';
  featured?: boolean;
  status?: OpportunityStatus | '';
  page?: number;
  per_page?: number;
}
