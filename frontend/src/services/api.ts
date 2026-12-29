// ─────────────────────────────────────────────────────────────
// HackTrack — Typed API Client
// All backend communication goes through this module.
// ─────────────────────────────────────────────────────────────

import { config } from "@/constants/config";
import type {
  ApiResponse,
  ApiError,
  EventApiRecord,
  EventListApiResponse,
  MapResponse,
  SavedEventApiRecord,
  SavedEventListApiResponse,
  ParticipationStatus,
  RecommendationListApiResponse,
  SearchApiResponse,
  NotificationApiRecord,
  NotificationListApiResponse,
  NotificationPriority,
  NotificationUnreadCountResponse,
  NotificationPreferences,
  AnalyticsOverviewResponse,
  AnalyticsOpsResponse,
  AdminJobRunResult,
  AdminUserListResponse,
  AdminAuditLogListResponse,
  SourceCatalogItem,
  EventSubmissionRecord,
  EventSubmissionListResponse,
  EventSubmissionCreatePayload,
  SubmissionStatus,
  ReviewAction,
  Internship,
  ChatMessage,
  ActivityItem,
  User,
} from "@/types";
import { useAppStore } from "@/store/useAppStore";

// ─── Base URLs ────────────────────────────────────────────────────
// Data API calls go through the same-origin BFF: /api/backend/[...path].
// Auth endpoints call the backend directly so HttpOnly session cookies
// are set by FastAPI on the backend domain.
const BFF_BASE_URL = "/api/backend";
const BACKEND_BASE_URL = config.api.baseUrl; // e.g. http://localhost:8000

// ─── Core fetch wrapper ────────────────────────────────────────

let csrfToken: string | null = null;
let csrfRequest: Promise<string> | null = null;

interface ErrorBody {
  detail?: unknown;
  errors?: Array<{ field?: string; message?: string }>;
}

function messageForError(status: number, body: ErrorBody): string {
  const detail = typeof body.detail === "string" ? body.detail : null;
  if (status === 401) return detail ?? "Authentication required.";
  if (status === 403) return detail ?? "You do not have access to this resource.";
  if (status === 409) return detail ?? "That change conflicts with existing data.";
  if (status === 422) {
    const first = body.errors?.[0]?.message;
    return first ? `Invalid input: ${first}` : "Check your input and try again.";
  }
  if (status === 429) return detail ?? "Too many attempts. Try again later.";
  if (status === 503) return detail ?? "The service is temporarily unavailable. Try again shortly.";
  return detail ?? "Request failed.";
}

async function ensureCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  if (!csrfRequest) {
    csrfRequest = (async () => {
      const response = await fetch(`${BACKEND_BASE_URL}/auth/csrf`, { credentials: "include", cache: "no-store" });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ErrorBody;
        throw { message: messageForError(response.status, body), status: response.status } as ApiError;
      }
      csrfToken = ((await response.json()) as { csrf_token: string }).csrf_token;
      return csrfToken;
    })().finally(() => { csrfRequest = null; });
  }
  return csrfRequest;
}

