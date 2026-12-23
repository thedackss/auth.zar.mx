import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, type AppSession, api } from "@/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ask } from "@/components/xp/confirm";
import { Field } from "@/components/xp/field";
import { Frame } from "@/components/xp/frame";

export const Route = createFileRoute("/dashboard/account")({
    component: Account,
});

function Account() {
    return (
        <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-6">
            <ChangePassword />
            <AppSessions />
        </div>
    );
}

/** Apps and devices signed in through the OAuth (PKCE) flow. */
function AppSessions() {
    const [sessions, setSessions] = useState<AppSession[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setSessions(await api<AppSession[]>("/app/oauth/sessions"));
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Failed to load app sessions",
            );
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function revoke(s: AppSession) {
        const ok = await ask({
            title: `sign out ${s.app.name}${s.deviceName ? ` on ${s.deviceName}` : ""}?`,
            description: "The app will have to sign in again on that device.",
            action: "sign out",
            danger: true,
        });
        if (!ok) return;

        setError(null);
        try {
            await api(`/app/oauth/sessions/${s.familyId}`, {
                method: "DELETE",
            });
            await load();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Action failed");
        }
    }

    return (
        <Frame title="signed-in apps">
            <div className="grid gap-3">
                {error && (
                    <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                        {error}
                    </p>
                )}

                {sessions === null ? (
                    <p className="text-xs text-muted-foreground">loading...</p>
                ) : sessions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                        no apps are signed in with your account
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
                                        since
                                    </th>
                                    <th className="py-2 pr-4 font-normal">
                                        last used
                                    </th>
                                    <th className="py-2 font-normal" />
                                </tr>
                            </thead>
                            <tbody>
                                {sessions.map((s) => (
                                    <tr
                                        key={s.familyId}
                                        className="border-b border-border/60 last:border-b-0"
                                    >
                                        <td className="py-2.5 pr-4 font-medium">
                                            {s.app.name}
                                        </td>
                                        <td className="py-2.5 pr-4 text-muted-foreground">
                                            {s.deviceName ?? "-"}
                                        </td>
                                        <td className="py-2.5 pr-4 tabular-nums text-muted-foreground">
                                            {new Date(
                                                s.createdAt,
                                            ).toLocaleDateString()}
                                        </td>
                                        <td className="py-2.5 pr-4 tabular-nums text-muted-foreground">
                                            {s.lastUsedAt
                                                ? new Date(
                                                      s.lastUsedAt,
                                                  ).toLocaleString()
                                                : "-"}
                                        </td>
                                        <td className="py-2.5 text-right">
                                            <Button
                                                type="button"
                                                variant="destructive"
                                                size="xs"
                                                onClick={() => revoke(s)}
                                            >
                                                sign out
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </Frame>
    );
}

function ChangePassword() {
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);
    const [busy, setBusy] = useState(false);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();

        if (next !== confirm) {
            setError("Passwords don't match");
            return;
        }

        setBusy(true);
        setError(null);
        setDone(false);

        try {
            await api("/change-password", {
                method: "POST",
                body: JSON.stringify({
                    currentPassword: current,
                    newPassword: next,
                }),
            });
            setCurrent("");
            setNext("");
            setConfirm("");
            setDone(true);
        } catch (err) {
            setError(
                err instanceof ApiError ? err.message : "Something went wrong",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <Frame title="change password" focus>
            <form className="grid max-w-sm gap-3.5" onSubmit={onSubmit}>
                <Field label="current password">
                    {(id) => (
                        <Input
                            id={id}
                            type="password"
                            autoComplete="current-password"
                            required
                            value={current}
                            onChange={(e) => setCurrent(e.target.value)}
                        />
                    )}
                </Field>

                <Field label="new password">
                    {(id) => (
                        <Input
                            id={id}
                            type="password"
                            autoComplete="new-password"
                            required
                            value={next}
                            onChange={(e) => setNext(e.target.value)}
                        />
                    )}
                </Field>

                <Field label="confirm new password">
                    {(id) => (
                        <Input
                            id={id}
                            type="password"
                            autoComplete="new-password"
                            required
                            value={confirm}
                            onChange={(e) => setConfirm(e.target.value)}
                        />
                    )}
                </Field>

                {error && (
                    <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                        {error}
                    </p>
                )}
                {done && (
                    <p className="rounded-sm border border-ok/50 bg-ok/10 px-3 py-2 text-xs text-ok">
                        Password changed. Your other sessions were signed out.
                    </p>
                )}

                <div>
                    <Button type="submit" disabled={busy}>
                        {busy ? "changing..." : "change password"}
                    </Button>
                </div>
            </form>
        </Frame>
    );
}
