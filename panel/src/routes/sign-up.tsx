import { createFileRoute, Link } from "@tanstack/react-router";
import { type FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "@/api";
import AuthView from "@/components/auth-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/xp/field";
import { useAuth } from "@/context/auth";
import { authorizeParams, useAuthorizeClient } from "@/hooks/authorize-client";
import { useReturnTo, validateReturnSearch } from "@/hooks/return-to";

/**
 * Account creation for a public app reached through /authorize. There is no
 * free-standing sign-up on the panel: the app (client_id + redirect_uri in
 * the redirect) is what authorizes it, and the consent screen follows.
 */
export const Route = createFileRoute("/sign-up")({
    validateSearch: validateReturnSearch,
    component: SignUp,
});

function SignUp() {
    const { redirect } = Route.useSearch();
    const returnTo = useReturnTo(redirect);
    const params = authorizeParams(redirect);
    const client = useAuthorizeClient(redirect);
    const { user, loading, refresh } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!loading && user) void returnTo();
    }, [loading, user, returnTo]);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        if (password !== confirm) {
            setError("Passwords don't match");
            return;
        }
        setBusy(true);
        setError(null);

        try {
            await api("/app/oauth/sign-up", {
                method: "POST",
                body: JSON.stringify({
                    ...params,
                    email,
                    password,
                    lang: navigator.language.toLowerCase().startsWith("es")
                        ? "es"
                        : "en",
                }),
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

    if (!params) {
        return (
            <AuthView
                title="create account"
                path="sign-up"
                footer={
                    <Link
                        to="/sign-in"
                        className="underline decoration-border underline-offset-4 hover:text-foreground"
                    >
                        sign in
                    </Link>
                }
            >
                <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                    Accounts are created from the app you want to use: open the
                    app and choose sign in.
                </p>
            </AuthView>
        );
    }

    if (client && !client.public) {
        return (
            <AuthView
                title="create account"
                path="sign-up"
                footer={
                    <Link
                        to="/sign-in"
                        search={{ redirect }}
                        className="underline decoration-border underline-offset-4 hover:text-foreground"
                    >
                        sign in
                    </Link>
                }
            >
                <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                    Accounts for {client.name} are created by invitation. If you
                    were invited, use the link in that email.
                </p>
            </AuthView>
        );
    }

    return (
        <AuthView
            title="create account"
            path="sign-up"
            footer={
                <p>
                    already have one?{" "}
                    <Link
                        to="/sign-in"
                        search={{ redirect }}
                        className="text-brand-ink underline decoration-border underline-offset-4 hover:opacity-80"
                    >
                        sign in
                    </Link>
                </p>
            }
        >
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

                <Button
                    type="submit"
                    disabled={busy || !client}
                    className="w-full"
                >
                    {busy ? "creating..." : "create account"}
                </Button>
            </form>
        </AuthView>
    );
}