async function timedFetch(url: string, requestOptions: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.api.timeout);
  try {
    return await fetch(url, { ...requestOptions, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function apiRequest<T>(
  path: string,
  options?: RequestInit,
  useBff: boolean = true
): Promise<T> {
  const url = `${useBff ? BFF_BASE_URL : BACKEND_BASE_URL}${path}`;

  try {
    const method = (options?.method ?? "GET").toUpperCase();
    const headers = new Headers(options?.headers);
    if (!headers.has("Content-Type") && options?.body) headers.set("Content-Type", "application/json");
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) headers.set("X-CSRF-Token", await ensureCsrfToken());
    const requestOptions: RequestInit = { ...options, headers, credentials: "include" };
    let res = await timedFetch(url, requestOptions);

    let errBody: ErrorBody = {};
    if (!res.ok) errBody = await res.json().catch(() => ({}));
    if (res.status === 403 && errBody.detail === "CSRF validation failed") {
      // A sibling tab may have rotated the shared CSRF cookie. Refresh the
      // nonce and retry once with a fresh timeout.
      csrfToken = null;
      headers.set("X-CSRF-Token", await ensureCsrfToken());
      res = await timedFetch(url, requestOptions);
      errBody = res.ok ? {} : await res.json().catch(() => ({}));
    }

    if (!res.ok) {
      if (res.status === 401) {
        csrfToken = null;
        csrfRequest = null;
        useAppStore.getState().logout();
      }
      throw { message: messageForError(res.status, errBody), status: res.status } as ApiError;
    }

    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  } catch (err: unknown) {
    if (err && typeof err === "object" && "status" in err) throw err;
    throw {
      message: err instanceof Error && err.name === "AbortError"
        ? "The request timed out. Try again."
        : "The service could not be reached. Check your connection and try again.",
      status: 0,
    } satisfies ApiError;
  }
}

async function apiFetch<T>(path: string, options?: RequestInit, useBff: boolean = true): Promise<ApiResponse<T>> {
  return apiRequest<ApiResponse<T>>(path, options, useBff);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireEventId(id: string): string {
  if (!UUID_PATTERN.test(id)) {
    throw { message: "Invalid event identifier.", status: 0, code: "INVALID_EVENT_ID" } satisfies ApiError;
  }
  return encodeURIComponent(id);
}

// Session credentials are HttpOnly cookies; client code never reads or stores them.

// ─── Events API ───────────────────────────────────────────────

export const eventsApi = {
  list: async (params: {
    page?: number;
    page_size?: number;
    search?: string;
    category?: string;
    event_type?: string;
    start_from?: string;
    start_to?: string;
    city?: string;
    difficulty?: "beginner" | "intermediate" | "advanced" | "all_levels";
    sort_by?: "start_date" | "created_at" | "published_at" | "registration_deadline" | "title";
    sort_order?: "asc" | "desc";
  }): Promise<EventListApiResponse> => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") qs.set(key, String(value));
    }
    return apiRequest<EventListApiResponse>(`/events?${qs}`);
  },

  getById: async (id: string): Promise<EventApiRecord> => {
    return apiRequest<EventApiRecord>(`/events/${requireEventId(id)}`);
  },

  map: async (params: {
    west?: number;
    south?: number;
    east?: number;
    north?: number;
    search?: string;
    category?: string;
    event_type?: string;
    start_from?: string;
    start_to?: string;
    city?: string;
    difficulty?: "beginner" | "intermediate" | "advanced" | "all_levels";
    limit?: number;
  }): Promise<MapResponse> => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "" && value !== null) {
        qs.set(key, String(value));
      }
    }
    return apiRequest<MapResponse>(`/events/map${qs.toString() ? `?${qs.toString()}` : ""}`);
  },
};

// ─── Saved Events API ─────────────────────────────────────────

export interface SavedEventListParams {
  page?: number;
  page_size?: number;
  search?: string;
  category?: string;
  event_type?: string;
  start_from?: string;
  start_to?: string;
  city?: string;
  difficulty?: "beginner" | "intermediate" | "advanced" | "all_levels";
}

