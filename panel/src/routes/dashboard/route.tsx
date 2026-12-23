import {
    createFileRoute,
    Link,
    Navigate,
    Outlet,
    useNavigate,
    useRouterState,
} from "@tanstack/react-router";
import {
    ExternalLink,
    FileText,
    KeyRound,
    LogOut,
    Mail,
    MoreHorizontal,
    Settings,
    User as UserIcon,
    Users,
} from "lucide-react";
import { useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/context/auth";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard")({
    component: DashboardLayout,
});

const ADMIN_PRIMARY_TABS = [
    { to: "/dashboard/users", label: "users", icon: Users },
    { to: "/dashboard/apps", label: "apps", icon: KeyRound },
    { to: "/dashboard/messages", label: "messages", icon: Mail },
    { to: "/dashboard/audit", label: "audit", icon: FileText },
] as const;

const ADMIN_DESKTOP_LINKS = [
    { to: "/dashboard/users", label: "users" },
    { to: "/dashboard/apps", label: "apps" },
    { to: "/dashboard/settings", label: "settings" },
    { to: "/dashboard/audit", label: "audit" },
    { to: "/dashboard/messages", label: "messages" },
] as const;

function DashboardLayout() {
    const { user, loading, signOut } = useAuth();
    const navigate = useNavigate();
    const pathname = useRouterState({ select: (s) => s.location.pathname });
    const [moreOpen, setMoreOpen] = useState(false);

    if (loading) return null;
    if (!user) return <Navigate to="/sign-in" replace />;

    const isAdmin = user.role === "ADMIN";
    const segment = pathname.split("/")[2] || "account";
    const moreActive =
        pathname.startsWith("/dashboard/settings") ||
        pathname.startsWith("/dashboard/account");

    async function onSignOut() {
        setMoreOpen(false);
        await signOut();
        navigate({ to: "/", replace: true });
    }

    return (
        <div className="flex min-h-dvh w-full flex-col">
            <header className="sticky top-0 z-30 w-full border-b bg-background/95 backdrop-blur-sm">
                <div className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-3 px-4 text-xs sm:h-13 sm:px-6 sm:text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                        <Link
                            to="/"
                            className="shrink-0 font-semibold tracking-tight text-foreground transition-colors hover:text-brand-ink"
                        >
                            zar auth
                            <span className="text-brand-ink">_</span>
                        </Link>
                        <span className="truncate text-brand-ink">
                            ~/{segment}
                        </span>
                    </div>

                    <nav
                        aria-label="Dashboard navigation"
                        className="hidden items-center gap-1 md:flex"
                    >
                        {isAdmin &&
                            ADMIN_DESKTOP_LINKS.map((item) => {
                                const active = pathname.startsWith(item.to);
                                return (
                                    <Link
                                        key={item.to}
                                        to={item.to}
                                        replace
                                        className={cn(
                                            "rounded-sm px-2.5 py-1 transition-colors",
                                            active
                                                ? "text-brand-ink"
                                                : "text-muted-foreground hover:text-foreground",
                                        )}
                                    >
                                        {active
                                            ? `[${item.label}]`
                                            : item.label}
                                    </Link>
                                );
                            })}
                        {isAdmin && (
                            /* Bull Board is served by the backend, outside the SPA. */
                            <a
                                href="/bullmq"
                                className="inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-muted-foreground transition-colors hover:text-foreground"
                            >
                                bullmq
                                <ExternalLink className="size-3" />
                            </a>
                        )}
                        <Link
                            to="/dashboard/account"
                            replace
                            className={cn(
                                "rounded-sm px-2.5 py-1 transition-colors",
                                pathname.startsWith("/dashboard/account")
                                    ? "text-brand-ink"
                                    : "text-muted-foreground hover:text-foreground",
                            )}
                        >
                            {pathname.startsWith("/dashboard/account")
                                ? "[account]"
                                : "account"}
                        </Link>
                    </nav>

                    <div className="flex shrink-0 items-center gap-1.5">
                        <span className="hidden max-w-48 truncate text-xs text-muted-foreground lg:inline">
                            {user.email}
                        </span>
                        <ThemeToggle />
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={onSignOut}
                            className="text-muted-foreground hover:text-foreground"
                        >
                            <LogOut className="size-3.5" />
                            <span className="hidden sm:inline">sign out</span>
                        </Button>
                    </div>
                </div>
            </header>

            <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-4 sm:px-6 md:py-6">
                <div
                    className="hidden max-h-32 flex-[0.35] md:block"
                    aria-hidden="true"
                />
                <div className="w-full">
                    <Outlet />
                </div>
                <div className="hidden flex-1 md:block" aria-hidden="true" />
            </main>

            {isAdmin && (
                <>
                    <nav
                        aria-label="Mobile dashboard navigation"
                        className="sticky bottom-0 z-30 grid grid-cols-5 border-t bg-background/95 px-1 py-1.5 text-[0.7rem] backdrop-blur-sm md:hidden"
                    >
                        {ADMIN_PRIMARY_TABS.map(({ to, label, icon: Icon }) => {
                            const active = pathname.startsWith(to);
                            return (
                                <Link
                                    key={to}
                                    to={to}
                                    replace
                                    className={cn(
                                        "flex flex-col items-center justify-center gap-0.5 py-1 transition-colors",
                                        active
                                            ? "text-brand-ink"
                                            : "text-muted-foreground",
                                    )}
                                >
                                    <Icon className="size-4" />
                                    <span>{active ? `[${label}]` : label}</span>
                                </Link>
                            );
                        })}
                        <button
                            type="button"
                            onClick={() => setMoreOpen(true)}
                            className={cn(
                                "flex flex-col items-center justify-center gap-0.5 py-1 transition-colors",
                                moreActive
                                    ? "text-brand-ink"
                                    : "text-muted-foreground",
                            )}
                        >
                            <MoreHorizontal className="size-4" />
                            <span>{moreActive ? "[more]" : "more"}</span>
                        </button>
                    </nav>

                    <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
                        <SheetContent
                            side="bottom"
                            className="mx-auto max-w-xl border-t-brand"
                        >
                            <SheetHeader>
                                <SheetTitle>more</SheetTitle>
                            </SheetHeader>
                            <div className="grid gap-1 px-4 pb-6 text-xs">
                                <p className="pb-2 text-[0.7rem] text-muted-foreground">
                                    signed in as {user.email}
                                </p>
                                <Link
                                    to="/dashboard/settings"
                                    replace
                                    onClick={() => setMoreOpen(false)}
                                    className={cn(
                                        "flex items-center gap-2.5 rounded-sm border px-3 py-2.5 transition-colors",
                                        pathname.startsWith(
                                            "/dashboard/settings",
                                        )
                                            ? "border-brand text-brand-ink"
                                            : "text-foreground hover:bg-secondary",
                                    )}
                                >
                                    <Settings className="size-3.5" />
                                    settings
                                </Link>
                                <Link
                                    to="/dashboard/account"
                                    replace
                                    onClick={() => setMoreOpen(false)}
                                    className={cn(
                                        "flex items-center gap-2.5 rounded-sm border px-3 py-2.5 transition-colors",
                                        pathname.startsWith(
                                            "/dashboard/account",
                                        )
                                            ? "border-brand text-brand-ink"
                                            : "text-foreground hover:bg-secondary",
                                    )}
                                >
                                    <UserIcon className="size-3.5" />
                                    account
                                </Link>
                                <a
                                    href="/bullmq"
                                    className="flex items-center justify-between rounded-sm border px-3 py-2.5 text-foreground transition-colors hover:bg-secondary"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <ExternalLink className="size-3.5" />
                                        bullmq
                                    </span>
                                    <span className="text-[0.7rem] text-muted-foreground">
                                        queues
                                    </span>
                                </a>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    className="mt-2 w-full"
                                    onClick={onSignOut}
                                >
                                    <LogOut className="size-3.5" />
                                    sign out
                                </Button>
                            </div>
                        </SheetContent>
                    </Sheet>
                </>
            )}
        </div>
    );
}
