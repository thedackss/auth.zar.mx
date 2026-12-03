export interface SessionData {
    userId: string;
    createdAt: number;
    lastSeenAt: number;
    ip?: string;
    userAgent?: string;
    via?: string;
}

/** What admins (and the user) see about a session: never the id itself. */
export interface SessionSummary {
    /** Stable fingerprint of the session id, used to revoke it. */
    ref: string;
    createdAt: number;
    lastSeenAt: number;
    expiresAt: number;
    ip?: string;
    userAgent?: string;
    via?: string;
}