export const savedEventsApi = {
  list: async (params: SavedEventListParams = {}): Promise<SavedEventListApiResponse> => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") qs.set(key, String(value));
    }
    const query = qs.toString();
    return apiRequest<SavedEventListApiResponse>(
      `/users/me/saved-events${query ? `?${query}` : ""}`,
    );
  },

  save: async (id: string): Promise<SavedEventApiRecord> => {
    return apiRequest<SavedEventApiRecord>(`/users/me/saved-events/${requireEventId(id)}`, {
      method: "POST",
    });
  },

  updateStatus: async (id: string, saved_status: ParticipationStatus): Promise<SavedEventApiRecord> => {
    return apiRequest<SavedEventApiRecord>(`/users/me/saved-events/${requireEventId(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ saved_status }),
    });
  },

  remove: async (id: string): Promise<void> => {
    return apiRequest<void>(`/users/me/saved-events/${requireEventId(id)}`, {
      method: "DELETE",
    });
  },
};

// ─── Internships API (Deferred — backend route not implemented) ───
// Kept as an explicit typed stub with zero active callers.

export const internshipsApi = {
  getAll: async (params?: { skills?: string[]; remote?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.skills?.length) qs.set("skills", params.skills.join(","));
    if (params?.remote !== undefined) qs.set("remote", String(params.remote));
    return apiFetch<Internship[]>(`/internships?${qs}`);
  },
};

// ─── Recommendations API ──────────────────────────────────────

export interface RecommendationListParams {
  page?: number;
  page_size?: number;
  category?: string;
  event_type?: string;
  city?: string;
  difficulty?: "beginner" | "intermediate" | "advanced" | "all_levels";
}

export const recommendationsApi = {
  list: async (params: RecommendationListParams = {}): Promise<RecommendationListApiResponse> => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") qs.set(key, String(value));
    }
    const query = qs.toString();
    return apiRequest<RecommendationListApiResponse>(
      `/recommendations${query ? `?${query}` : ""}`,
    );
  },
};

// ─── Stream API (Deferred — backend REST route not implemented) ───
// Real-time stream is served via WebSocket `/ws/stream`. Kept with zero active callers.

export const streamApi = {
  getRecent: async (): Promise<ApiResponse<ActivityItem[]>> => {
    return apiFetch<ActivityItem[]>("/stream/recent");
  },
};

// ─── Search API ───────────────────────────────────────────────

export interface SearchParams {
  q?: string;
  category?: string;
  event_type?: string;
  tag?: string;
  city?: string;
  organizer?: string;
  format?: "online" | "offline" | "hybrid";
  difficulty?: "beginner" | "intermediate" | "advanced" | "all_levels";
  start_from?: string;
  start_to?: string;
  deadline_before?: string;
  has_prize?: boolean;
  sort_by?: "relevance" | "start_date" | "created_at" | "published_at" | "registration_deadline" | "title";
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}

export const searchApi = {
  events: async (params: SearchParams = {}): Promise<SearchApiResponse> => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "" && value !== null) {
        qs.set(key, String(value));
      }
    }
    const query = qs.toString();
    return apiRequest<SearchApiResponse>(`/search${query ? `?${query}` : ""}`);
  },
};

// ─── Notifications API ────────────────────────────────────────

export interface NotificationListParams {
  page?: number;
  page_size?: number;
  is_read?: boolean;
  type?: string;
  priority?: NotificationPriority;
}

export const notificationsApi = {
  list: async (params: NotificationListParams = {}): Promise<NotificationListApiResponse> => {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "" && value !== null) {
        qs.set(key, String(value));
      }
    }
    const query = qs.toString();
    return apiRequest<NotificationListApiResponse>(`/notifications${query ? `?${query}` : ""}`);
  },

  unreadCount: async (): Promise<NotificationUnreadCountResponse> => {
    return apiRequest<NotificationUnreadCountResponse>("/notifications/unread-count");
  },

  markRead: async (id: string): Promise<NotificationApiRecord> => {
    return apiRequest<NotificationApiRecord>(`/notifications/${requireEventId(id)}/read`, {
      method: "POST",
    });
  },

  markAllRead: async (): Promise<NotificationUnreadCountResponse> => {
    return apiRequest<NotificationUnreadCountResponse>("/notifications/read-all", {
      method: "POST",
    });
  },

  remove: async (id: string): Promise<void> => {
    return apiRequest<void>(`/notifications/${requireEventId(id)}`, {
      method: "DELETE",
    });
  },

  getPreferences: async (): Promise<NotificationPreferences> => {
    return apiRequest<NotificationPreferences>("/notifications/preferences");
  },

  updatePreferences: async (
    prefs: Partial<NotificationPreferences>,
  ): Promise<NotificationPreferences> => {
    return apiRequest<NotificationPreferences>("/notifications/preferences", {
      method: "PATCH",
      body: JSON.stringify(prefs),
    });
  },
};

// ─── Analytics API ────────────────────────────────────────────

export type AnalyticsEventType =
  | "event_view"
  | "search"
  | "bookmark_add"
  | "bookmark_remove"
  | "recommendation_click"
  | "notification_read"
  | "ai_chat";

export async function getSourceCatalog(): Promise<SourceCatalogItem[]> {
  return apiRequest<SourceCatalogItem[]>("/analytics/sources");
}

export const adminApi = {
  users: async (page = 1, limit = 20): Promise<AdminUserListResponse> => {
    return apiRequest<AdminUserListResponse>(
      `/admin/users?page=${encodeURIComponent(String(page))}&limit=${encodeURIComponent(String(limit))}`,
    );
  },
  auditLogs: async (limit = 25): Promise<AdminAuditLogListResponse> => {
    return apiRequest<AdminAuditLogListResponse>(`/admin/audit-logs?limit=${encodeURIComponent(String(limit))}`);
  },
  sources: async (): Promise<SourceCatalogItem[]> => {
    return apiRequest<SourceCatalogItem[]>("/admin/sources");
  },
  jobs: async (): Promise<string[]> => {
    return apiRequest<string[]>("/admin/jobs");
  },
  runJob: async (jobName: string): Promise<AdminJobRunResult> => {
    return apiRequest<AdminJobRunResult>(`/admin/jobs/${encodeURIComponent(jobName)}/run`, {
      method: "POST",
    });
  },
};

export const analyticsApi = {
  overview: async (): Promise<AnalyticsOverviewResponse> => {
    return apiRequest<AnalyticsOverviewResponse>("/analytics/overview");
  },

  ops: async (): Promise<AnalyticsOpsResponse> => {
    return apiRequest<AnalyticsOpsResponse>("/analytics/ops");
  },

  track: async (
    event_type: AnalyticsEventType,
    related_event_id?: string | null,
    meta?: Record<string, string | number | boolean | null>,
  ): Promise<void> => {
    await apiRequest<{ status: string }>("/analytics/events", {
      method: "POST",
      body: JSON.stringify({ event_type, related_event_id: related_event_id ?? null, meta: meta ?? {} }),
    });
  },
};

// ─── Event Submissions API ────────────────────────────────────

export const submissionsApi = {
  create: async (payload: EventSubmissionCreatePayload): Promise<EventSubmissionRecord> => {
    return apiRequest<EventSubmissionRecord>("/submissions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  mine: async (): Promise<EventSubmissionListResponse> => {
    return apiRequest<EventSubmissionListResponse>("/submissions/mine");
  },

  listAdmin: async (status?: SubmissionStatus): Promise<EventSubmissionListResponse> => {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    return apiRequest<EventSubmissionListResponse>(`/submissions${query}`);
  },

  review: async (
    id: string,
    action: ReviewAction,
    moderation_note?: string,
  ): Promise<EventSubmissionRecord> => {
    return apiRequest<EventSubmissionRecord>(`/submissions/${requireEventId(id)}/review`, {
      method: "POST",
      body: JSON.stringify({ action, moderation_note: moderation_note || null }),
    });
  },
};

// ─── Chat API ─────────────────────────────────────────────────

export interface ChatApiMessage extends ChatMessage {
  mode?: "api" | "demo" | "unavailable";
  provider?: "openai" | "gemini" | "demo" | null;
}

export const chatApi = {
  send: async (message: string, history: ChatMessage[]): Promise<ChatApiMessage> => {
    return apiRequest<ChatApiMessage>("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message, history: history.slice(-6) }),
    });
  },
};

// ─── User API ─────────────────────────────────────────────────

/** Backend self-service profile fields. PATCH accepts only these keys. */
export interface ProfileUpdatePayload {
  name?: string;
  college?: string | null;
  bio?: string | null;
  skills?: string[];
  avatar_url?: string | null;
  city?: string | null;
  github_url?: string | null;
  linkedin_url?: string | null;
}

interface UserApiRecord {
  id: string;
  name: string;
  email: string;
  college?: string | null;
  city?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  github_url?: string | null;
  linkedin_url?: string | null;
  skills: string[];
  talent_percentile?: number | null;
  resume_score?: number | null;
  role: "user" | "admin" | "super_admin";
  created_at: string;
}

function normalizeUserRecord(record: UserApiRecord): User {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    college: record.college ?? undefined,
    city: record.city ?? undefined,
    avatar: record.avatar_url ?? undefined,
    bio: record.bio ?? undefined,
    githubUrl: record.github_url ?? undefined,
    linkedinUrl: record.linkedin_url ?? undefined,
    skills: Array.isArray(record.skills) ? record.skills : [],
    talentPercentile: record.talent_percentile ?? undefined,
    resumeScore: record.resume_score ?? undefined,
    role: record.role,
    createdAt: record.created_at,
  };
}

export const userApi = {
  me: async (): Promise<User> => {
    return normalizeUserRecord(await apiRequest<UserApiRecord>("/users/me"));
  },

  update: async (data: ProfileUpdatePayload): Promise<User> => {
    return normalizeUserRecord(await apiRequest<UserApiRecord>("/users/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    }));
  },
};

// ─── Auth API ─────────────────────────────────────────────────

interface AuthPayload {
  user: UserApiRecord;
  csrf_token: string;
}

function normalizeAuthPayload(payload: AuthPayload): User {
  csrfToken = payload.csrf_token;
  return normalizeUserRecord(payload.user);
}

async function authRequest(path: string, options?: RequestInit, useBff: boolean = false): Promise<AuthPayload> {
  const response = await apiFetch<AuthPayload>(path, options, useBff);
  return response as unknown as AuthPayload;
}

let sessionRequest: Promise<User> | null = null;

export const authApi = {
  login: async (email: string, password: string) => normalizeAuthPayload(await authRequest("/auth/login", {
    method: "POST", body: JSON.stringify({ email, password }),
  })),
  register: async (name: string, email: string, password: string) => normalizeAuthPayload(await authRequest("/auth/register", {
    method: "POST", body: JSON.stringify({ name, email, password }),
  })),
  session: async () => {
    if (!sessionRequest) {
      sessionRequest = (async () => {
        // Use the same-origin BFF so WorkOS sessions are forwarded server-side
        // and legacy cookies continue through the same origin path.
        return normalizeAuthPayload(await authRequest("/auth/session", undefined, true));
      })().finally(() => { sessionRequest = null; });
    }
    return sessionRequest;
  },
  logout: async () => {
    try {
      await apiFetch<void>("/auth/logout", { method: "POST" }, false);
    } finally {
      csrfToken = null;
    }
  },
};
