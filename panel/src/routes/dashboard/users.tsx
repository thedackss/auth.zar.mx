import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
    ApiError,
    api,
    describeUserAgent,
    type User,
    type UserSessions,
} from "@/api";
import { useConfirm } from "@/components/dialog/confirm";
import { useAuth } from "@/context/auth";
import { AdminOnly } from "./-admin";
import shared from "./-shared.module.scss";

interface UsersSearch {
    /** User id whose session monitor is open; survives reloads and links. */
    sessions?: string;
}

export const Route = createFileRoute("/dashboard/users")({
    validateSearch: (s: Record<string, unknown>): UsersSearch => ({
        sessions: typeof s.sessions === "string" ? s.sessions : undefined,
    }),
    component: () => (
        <AdminOnly>
            <Users />
        </AdminOnly>
    ),
});

function Users() {
    const { user: me } = useAuth();
    const [users, setUsers] = useState<User[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const { sessions: inspectedId } = Route.useSearch();
    const navigate = Route.useNavigate();
    const inspected = users?.find((u) => u.id === inspectedId) ?? null;
    const setInspected = (u: User | null) =>
        void navigate({
            search: { sessions: u?.id },
            replace: true,
        });
    const { confirm, element: confirmDialog } = useConfirm();

    const load = useCallback(async () => {
        try {
            setUsers(await api<User[]>("/users"));
        } catch (err) {
            setError(
                err instanceof ApiError ? err.message : "Failed to load users",
            );
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function act(id: string, run: () => Promise<unknown>) {
        setBusyId(id);
        setError(null);
        try {
            await run();
            await load();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Action failed");
        } finally {
            setBusyId(null);
        }
    }

    async function toggleDisabled(u: User) {
        if (u.disabledAt) {
            await act(u.id, () =>
                api(`/users/${u.id}/enable`, { method: "POST" }),
            );
            return;
        }

        const ok = await confirm({
            title: `disable ${u.email}?`,
            detail: "They are signed out everywhere and cannot sign in until re-enabled.",
            action: "disable",
            danger: true,
        });
        if (!ok) return;

        await act(u.id, () =>
            api(`/users/${u.id}/disable`, { method: "POST" }),
        );
    }

    async function toggleRole(u: User) {
        const role = u.role === "ADMIN" ? "USER" : "ADMIN";
        const ok = await confirm({
            title: `${role === "ADMIN" ? "promote" : "demote"} ${u.email}?`,
            detail:
                role === "ADMIN"
                    ? "Admins manage users, apps, settings and the audit log on auth.zar.mx."
                    : "They lose access to this panel and its admin API.",
            action: role === "ADMIN" ? "promote" : "demote",
            danger: role === "ADMIN",
        });
        if (!ok) return;

        await act(u.id, () =>
            api(`/users/${u.id}/role`, {
                method: "PATCH",
                body: JSON.stringify({ role }),
            }),
        );
    }

    if (!users) {
        return error ? (
            <p className={shared.error}>{error}</p>
        ) : (
            <p className={shared.muted}>loading...</p>
        );
    }

    return (
        <>
            {error && <p className={shared.error}>{error}</p>}
            {confirmDialog}

            <div className={shared.wrap}>
                <table className={shared.table}>
                    <thead>
                        <tr>
                            <th>email</th>
                            <th>role</th>
                            <th>status</th>
                            <th>created</th>
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        {users.map((u) => {
                            const self = u.id === me?.id;
                            const busy = busyId === u.id;

                            return (
                                <tr key={u.id}>
                                    <td>
                                        {u.email}
                                        {self && (
                                            <span className={shared.muted}>
                                                {" "}
                                                (you)
                                            </span>
                                        )}
                                    </td>
                                    <td>
                                        <span
                                            className={shared.tag}
                                            data-tone={
                                                u.role === "ADMIN"
                                                    ? "accent"
                                                    : undefined
                                            }
                                        >
                                            {u.role.toLowerCase()}
                                        </span>
                                    </td>
                                    <td>
                                        {u.disabledAt ? (
                                            <span
                                                className={shared.tag}
                                                data-tone="danger"
                                            >
                                                disabled
                                            </span>
                                        ) : u.emailVerifiedAt ? (
                                            <span className={shared.tag}>
                                                verified
                                            </span>
                                        ) : (
                                            <span className={shared.tag}>
                                                unverified
                                            </span>
                                        )}
                                    </td>
                                    <td>
                                        {new Date(
                                            u.createdAt,
                                        ).toLocaleDateString()}
                                    </td>
                                    <td>
                                        <div className={shared.actions}>
                                            <button
                                                type="button"
                                                className={shared.action}
                                                data-active={
                                                    inspected?.id === u.id
                                                        ? ""
                                                        : undefined
                                                }
                                                onClick={() =>
                                                    setInspected(
                                                        inspected?.id === u.id
                                                            ? null
                                                            : u,
                                                    )
                                                }
                                            >
                                                {inspected?.id === u.id
                                                    ? "close"
                                                    : "sessions"}
                                            </button>
                                            <button
                                                type="button"
                                                className={shared.action}
                                                disabled={self || busy}
                                                onClick={() => toggleRole(u)}
                                            >
                                                {u.role === "ADMIN"
                                                    ? "demote"
                                                    : "promote"}
                                            </button>
                                            <button
                                                type="button"
                                                className={shared.action}
                                                disabled={self || busy}
                                                data-tone={
                                                    u.disabledAt
                                                        ? undefined
                                                        : "danger"
                                                }
                                                onClick={() =>
                                                    toggleDisabled(u)
                                                }
                                            >
                                                {u.disabledAt
                                                    ? "enable"
                                                    : "disable"}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {inspected && <SessionMonitor user={inspected} />}
        </>
    );
}

/**
 * Admin session monitor: a user's live browser sessions (auth.zar.mx) and
 * app sign-ins (PKCE refresh-token families), each revocable on its own.
 */
function SessionMonitor({ user }: { user: User }) {
    const [data, setData] = useState<UserSessions | null>(null);
    const [error, setError] = useState<string | null>(null);
    const { confirm, element: confirmDialog } = useConfirm();

    const load = useCallback(async () => {
        try {
            setData(await api<UserSessions>(`/users/${user.id}/sessions`));
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Failed to load sessions",
            );
        }
    }, [user.id]);

    useEffect(() => {
        setData(null);
        setError(null);
        void load();
    }, [load]);

    async function revoke(path: string, title: string, detail: string) {
        const ok = await confirm({
            title,
            detail,
            action: "revoke",
            danger: true,
        });
        if (!ok) return;
        setError(null);
        try {
            await api(path, { method: "DELETE" });
            await load();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Action failed");
        }
    }

    // Compact timestamps keep the two tables inside the page width.
    const when = (ms: number | string) =>
        new Date(ms).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
        });

    return (
        <section className={shared.subsection}>
            <h2>sessions of {user.email}</h2>
            {confirmDialog}
            {error && <p className={shared.error}>{error}</p>}

            {data === null ? (
                <p className={shared.muted}>loading...</p>
            ) : (
                <>
                    <h3 className={shared.muted}>browser sessions</h3>
                    {data.sessions.length === 0 ? (
                        <p className={shared.muted}>no live sessions</p>
                    ) : (
                        <div className={shared.wrap}>
                            <table className={shared.table}>
                                <thead>
                                    <tr>
                                        <th>client</th>
                                        <th>ip</th>
                                        <th>since</th>
                                        <th>last seen</th>
                                        <th />
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.sessions.map((s) => (
                                        <tr key={s.ref}>
                                            <td title={s.userAgent}>
                                                {describeUserAgent(s.userAgent)}
                                                {s.via && (
                                                    <span
                                                        className={shared.muted}
                                                    >
                                                        {" "}
                                                        via {s.via}
                                                    </span>
                                                )}
                                                {s.current && (
                                                    <span
                                                        className={shared.muted}
                                                    >
                                                        {" "}
                                                        (this session)
                                                    </span>
                                                )}
                                            </td>
                                            <td>{s.ip ?? "—"}</td>
                                            <td>{when(s.createdAt)}</td>
                                            <td
                                                title={`expires ${when(s.expiresAt)}`}
                                            >
                                                {when(s.lastSeenAt)}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className={shared.action}
                                                    data-tone="danger"
                                                    onClick={() =>
                                                        revoke(
                                                            `/users/${user.id}/sessions/${s.ref}`,
                                                            s.current
                                                                ? "revoke your own session?"
                                                                : "revoke this session?",
                                                            s.current
                                                                ? "You will be signed out of this panel right now."
                                                                : "That browser will have to sign in again.",
                                                        )
                                                    }
                                                >
                                                    revoke
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <h3 className={shared.muted}>app sign-ins</h3>
                    {data.apps.length === 0 ? (
                        <p className={shared.muted}>no apps signed in</p>
                    ) : (
                        <div className={shared.wrap}>
                            <table className={shared.table}>
                                <thead>
                                    <tr>
                                        <th>app</th>
                                        <th>device</th>
                                        <th>client</th>
                                        <th>ip</th>
                                        <th>since</th>
                                        <th>last used</th>
                                        <th />
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.apps.map((a) => (
                                        <tr key={a.familyId}>
                                            <td>{a.app.name}</td>
                                            <td>{a.deviceName ?? "—"}</td>
                                            <td
                                                title={a.userAgent ?? undefined}
                                            >
                                                {describeUserAgent(a.userAgent)}
                                            </td>
                                            <td>{a.ip ?? "—"}</td>
                                            <td>{when(a.createdAt)}</td>
                                            <td>
                                                {a.lastUsedAt
                                                    ? when(a.lastUsedAt)
                                                    : "—"}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className={shared.action}
                                                    data-tone="danger"
                                                    onClick={() =>
                                                        revoke(
                                                            `/users/${user.id}/app-sessions/${a.familyId}`,
                                                            `sign out ${a.app.name}?`,
                                                            "The app will have to sign in again on that device.",
                                                        )
                                                    }
                                                >
                                                    revoke
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
