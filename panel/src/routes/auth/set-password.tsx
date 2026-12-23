import { createFileRoute, Link } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { ApiError, api } from "@/api";
import AuthView from "@/components/auth-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/xp/field";

// This path is baked into the set-password links the API emails out.
export const Route = createFileRoute("/auth/set-password")({
    validateSearch: (search): { token?: string } => ({
        token:
            typeof search.token === "string" && search.token
                ? search.token
                : undefined,
    }),
    component: SetPassword,
});

function SetPassword() {
    const { token } = Route.useSearch();

    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    // Set when the link came from an app invite: offer the app, not the panel.
    const [done, setDone] = useState<null | {
        app: { name: string; url: string | null } | null;
    }>(null);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();

        if (password !== confirm) {
            setError("Passwords don't match");
            return;
        }

        setBusy(true);
        setError(null);

        try {
            const result = await api<{
                app: { name: string; url: string | null } | null;
            }>("/set-password", {
                method: "POST",
                body: JSON.stringify({ token, password }),
            });
            setDone({ app: result.app });
        } catch (err) {
            setError(
                err instanceof ApiError ? err.message : "Something went wrong",
            );
            setBusy(false);
        }
    }

    if (!token) {
        return (
            <AuthView
                title="set password"
                path="set-password"
                footer={
                    <Link
                        to="/recover-password"
                        className="underline decoration-border underline-offset-4 hover:text-foreground"
                    >
                        recover password
                    </Link>
                }
            >
                <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                    This link is missing its token. Open the link from your
                    email again, or request a new one.
                </p>
            </AuthView>
        );
    }

    if (done) {
        const { app } = done;
        return (
            <AuthView title="set password" path="set-password">
                <p className="rounded-sm border border-ok/50 bg-ok/10 px-3 py-2 text-xs text-ok">
                    Password set.{" "}
                    {app
                        ? `You can sign in to ${app.name} now with this email.`
                        : "You can sign in now."}
                </p>
                {app?.url ? (
                    <Button asChild className="w-full">
                        <a href={app.url}>open {app.name}</a>
                    </Button>
                ) : (
                    <Button asChild className="w-full">
                        <Link to="/sign-in">sign in</Link>
                    </Button>
                )}
            </AuthView>
        );
    }

    return (
        <AuthView title="set password" path="set-password">
            <form className="grid gap-3.5" onSubmit={onSubmit}>
                <Field label="new password">
                    {(id) => (
                        <Input
                            id={id}
                            type="password"
                            autoComplete="new-password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    )}
                </Field>

                <Field label="confirm password">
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

                <Button type="submit" disabled={busy} className="w-full">
                    {busy ? "saving..." : "set password"}
                </Button>
            </form>
        </AuthView>
    );
}
