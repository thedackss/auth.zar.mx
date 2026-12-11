import { createFileRoute, Link } from "@tanstack/react-router";
import { type FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "@/api";
import AuthView from "@/components/auth-view";
import form from "@/components/auth-view/form.module.scss";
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
            <AuthView title="create account">
                <p className={form.error}>
                    Accounts are created from the app you want to use: open the
                    app and choose sign in.
                </p>
                <p className={form.aside}>
                    <Link to="/sign-in">sign in</Link>
                </p>
            </AuthView>
        );
    }

    if (client && !client.public) {
        return (
            <AuthView title="create account">
                <p className={form.error}>
                    Accounts for {client.name} are created by invitation. If you
                    were invited, use the link in that email.
                </p>
                <p className={form.aside}>
                    <Link to="/sign-in" search={{ redirect }}>
                        sign in
                    </Link>
                </p>
            </AuthView>
        );
    }

    return (
        <AuthView title="create account">
            {client && (
                <p className={form.hint}>
                    to continue to <strong>{client.name}</strong>
                </p>
            )}

            <form className={form.form} onSubmit={onSubmit}>
                <div className={form.field}>
                    <label htmlFor="email">email</label>
                    <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                </div>

                <div className={form.field}>
                    <label htmlFor="password">password</label>
                    <input
                        id="password"
                        type="password"
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>

                <div className={form.field}>
                    <label htmlFor="confirm">confirm password</label>
                    <input
                        id="confirm"
                        type="password"
                        autoComplete="new-password"
                        required
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                    />
                </div>

                {error && <p className={form.error}>{error}</p>}

                <button
                    className={form.submit}
                    type="submit"
                    disabled={busy || !client}
                >
                    {busy ? "creating..." : "create account"}
                </button>
            </form>

            <p className={form.aside}>
                already have one?{" "}
                <Link to="/sign-in" search={{ redirect }}>
                    sign in
                </Link>
            </p>
        </AuthView>
    );
}
