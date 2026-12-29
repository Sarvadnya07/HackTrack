// ─────────────────────────────────────────────────────────────
// HackTrack — Shared TypeScript Interfaces
// Single source of truth for all data types across the platform
// ─────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  bio?: string;
  college?: string;
  city?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  skills: string[];
  talentPercentile?: number;
  resumeScore?: number;
  role: "user" | "admin" | "super_admin";
  createdAt: string;
}

export interface Event {
  id: string;
  title: string;
  category: string;
  description: string;
  dates: string;
  startDate: string;
  endDate: string;
  prizePool: string;
  participantsCount: number;
  location?: string;
  isVirtual: boolean;
  registrationUrl?: string;
  sourceUrl?: string;
  status: "upcoming" | "open" | "closed" | "draft";
  timingBadge?: string;
  tags: string[];
  organizer?: string;
  createdAt: string;
}

/** Backend GET /events contract. Dates are YYYY-MM-DD; timestamps are ISO 8601
 * with an explicit UTC offset. Null values are explicit in JSON responses. */
export interface EventApiRecord {
  id: string;
  title: string;
  description: string | null;
  category: string;
  event_type: string | null;
  tags: string[];
  required_skills: string[];
  difficulty: "beginner" | "intermediate" | "advanced" | "all_levels" | null;
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
  timezone: string;
  location: string | null;
  format: "online" | "offline" | "hybrid";
  venue: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  prize_pool: string | null;
  organizer: string | null;
  organizer_url: string | null;
  registration_url: string | null;
  source_url: string | null;
  cover_image_url: string | null;
  status: "draft" | "published" | "cancelled" | "completed";
  published_at: string | null;
  first_seen_at: string;
  last_verified_at: string | null;
  created_at: string;
  updated_at: string;
  // Optional verified coordinates with provenance. Nullable when the event
  // has no verified map location.
  latitude: number | null;
  longitude: number | null;
  location_precision: string | null;
  location_source: string | null;
  location_geocoded_at: string | null;
}

export interface EventListApiResponse {
  data: EventApiRecord[];
  pagination: { page: number; page_size: number; total: number; has_next: boolean };
}

/** Backend GET /events/map item contract. */
export interface MapEventItem {
  event: EventApiRecord;
  latitude: number;
  longitude: number;
  location_precision: string | null;
  location_source: string | null;
}

/** Backend GET /events/map response contract. */
export interface MapResponse {
  data: MapEventItem[];
  meta: {
    total: number;
    unmapped_count: number;
    truncated: boolean;
  };
}

/** Backend GET /users/me/saved-events item contract. */
export type ParticipationStatus =
  | "interested"
  | "saved"
  | "applied"
  | "participating"
  | "completed"
  | "not_pursuing";

export interface SavedEventApiRecord {
  event: EventApiRecord;
  saved_at: string;
  saved_status: string;
}

export interface SavedEventListApiResponse {
  data: SavedEventApiRecord[];
  pagination: { page: number; page_size: number; total: number; has_next: boolean };
}

export interface Internship {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  location: string;
  isRemote: boolean;
  stipend?: string;
  duration: string;
  skills: string[];
  description: string;
  postedDate: string;
  deadline: string;
  applyUrl: string;
  matchScore?: number;
  tags: string[];
}

export type RecommendationMode = "personalized" | "fallback";

export type RecommendationReasonCode =
  | "skill_match"
  | "city_match"
  | "saved_category_match"
  | "saved_type_match";

export interface RecommendationReasonApi {
  code: RecommendationReasonCode;
  label: string;
  matched_values: string[];
}

export interface RecommendationApiRecord {
  event: EventApiRecord;
  relevance_score: number;
  reasons: RecommendationReasonApi[];
}

export interface RecommendationListApiResponse {
  data: RecommendationApiRecord[];
  pagination: { page: number; page_size: number; total: number; has_next: boolean };
  recommendation_mode: RecommendationMode;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  actions?: { label: string; href: string }[];
  roadmapNodes?: string[];
  timestamp: string;
}

export interface ActivityItem {
  id: string;
  user: string;
  avatar?: string;
  action: string;
  target: string;
  time: string;
  category: string;
  participantsCount: number;
  reactions: number;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  link?: string;
  createdAt: string;
}

export interface KanbanCard {
  id: string;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high";
  assignee?: string;
  dueDate?: string;
  tags: string[];
}

export interface KanbanColumn {
  id: string;
  title: string;
  cards: KanbanCard[];
}

export interface Community {
  id: string;
  name: string;
  description: string;
  members: number;
  category: string;
  region: string;
  avatar?: string;
  isJoined: boolean;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    hasNext: boolean;
  };
}

