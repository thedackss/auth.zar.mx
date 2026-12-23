import { Link, useSearch } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Frame } from "@/components/xp/frame";
import { useAuth } from "@/context/auth";
import { useReturnTo } from "@/hooks/return-to";

export default function Landing() {
    const { user, loading } = useAuth();
    const { redirect } = useSearch({ from: "/" });
    const returnTo = useReturnTo(redirect);

    // An app sent an already signed-in user here: bounce them straight back.
    useEffect(() => {
        if (redirect && !loading && user) void returnTo();
    }, [redirect, loading, user, returnTo]);

    return (
        <div className="flex min-h-dvh w-full flex-col">
            <header className="w-full border-b bg-background/95 backdrop-blur-sm">
                <div className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-3 px-4 text-xs sm:h-13 sm:px-6 sm:text-sm">
                    <div className="flex items-center gap-2">
                        <span className="font-semibold tracking-tight text-foreground">
                            zar auth
                        </span>
                        <span className="text-brand-ink">~</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <ThemeToggle />
                        {user ? (
                            <Button asChild size="sm" variant="outline">
                                <Link to="/dashboard">dashboard</Link>
                            </Button>
                        ) : (
                            <Button asChild size="sm" variant="outline">
                                <Link
                                    to="/sign-in"
                                    search={redirect ? { redirect } : {}}
                                >
                                    sign in
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>
            </header>

            <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
                <Frame
                    title="auth.zar.mx"
                    focus
                    className="w-full max-w-lg px-5 pt-6 pb-5 sm:px-7 sm:pt-8 sm:pb-7"
                >
                    <div className="grid gap-5">
                        <div className="grid gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                                zar auth
                                <span className="animate-blink text-brand-ink">
                                    _
                                </span>
                            </h1>
                            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                                Central identity and OAuth service for zar.mx
                                applications.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            {user ? (
                                <Button asChild size="lg">
                                    <Link to="/dashboard">
                                        open dashboard
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            ) : (
                                <Button asChild size="lg">
                                    <Link
                                        to="/sign-in"
                                        search={redirect ? { redirect } : {}}
                                    >
                                        sign in
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>
                </Frame>
            </main>

            <footer className="w-full border-t">
                <div className="mx-auto flex h-11 w-full max-w-6xl items-center justify-between px-4 text-xs text-muted-foreground sm:px-6">
                    <a
                        href="https://zar.mx"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-ink transition-opacity hover:opacity-80"
                    >
                        zar.mx
                    </a>
                    <span>oauth2 + pkce</span>
                </div>
            </footer>
        </div>
    );
}
