export interface CreateSessionProps {
    userId: string;
    /** Client address at sign-in, for the session monitor. */
    ip?: string;
    userAgent?: string;
    /** App that created the session through its backend (/app/sign-up). */
    via?: string;
}
