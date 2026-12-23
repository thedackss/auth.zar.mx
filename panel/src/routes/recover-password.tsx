import { createFileRoute, Link } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { ApiError, api } from "@/api";
import AuthView from "@/components/auth-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/xp/field";

export const Route = createFileRoute("/recover-password")({
    component: RecoverPassword,
});

function RecoverPassword() {
    const [email, setEmail] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(false);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError(null);

        try {
            await api("/recover-password", {
                method: "POST",
                body: JSON.stringify({ email }),
            });
            setSent(true);
        } catch (err) {
            setError(
                err instanceof ApiError ? err.message : "Something went wrong",
            );
            setBusy(false);
        }
    }

    return (
        <AuthView
            title="recover password"
            path="recover"
            footer={
                <Link
                    to="/sign-in"
                    className="underline decoration-border underline-offset-4 hover:text-foreground"
                >
                    back to sign in
                </Link>
            }
        >
            {sent ? (
                <p className="rounded-sm border border-ok/50 bg-ok/10 px-3 py-2 text-xs text-ok">
                    If an account exists for {email}, a recovery link is on its
                    way. Check your inbox.
                </p>
            ) : (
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

                    {error && (
                        <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                            {error}
                        </p>
                    )}

                    <Button type="submit" disabled={busy} className="w-full">
                        {busy ? "sending..." : "send recovery link"}
                    </Button>
                </form>
            )}
        </AuthView>
    );
}
