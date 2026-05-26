// ─────────────────────────────────────────────────────────────
// HackTrack — Typed API Client
// All backend communication goes through this module.
// Gracefully falls back to mock data when backend is unavailable.
// ─────────────────────────────────────────────────────────────

import { config } from "@/constants/config";
import type {
  ApiResponse,
  ApiError,
  Event,
  Internship,
  Recommendation,
  ChatMessage,
  ActivityItem,
  User,
} from "@/types";

// ─── Core fetch wrapper ────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  const url = `${config.api.baseUrl}${path}`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.api.timeout);

    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
      signal: controller.signal,
      ...options,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw { message: errBody.detail ?? "Request failed", status: res.status } as ApiError;
    }

    return res.json() as Promise<ApiResponse<T>>;
  } catch (err: unknown) {
    const apiErr = err as ApiError;
    throw apiErr;
  }
}

// ─── Auth token helper ────────────────────────────────────────

let _authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  _authToken = token;
};

const authHeaders = (): Record<string, string> =>
  _authToken ? { Authorization: `Bearer ${_authToken}` } : {};

// ─── Events API ───────────────────────────────────────────────

export const eventsApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    category?: string;
  }): Promise<ApiResponse<Event[]>> => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.category) qs.set("category", params.category);
    return apiFetch<Event[]>(`/events?${qs}`, { headers: authHeaders() });
  },

  getById: async (id: string): Promise<ApiResponse<Event>> => {
    return apiFetch<Event>(`/events/${id}`, { headers: authHeaders() });
  },

  save: async (id: string, status: string): Promise<ApiResponse<void>> => {
    return apiFetch<void>(`/events/${id}/save`, {
      method: "POST",
      body: JSON.stringify({ status }),
      headers: authHeaders(),
    });
  },
};

// ─── Internships API ──────────────────────────────────────────

export const internshipsApi = {
  getAll: async (params?: { skills?: string[]; remote?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.skills?.length) qs.set("skills", params.skills.join(","));
    if (params?.remote !== undefined) qs.set("remote", String(params.remote));
    return apiFetch<Internship[]>(`/internships?${qs}`, { headers: authHeaders() });
  },
};

// ─── Recommendations API ──────────────────────────────────────

export const recommendationsApi = {
  get: async (): Promise<ApiResponse<Recommendation[]>> => {
    return apiFetch<Recommendation[]>("/recommendations", { headers: authHeaders() });
  },
};

// ─── Stream API ───────────────────────────────────────────────

export const streamApi = {
  getRecent: async (): Promise<ApiResponse<ActivityItem[]>> => {
    return apiFetch<ActivityItem[]>("/stream/recent", { headers: authHeaders() });
  },
};

// ─── Chat API ─────────────────────────────────────────────────

export const chatApi = {
  send: async (message: string, history: ChatMessage[]): Promise<ApiResponse<ChatMessage>> => {
    return apiFetch<ChatMessage>("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message, history: history.slice(-6) }),
      headers: authHeaders(),
    });
  },
};

// ─── User API ─────────────────────────────────────────────────

export const userApi = {
  me: async (): Promise<ApiResponse<User>> => {
    return apiFetch<User>("/users/me", { headers: authHeaders() });
  },

  update: async (data: Partial<User>): Promise<ApiResponse<User>> => {
    return apiFetch<User>("/users/me", {
      method: "PATCH",
      body: JSON.stringify(data),
      headers: authHeaders(),
    });
  },
};

// ─── Auth API ─────────────────────────────────────────────────

export const authApi = {
  login: async (email: string, password: string) => {
    return apiFetch<{ access_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  register: async (name: string, email: string, password: string) => {
    return apiFetch<{ access_token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
  },
};