export interface ApiError {
  message: string;
  code?: string;
  status: number;
}

export type LoadingState = "idle" | "loading" | "success" | "error";

export interface ScraperJob {
  id: string;
  source: string;
  status: "active" | "idle" | "failed";
  collected: number;
  latency: number;
  reliability: number;
  lastScraped: string;
}

export interface PendingEvent {
  id: string;
  title: string;
  organizer: string;
  source: string;
  tags: string[];
  qualityScore: number;
  matchScore: number;
  isDuplicate: boolean;
  isSpam: boolean;
  toxicityScore: number;
}

export interface PartnerOrganizer {
  id: string;
  name: string;
}

export interface SystemUser {
  id: string;
  name: string;
}

/** Backend GET /search response contract. */
export interface SearchApiResponse {
  data: EventApiRecord[];
  pagination: { page: number; page_size: number; total: number; has_next: boolean };
  query: string | null;
  engine: string;
}

/** Backend GET /notifications item contract. */
export type NotificationPriority = "high" | "normal" | "low";

export interface NotificationApiRecord {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  related_event_id: string | null;
  priority: NotificationPriority;
  is_read: boolean;
  delivery_metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface NotificationListApiResponse {
  data: NotificationApiRecord[];
  pagination: { page: number; page_size: number; total: number; has_next: boolean };
  unread_count: number;
}

export interface NotificationUnreadCountResponse {
  unread_count: number;
}

/** Backend GET/PATCH /notifications/preferences contract. */
export interface NotificationPreferences {
  deadline_reminders: boolean;
  new_recommendations: boolean;
  saved_event_updates: boolean;
  email_enabled: boolean;
  telegram_enabled: boolean;
}

/** Backend GET /analytics/overview contract. */
export interface AnalyticsCountBucket {
  label: string;
  count: number;
}

export interface AnalyticsOverviewResponse {
  total_events: number;
  published_events: number;
  upcoming_deadlines_7d: number;
  events_by_category: AnalyticsCountBucket[];
  events_by_city: AnalyticsCountBucket[];
  events_by_format: AnalyticsCountBucket[];
  computed_at: string;
}

export interface JobRunSummary {
  id: string;
  job_name: string;
  status: "running" | "succeeded" | "failed" | "timed_out";
  attempts: number;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
  summary: Record<string, unknown> | null;
  error?: string | null;
}

export interface AnalyticsOpsResponse {
  recent_job_runs: JobRunSummary[];
  activity_counts_7d: AnalyticsCountBucket[];
  computed_at: string;
}

/** Backend GET /admin/users response contract. */
export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin" | "super_admin";
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface AdminUserListResponse {
  data: AdminUserRecord[];
  total: number;
  page: number;
  limit: number;
  has_next: boolean;
}

/** Backend POST /admin/jobs/{job_name}/run response contract. */
export interface AdminJobRunResult {
  id: string;
  job_name: string;
  status: "running" | "succeeded" | "failed" | "timed_out";
  attempts: number;
  duration_ms: number | null;
  summary: Record<string, unknown> | null;
  error: string | null;
}

/** Backend GET /admin/audit-logs response contract. */
export interface AdminAuditLogRecord {
  id: string;
  actor_label: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  created_at: string;
}

export interface AdminAuditLogListResponse {
  data: AdminAuditLogRecord[];
  total: number;
}

/** Backend GET /analytics/sources item contract. */
export interface SourceCatalogItem {
  name: string;
  label: string;
  source_type: string;
  policy_status: string;
  enabled_by_default: boolean;
  freshness_sla_hours: number;
  region: string;
  access_notes: string;
}

/** Backend /submissions contracts. */
export type SubmissionStatus = "pending" | "approved" | "rejected" | "changes_requested";
export type ReviewAction = "approve" | "reject" | "request_changes";

export interface EventSubmissionRecord {
  id: string;
  submitted_by: string;
  title: string;
  description: string | null;
  organizer: string | null;
  category: string;
  event_type: string | null;
  format: "online" | "offline" | "hybrid";
  city: string | null;
  venue: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
  registration_url: string | null;
  source_url: string | null;
  prize_pool: string | null;
  eligibility: string | null;
  status: SubmissionStatus;
  moderation_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  published_event_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventSubmissionListResponse {
  data: EventSubmissionRecord[];
  total: number;
}

export interface EventSubmissionCreatePayload {
  title: string;
  description?: string | null;
  organizer?: string | null;
  category: string;
  event_type?: string | null;
  format: "online" | "offline" | "hybrid";
  city?: string | null;
  venue?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  registration_url?: string | null;
  source_url?: string | null;
  prize_pool?: string | null;
  eligibility?: string | null;
}
