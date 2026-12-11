export type User = { id: string; name: string; email: string };
export type Role = "owner" | "editor" | "viewer";
export type DocSummary = { id: string; title: string; updatedAt: string; owner: User; role: Role };
export type Share = { userId: string; role: "VIEWER" | "EDITOR"; createdAt: string; user: User };
export type Doc = DocSummary & { content: object; shares?: Share[] };

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const session = {
  get token() {
    return localStorage.getItem("token");
  },
  get user(): User | null {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  },
  save(token: string, user: User) {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  },
};

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = session.token;
  const isForm = init.body instanceof FormData; // multipart: the browser sets the boundary header
  const res = await fetch(`/api${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...(init.body !== undefined && !isForm && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: isForm ? (init.body as FormData) : init.body !== undefined ? JSON.stringify(init.body) : undefined,
    keepalive: init.method === "PATCH", // lets a final save finish while navigating away
  });
  // An expired/invalid session (not a failed login, which sends no token) logs out.
  if (res.status === 401 && token) {
    session.clear();
    window.location.assign("/login");
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`);
  return data as T;
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
export function relativeTime(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, secs] of units) if (Math.abs(s) >= secs) return rtf.format(Math.round(s / secs), unit);
  return "just now";
}
