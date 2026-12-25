// Browser client for the Worker's /api/admin routes. Every call carries the sign-in token as a Bearer header.
import { clearToken, getToken, saveToken } from "./admin-session";

const BASE = (process.env.NEXT_PUBLIC_API_URL ?? (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8787" : "")).replace(/\/$/, "");

export type FieldError = { path: string; message: string };
export type JsonSchema = {
  type?: "string" | "number" | "integer" | "boolean" | "object" | "array";
  enum?: string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  format?: string;
};
export type ContentList = { name: string; source: "database" | "seed"; updatedAt: string | null; updatedBy: string | null }[];
export type ContentDoc = { name: string; source: "database" | "seed"; data: unknown; schema: JsonSchema; updatedAt: string | null; updatedBy: string | null };
export type Revision = { updatedAt: string; updatedBy: string };
export type Lead = { id: string; name: string; phone: string; service: string; interest: string; source: string; channel?: string; campaign?: string; status: "new" | "contacted" | "closed"; note?: string; createdAt: string };
export type ChannelCount = { channel: string; count: number };

/** A server-side page: `total` counts every match, not just this page. */
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
export type LeadCounts = { all: number; new: number; contacted: number; closed: number };

export type MediaItem = { name: string; size: number; url: string };
export type Uploaded = { url: string; name: string; size: number; existed: boolean };

export type BackupStatus = { at: string; result: "ok" | "failed" | "not_configured"; detail: string; by: string };

export class ApiError extends Error {
  constructor(public status: number, public code: string, public errors: FieldError[] = [], message?: string, public retryAfterSeconds?: number) {
    super(message ?? code);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    const token = getToken();
    response = await fetch(`${BASE}/api/admin${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, "network", [], "Could not reach the server. Check your connection and try again.");
  }
  const body = await response.json().catch(() => ({}));
  // A rejected token (expired, or the editor was removed) sends the editor back to the sign-in screen. The login call itself is exempt.
  if (response.status === 401 && path !== "/login") clearToken();
  if (!response.ok) throw new ApiError(response.status, body.error ?? "error", body.errors ?? [], body.message, body.retryAfterSeconds);
  return body as T;
}

const send = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

export const api = {
  login: async (email: string, password: string) => {
    const result = await request<{ email: string; token: string; expiresAt: number }>("/login", send("POST", { email, password }));
    saveToken(result.token, result.expiresAt);
    return result.email;
  },
  /** Emails a reset link. Succeeds for unknown addresses too, on purpose. */
  forgotPassword: (email: string) => request<{ ok: true }>("/password/forgot", send("POST", { email })),
  /** Also signs in. `signedIn` is false in the rare case that only the password was changed. */
  resetPassword: async (token: string, password: string) => {
    const result = await request<{ email: string; token: string | null; expiresAt: number | null }>("/password/reset", send("POST", { token, password }));
    if (result.token && result.expiresAt) saveToken(result.token, result.expiresAt);
    return { email: result.email, signedIn: !!result.token };
  },
  /** Every other session ends; this browser keeps working with the new token. */
  changePassword: async (current: string, password: string) => {
    const result = await request<{ token: string; expiresAt: number }>("/password", send("POST", { current, password }));
    saveToken(result.token, result.expiresAt);
  },
  me: () => request<{ email: string }>("/me"),
  listContent: () => request<{ items: ContentList }>("/content").then((r) => r.items),
  getContent: (name: string) => request<ContentDoc>(`/content/${name}`),
  saveContent: (name: string, data: unknown, expectedUpdatedAt: string | null) =>
    request<{ updatedAt: string }>(`/content/${name}`, send("PUT", { data, expectedUpdatedAt })),
  revisions: (name: string, page = 1, pageSize = 10) => request<Page<Revision>>(`/content/${name}/revisions?page=${page}&pageSize=${pageSize}`),
  restore: (name: string, revisionUpdatedAt: string, expectedUpdatedAt: string | null) =>
    request<{ updatedAt: string }>(`/content/${name}/restore`, send("POST", { revisionUpdatedAt, expectedUpdatedAt })),
  leads: (opts: { page?: number; pageSize?: number; status?: Lead["status"] | "all" } = {}) =>
    request<Page<Lead> & { counts: LeadCounts }>(`/leads?page=${opts.page ?? 1}&pageSize=${opts.pageSize ?? 20}&status=${opts.status ?? "all"}`),
  leadSources: (days = 30) => request<{ days: number; items: ChannelCount[] }>(`/leads/sources?days=${days}`),
  setLeadStatus: (id: string, status: Lead["status"]) => request<{ ok: true }>(`/leads/${id}`, send("PATCH", { status })),
  setLeadNote: (id: string, note: string) => request<{ ok: true }>(`/leads/${id}`, send("PATCH", { note })),
  media: (page = 1, pageSize = 24) => request<Page<MediaItem>>(`/media?page=${page}&pageSize=${pageSize}`),
  uploadMedia: (blob: Blob, name: string) => {
    const form = new FormData();
    form.set("file", blob, name);
    return request<Uploaded>("/media", { method: "POST", body: form });
  },
  backupStatus: () => request<{ last: BackupStatus | null }>("/backup").then((r) => r.last),
  runBackup: () => request<{ last: BackupStatus }>("/backup", { method: "POST" }).then((r) => r.last),
  /** Downloads the quote requests as a spreadsheet file. */
  exportLeads: async () => {
    const response = await fetch(`${BASE}/api/admin/export/leads`, { headers: { Authorization: `Bearer ${getToken() ?? ""}` } }).catch(() => null);
    if (!response?.ok) throw new ApiError(response?.status ?? 0, "export_failed", [], "Could not export the requests. Try again.");
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `quote-requests-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  },
};
