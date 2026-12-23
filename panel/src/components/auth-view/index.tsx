import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Frame } from "@/components/xp/frame";

interface AuthViewProps {
    title: string;
    path?: string;
    children: ReactNode;
    footer?: ReactNode;
}

export default function AuthView({
    title,
    path,
    children,
    footer,
}: AuthViewProps) {
    return (
        <div className="flex min-h-dvh w-full flex-col">
            <header className="w-full border-b bg-background/95 backdrop-blur-sm">
                <div className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-3 px-4 text-xs sm:h-13 sm:px-6 sm:text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                        <Link
                            to="/"
                            className="shrink-0 font-semibold tracking-tight text-foreground transition-colors hover:text-brand-ink"
                        >
                            zar auth
                            <span className="animate-blink text-brand-ink">
                                _
                            </span>
                        </Link>
                        {path && (
                            <span className="truncate text-brand-ink">
                                ~/{path}
                            </span>
                        )}
                    </div>
                    <ThemeToggle />
                </div>
            </header>

            <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-4 py-10 sm:max-w-lg">
                <Frame
                    title={title}
                    focus
                    className="px-4 pt-5 pb-4 sm:px-6 sm:pt-7 sm:pb-6"
                >
                    <div className="grid gap-4">{children}</div>
                </Frame>
                {footer && (
                    <div className="grid gap-1.5 text-center text-xs text-muted-foreground">
                        {footer}
                    </div>
                )}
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
                    <span>auth.zar.mx</span>
                </div>
            </footer>
        </div>
    );
}
