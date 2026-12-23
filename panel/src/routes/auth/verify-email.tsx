import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/api";
import AuthView from "@/components/auth-view";
import { Button } from "@/components/ui/button";

// This path is baked into the verification links the API emails out.
export const Route = createFileRoute("/auth/verify-email")({
    validateSearch: (search): { token?: string } => ({
        token:
            typeof search.token === "string" && search.token
                ? search.token
                : undefined,
    }),
    component: VerifyEmail,
});

type Status =
    | { state: "verifying" }
    | { state: "done" }
    | { state: "error"; message: string };

function VerifyEmail() {
    const { token } = Route.useSearch();

    const [status, setStatus] = useState<Status>(
        token
            ? { state: "verifying" }
            : { state: "error", message: "This link is missing its token." },
    );

    useEffect(() => {
        if (!token) return;

        api(`/auth/verify-email?token=${encodeURIComponent(token)}`)
            .then(() => setStatus({ state: "done" }))
            .catch((err) =>
                setStatus({
                    state: "error",
                    message:
                        err instanceof ApiError
                            ? err.message
                            : "Something went wrong",
                }),
            );
    }, [token]);

    return (
        <AuthView title="verify email" path="verify-email">
            {status.state === "verifying" && (
                <p className="text-xs text-muted-foreground">verifying...</p>
            )}

            {status.state === "done" && (
                <>
                    <p className="rounded-sm border border-ok/50 bg-ok/10 px-3 py-2 text-xs text-ok">
                        Email verified.
                    </p>
                    <Button asChild className="w-full">
                        <Link to="/sign-in">sign in</Link>
                    </Button>
                </>
            )}

            {status.state === "error" && (
                <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                    {status.message}
                </p>
            )}
        </AuthView>
    );
}
