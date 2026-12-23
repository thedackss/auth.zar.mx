import { createFileRoute, Link } from "@tanstack/react-router";
import { type FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "@/api";
import AuthView from "@/components/auth-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/xp/field";
import { useAuth } from "@/context/auth";
import { useAuthorizeClient } from "@/hooks/authorize-client";
import {
    redirectHost,
    useReturnTo,
    validateReturnSearch,
} from "@/hooks/return-to";

export const Route = createFileRoute("/sign-in")({
    validateSearch: validateReturnSearch,
    component: SignIn,
});

function SignIn() {
    const { redirect } = Route.useSearch();
    const returnTo = useReturnTo(redirect);
    const client = useAuthorizeClient(redirect);
    const { user, loading, refresh } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    // Already signed in (e.g. an app sent the user here): go straight back.
    useEffect(() => {
        if (!loading && user) void returnTo();
    }, [loading, user, returnTo]);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError(null);

        try {
            await api("/sign-in", {
                method: "POST",
                body: JSON.stringify({ email, password }),
            });
            await refresh();
            await returnTo();
        } catch (err) {
            setError(
                err instanceof ApiError ? err.message : "Something went wrong",
            );
            setBusy(false);
        }
    }

    const host = redirectHost(redirect);

    return (
        <AuthView
            title="sign in"
            path="sign-in"
            footer={
                <>
                    <p>
                        <Link
                            to="/recover-password"
                            className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
                        >
                            forgot password?
                        </Link>
                    </p>
                    {client?.public && (
                        <p>
                            new here?{" "}
                            <Link
                                to="/sign-up"
                                search={{ redirect }}
                                className="text-brand-ink underline decoration-border underline-offset-4 hover:opacity-80"
                            >
                                create an account
                            </Link>
                        </p>
                    )}
                    {client && !client.public && (
                        <p>
                            accounts for {client.name} are created by
                            invitation: if you were invited, use the link in
                            that email
                        </p>
                    )}
                </>
            }
        >
            {host && (
                <p className="text-xs text-muted-foreground">
                    you will be sent back to{" "}
                    <strong className="font-medium text-foreground">
                        {host}
                    </strong>
                </p>
            )}
            {client && (
                <p className="text-xs text-muted-foreground">
                    to continue to{" "}
                    <strong className="font-medium text-foreground">
                        {client.name}
                    </strong>
                </p>
            )}

            <form className="grid gap-3.5" onSubmit={onSubmit}>
                <Field label="email">
                    {(id) => (
                        <Input
                            id={id}
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    )}
                </Field>

                <Field label="password">
                    {(id) => (
                        <Input
                            id={id}
                            type="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    )}
                </Field>

                {error && (
                    <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                        {error}
                    </p>
                )}

                <Button type="submit" disabled={busy} className="w-full">
                    {busy ? "signing in..." : "sign in"}
                </Button>
            </form>
        </AuthView>
    );
}
