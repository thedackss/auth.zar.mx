export interface User {
    id: string;
    email: string;
    role: "USER" | "ADMIN";
    emailVerifiedAt: string | null;
    disabledAt: string | null;
    createdAt: string;
}

export interface AppSettings {
    signupEnabled: boolean;
}

export interface ZarApp {
    id: string;
    name: string;
    url: string | null;
    public: boolean;
    confidential: boolean;
    redirectUris: string[];
    createdAt: string;
    updatedAt: string;
    revokedAt: string | null;
    _count?: { accesses: number };
}

export interface AppAccess {
    id: string;
    appId: string;
    userId: string | null;
    /** Only on legacy grants made before invites created the user up front. */
    email: string | null;
    grantedBy: string | null;
    createdAt: string;
    /** passwordSet false = invited, has not used the set-password link yet. */
    user: { id: string; email: string; passwordSet: boolean } | null;
}

export interface AuthEvent {
    id: string;
    type: string;
    userId: string | null;
    actorId: string | null;
    email: string | null;
    ip: string | null;
    userAgent: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: string;
}

export interface AppSession {
    familyId: string;
    app: { id: string; name: string; url: string | null };
    deviceName: string | null;
    ip: string | null;
    userAgent: string | null;
    createdAt: string;
    lastUsedAt: string | null;
    expiresAt: string;
}

/** A browser session on auth.zar.mx, as the admin session monitor lists it. */
export interface BrowserSession {
    ref: string;
    createdAt: number;
    lastSeenAt: number;
    expiresAt: number;
    ip?: string;
    userAgent?: string;
    via?: string;
    /** True when this is the session of the admin looking at the list. */
    current: boolean;
}

export interface UserSessions {
    sessions: BrowserSession[];
    apps: AppSession[];
}

/** "Firefox / Linux" from a user agent string, or the raw string's head. */
export function describeUserAgent(ua: string | null | undefined): string {
    if (!ua) return "—";
    const browser = /Edg\//.test(ua)
        ? "Edge"
        : /OPR\//.test(ua)
          ? "Opera"
          : /Firefox\//.test(ua)
            ? "Firefox"
            : /Chrome\//.test(ua)
              ? "Chrome"
              : /Safari\//.test(ua)
                ? "Safari"
                : /curl\//.test(ua)
                  ? "curl"
                  : null;
    const os = /Windows/.test(ua)
        ? "Windows"
        : /Android/.test(ua)
          ? "Android"
          : /iPhone|iPad/.test(ua)
            ? "iOS"
            : /Mac OS X/.test(ua)
              ? "macOS"
              : /Linux/.test(ua)
                ? "Linux"
                : null;
    if (!browser && !os) return ua.slice(0, 40);
    return [browser, os].filter(Boolean).join(" / ");
}

export interface OauthClient {
    id: string;
    name: string;
    url: string | null;
    public: boolean;
}

export interface ContactMessage {
    id: string;
    appId: string | null;
    appName: string;
    name: string;
    email: string;
    message: string;
    locale: string;
    ip: string | null;
    userAgent: string | null;
    createdAt: string;
    readAt: string | null;
}

export interface Paginated<T> {
    items: T[];
    meta: { total: number; page: number; limit: number; totalPages: number };
}

export class ApiError extends Error {
    constructor(
        public readonly status: number,
        message: string,
    ) {
        super(message);
    }
}

// The API wraps every response as { data, message }. Cookies ride along
// automatically because panel and API share the origin (via proxy in dev).
// Pass paths without the /api prefix: api("/me").
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`/api${path}`, {
        credentials: "same-origin",
        headers: init?.body ? { "Content-Type": "application/json" } : {},
        ...init,
    });

    const body = await res.json().catch(() => null);

    if (!res.ok) {
        const message = Array.isArray(body?.message)
            ? body.message.join(", ")
            : (body?.message ?? `Request failed (${res.status})`);
        throw new ApiError(res.status, message);
    }

    return body.data as T;
}
