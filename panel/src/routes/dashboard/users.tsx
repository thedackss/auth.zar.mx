import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
    ApiError,
    api,
    describeUserAgent,
    type User,
    type UserSessions,
} from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ask } from "@/components/xp/confirm";
import { Frame } from "@/components/xp/frame";
import { useAuth } from "@/context/auth";
import { AdminOnly } from "./-admin";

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

        const ok = await ask({
            title: `disable ${u.email}?`,
            description:
                "They are signed out everywhere and cannot sign in until re-enabled.",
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
        const ok = await ask({
            title: `${role === "ADMIN" ? "promote" : "demote"} ${u.email}?`,
            description:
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

    return (
        <div className="grid grid-cols-1 gap-6">
            <Frame title="users" focus={!inspected}>
                <div className="grid gap-3">
                    {error && (
                        <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                            {error}
                        </p>
                    )}

                    {!users ? (
                        !error && (
                            <p className="text-xs text-muted-foreground">
                                loading...
                            </p>
                        )
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                                <thead>
                                    <tr className="border-b text-left text-[0.7rem] text-muted-foreground">
                                        <th className="py-2 pr-4 font-normal">
                                            email
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            role
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            status
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            created
                                        </th>
                                        <th className="py-2 font-normal" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map((u) => {
                                        const self = u.id === me?.id;
                                        const busy = busyId === u.id;
                                        const isInspected =
                                            inspected?.id === u.id;

                                        return (
                                            <tr
                                                key={u.id}
                                                className="border-b border-border/60 last:border-b-0"
                                            >
                                                <td className="py-2.5 pr-4">
                                                    {u.email}
                                                    {self && (
                                                        <span className="ml-1.5 text-[0.7rem] text-muted-foreground">
                                                            (you)
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 pr-4">
                                                    <Badge
                                                        variant={
                                                            u.role === "ADMIN"
                                                                ? "default"
                                                                : "outline"
                                                        }
                                                    >
                                                        {u.role.toLowerCase()}
                                                    </Badge>
                                                </td>
                                                <td className="py-2.5 pr-4">
                                                    {u.disabledAt ? (
                                                        <Badge variant="destructive">
                                                            disabled
                                                        </Badge>
                                                    ) : u.emailVerifiedAt ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="border-ok/40 text-ok"
                                                        >
                                                            verified
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline">
                                                            unverified
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-muted-foreground">
                                                    {new Date(
                                                        u.createdAt,
                                                    ).toLocaleDateString()}
                                                </td>
                                                <td className="py-2.5 text-right">
                                                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                                                        <Button
                                                            type="button"
                                                            variant={
                                                                isInspected
                                                                    ? "secondary"
                                                                    : "outline"
                                                            }
                                                            size="xs"
                                                            onClick={() =>
                                                                setInspected(
                                                                    isInspected
                                                                        ? null
                                                                        : u,
                                                                )
                                                            }
                                                        >
                                                            {isInspected
                                                                ? "close"
                                                                : "sessions"}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="xs"
                                                            disabled={
                                                                self || busy
                                                            }
                                                            onClick={() =>
                                                                toggleRole(u)
                                                            }
                                                        >
                                                            {u.role === "ADMIN"
                                                                ? "demote"
                                                                : "promote"}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant={
                                                                u.disabledAt
                                                                    ? "outline"
                                                                    : "destructive"
                                                            }
                                                            size="xs"
                                                            disabled={
                                                                self || busy
                                                            }
                                                            onClick={() =>
                                                                toggleDisabled(
                                                                    u,
                                                                )
                                                            }
                                                        >
                                                            {u.disabledAt
                                                                ? "enable"
                                                                : "disable"}
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </Frame>

            {inspected && <SessionMonitor user={inspected} />}
        </div>
    );
}

/**
 * Admin session monitor: a user's live browser sessions (auth.zar.mx) and
 * app sign-ins (PKCE refresh-token families), each revocable on its own.
 */
function SessionMonitor({ user }: { user: User }) {
    const [data, setData] = useState<UserSessions | null>(null);
    const [error, setError] = useState<string | null>(null);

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

    async function revoke(path: string, title: string, description: string) {
        const ok = await ask({
            title,
            description,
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

    const when = (ms: number | string) =>
        new Date(ms).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
        });

    return (
        <Frame title={`sessions: ${user.email}`} focus>
            <div className="grid gap-4">
                {error && (
                    <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                        {error}
                    </p>
                )}

                {data === null ? (
                    <p className="text-xs text-muted-foreground">loading...</p>
                ) : (
                    <>
                        <div className="grid gap-2">
                            <h3 className="text-[0.7rem] tracking-wide text-muted-foreground uppercase">
                                browser sessions
                            </h3>
                            {data.sessions.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    no live sessions
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b text-left text-[0.7rem] text-muted-foreground">
                                                <th className="py-2 pr-4 font-normal">
                                                    client
                                                </th>
                                                <th className="py-2 pr-4 font-normal">
                                                    ip
                                                </th>
                                                <th className="py-2 pr-4 font-normal">
                                                    since
                                                </th>
                                                <th className="py-2 pr-4 font-normal">
                                                    last seen
                                                </th>
                                                <th className="py-2 font-normal" />
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.sessions.map((s) => (
                                                <tr
                                                    key={s.ref}
                                                    className="border-b border-border/60 last:border-b-0"
                                                >
                                                    <td
                                                        className="py-2 pr-4"
                                                        title={s.userAgent}
                                                    >
                                                        {describeUserAgent(
                                                            s.userAgent,
                                                        )}
                                                        {s.via && (
                                                            <span className="ml-1.5 text-[0.7rem] text-muted-foreground">
                                                                via {s.via}
                                                            </span>
                                                        )}
                                                        {s.current && (
                                                            <span className="ml-1.5 text-[0.7rem] text-brand-ink">
                                                                (this session)
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="whitespace-nowrap py-2 pr-4 tabular-nums text-muted-foreground">
                                                        {s.ip ?? "-"}
                                                    </td>
                                                    <td className="whitespace-nowrap py-2 pr-4 tabular-nums text-muted-foreground">
                                                        {when(s.createdAt)}
                                                    </td>
                                                    <td
                                                        className="whitespace-nowrap py-2 pr-4 tabular-nums text-muted-foreground"
                                                        title={`expires ${when(s.expiresAt)}`}
                                                    >
                                                        {when(s.lastSeenAt)}
                                                    </td>
                                                    <td className="py-2 text-right">
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            size="xs"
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
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        <div className="grid gap-2 border-t pt-4">
                            <h3 className="text-[0.7rem] tracking-wide text-muted-foreground uppercase">
                                app sign-ins
                            </h3>
                            {data.apps.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    no apps signed in
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b text-left text-[0.7rem] text-muted-foreground">
                                                <th className="py-2 pr-4 font-normal">
                                                    app
                                                </th>
                                                <th className="py-2 pr-4 font-normal">
                                                    device
                                                </th>
                                                <th className="py-2 pr-4 font-normal">
                                                    client
                                                </th>
                                                <th className="py-2 pr-4 font-normal">
                                                    ip
                                                </th>
                                                <th className="py-2 pr-4 font-normal">
                                                    since
                                                </th>
                                                <th className="py-2 pr-4 font-normal">
                                                    last used
                                                </th>
                                                <th className="py-2 font-normal" />
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.apps.map((a) => (
                                                <tr
                                                    key={a.familyId}
                                                    className="border-b border-border/60 last:border-b-0"
                                                >
                                                    <td className="py-2 pr-4 font-medium">
                                                        {a.app.name}
                                                    </td>
                                                    <td className="py-2 pr-4 text-muted-foreground">
                                                        {a.deviceName ?? "-"}
                                                    </td>
                                                    <td
                                                        className="py-2 pr-4 text-muted-foreground"
                                                        title={
                                                            a.userAgent ??
                                                            undefined
                                                        }
                                                    >
                                                        {describeUserAgent(
                                                            a.userAgent,
                                                        )}
                                                    </td>
                                                    <td className="whitespace-nowrap py-2 pr-4 tabular-nums text-muted-foreground">
                                                        {a.ip ?? "-"}
                                                    </td>
                                                    <td className="whitespace-nowrap py-2 pr-4 tabular-nums text-muted-foreground">
                                                        {when(a.createdAt)}
                                                    </td>
                                                    <td className="whitespace-nowrap py-2 pr-4 tabular-nums text-muted-foreground">
                                                        {a.lastUsedAt
                                                            ? when(a.lastUsedAt)
                                                            : "-"}
                                                    </td>
                                                    <td className="py-2 text-right">
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            size="xs"
                                                            onClick={() =>
                                                                revoke(
                                                                    `/users/${user.id}/app-sessions/${a.familyId}`,
                                                                    `sign out ${a.app.name}?`,
                                                                    "The app will have to sign in again on that device.",
                                                                )
                                                            }
                                                        >
                                                            revoke
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </Frame>
    );
}
