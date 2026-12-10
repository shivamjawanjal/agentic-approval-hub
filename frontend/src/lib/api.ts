import type {
  AuditEntry,
  ChainStatus,
  Delivery,
  Health,
  Metrics,
  Pagination,
  Task,
} from "./types";

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const KEY_STORAGE = "approval-hub.api-key";

export const getStoredKey = (): string => {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
};

export const setStoredKey = (value: string) => {
  try {
    if (value) localStorage.setItem(KEY_STORAGE, value);
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    /* storage unavailable */
  }
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = getStoredKey();
  const headers = new Headers(init.headers);
  if (init.body) headers.set("content-type", "application/json");
  if (key) headers.set("x-web-key", key);

  const response = await fetch(`${BASE}${path}`, { ...init, headers });
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const error = payload?.error ?? {};
    throw new ApiError(
      response.status,
      error.code ?? "HTTP_ERROR",
      error.message ?? `Request failed with ${response.status}`,
      error.details,
    );
  }

  return payload as T;
}

export interface TaskListFilters {
  status?: string;
  risk?: string;
  page?: number;
  limit?: number;
  search?: string;
}

export async function fetchTasks(filters: TaskListFilters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.risk) params.set("risk", filters.risk);
  if (filters.search) params.set("search", filters.search);
  params.set("page", String(filters.page ?? 1));
  params.set("limit", String(filters.limit ?? 20));

  return request<{ data: Task[]; pagination: Pagination }>(`/api/tasks?${params.toString()}`);
}

export async function fetchTask(id: string) {
  return request<{ data: Task; deliveries: Delivery[] }>(`/api/tasks/${encodeURIComponent(id)}`);
}

export async function decideTask(id: string, decision: "approved" | "rejected", note?: string) {
  return request<{ data: Task }>(`/api/tasks/${encodeURIComponent(id)}/decision`, {
    method: "POST",
    body: JSON.stringify({ decision, note: note?.trim() || undefined, channel: "web", actor: "web-console" }),
  });
}

export async function regenerateSummary(id: string) {
  return request<{ data: Task; engine: string }>(`/api/tasks/${encodeURIComponent(id)}/summarize`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function fetchAuditLogs(
  params: { page?: number; limit?: number; eventType?: string; taskId?: string } = {},
) {
  const search = new URLSearchParams();
  search.set("page", String(params.page ?? 1));
  search.set("limit", String(params.limit ?? 25));
  if (params.eventType) search.set("event_type", params.eventType);
  if (params.taskId) search.set("task_id", params.taskId);

  return request<{ data: AuditEntry[]; pagination: Pagination; chain: ChainStatus }>(
    `/api/audit-logs?${search.toString()}`,
  );
}

export async function fetchMetrics() {
  return request<{ data: Metrics }>("/api/metrics");
}

export async function fetchHealth() {
  return request<{ data: Health }>("/api/health");
}
