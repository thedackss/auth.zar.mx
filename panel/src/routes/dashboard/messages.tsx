import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useCallback, useEffect, useState } from "react";
import { ApiError, api, type ContactMessage, type Paginated } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Frame } from "@/components/xp/frame";
import { Pager } from "@/components/xp/pager";
import { usePageSize } from "@/hooks/page-size";
import { cn } from "@/lib/utils";
import { AdminOnly } from "./-admin";

interface MessagesSearch {
    page?: number;
    unread?: boolean;
    /** Id of the expanded message. */
    open?: string;
}

export const Route = createFileRoute("/dashboard/messages")({
    validateSearch: (s: Record<string, unknown>): MessagesSearch => ({
        page:
            typeof s.page === "number" && s.page > 1
                ? Math.floor(s.page)
                : undefined,
        unread: s.unread === true ? true : undefined,
        open: typeof s.open === "string" ? s.open : undefined,
    }),
    component: () => (
        <AdminOnly>
            <Messages />
        </AdminOnly>
    ),
});

function Messages() {
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    const page = search.page ?? 1;
    const unreadOnly = search.unread ?? false;
    const open = search.open ?? null;
    const limit = usePageSize({ rowHeight: 42, extraChrome: 44 });
    const update = useCallback(
        (patch: Partial<MessagesSearch>) =>
            void navigate({
                search: (prev) => ({ ...prev, ...patch }),
                replace: true,
            }),
        [navigate],
    );
    const setPage = useCallback(
        (next: number) => update({ page: next > 1 ? next : undefined }),
        [update],
    );
    const setOpen = (id: string | null) => update({ open: id ?? undefined });
    const [data, setData] = useState<Paginated<ContactMessage> | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const res = await api<Paginated<ContactMessage>>(
                `/contact?page=${page}&limit=${limit}&unread=${unreadOnly}`,
            );
            const maxPage = Math.max(res.meta.totalPages, 1);
            if (page > maxPage) {
                setPage(maxPage);
                return;
            }
            setData(res);
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Failed to load messages",
            );
        }
    }, [page, limit, unreadOnly, setPage]);

    useEffect(() => {
        void load();
    }, [load]);

    async function toggle(m: ContactMessage) {
        const next = open === m.id ? null : m.id;
        setOpen(next);
        // Opening an unread message marks it read; nothing to undo on close.
        if (next && !m.readAt) await setRead(m, true);
    }

    async function setRead(m: ContactMessage, read: boolean) {
        setError(null);
        try {
            await api(`/contact/${m.id}/${read ? "read" : "unread"}`, {
                method: "POST",
            });
            await load();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Action failed");
        }
    }

    return (
        <Frame title="messages" focus>
            <div className="grid gap-3">
                {error && (
                    <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                        {error}
                    </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                    <div className="flex items-center gap-2">
                        <Switch
                            id="unread-only"
                            size="sm"
                            checked={unreadOnly}
                            onCheckedChange={(checked) =>
                                update({
                                    page: undefined,
                                    unread: checked || undefined,
                                })
                            }
                        />
                        <Label
                            htmlFor="unread-only"
                            className="text-xs font-normal text-muted-foreground"
                        >
                            unread only
                        </Label>
                    </div>

                    {data && data.items.length > 0 && (
                        <Pager
                            page={data.meta.page}
                            totalPages={data.meta.totalPages}
                            total={data.meta.total}
                            label="messages"
                            onPage={setPage}
                        />
                    )}
                </div>

                {!data ? (
                    !error && (
                        <p className="text-xs text-muted-foreground">
                            loading...
                        </p>
                    )
                ) : data.items.length === 0 ? (
                    <p className="text-xs text-muted-foreground">no messages</p>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                                <thead>
                                    <tr className="border-b text-left text-[0.7rem] text-muted-foreground">
                                        <th className="py-2 pr-4 font-normal">
                                            when
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            from
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            via
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            message
                                        </th>
                                        <th className="py-2 font-normal" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.items.map((m) => (
                                        <Fragment key={m.id}>
                                            <tr
                                                className={cn(
                                                    "border-b border-border/60 last:border-b-0",
                                                    !m.readAt && "bg-accent/40",
                                                )}
                                            >
                                                <td className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-muted-foreground">
                                                    {new Date(
                                                        m.createdAt,
                                                    ).toLocaleString()}
                                                </td>
                                                <td className="py-2.5 pr-4">
                                                    <span
                                                        className={cn(
                                                            !m.readAt &&
                                                                "font-semibold text-foreground",
                                                        )}
                                                    >
                                                        {m.name}
                                                    </span>{" "}
                                                    <span className="text-muted-foreground">
                                                        &lt;{m.email}&gt;
                                                    </span>
                                                </td>
                                                <td className="py-2.5 pr-4">
                                                    <Badge variant="outline">
                                                        {m.appName}
                                                    </Badge>
                                                </td>
                                                <td className="max-w-xs truncate py-2.5 pr-4 text-muted-foreground">
                                                    {m.message}
                                                </td>
                                                <td className="py-2.5 text-right">
                                                    <Button
                                                        type="button"
                                                        variant={
                                                            open === m.id
                                                                ? "secondary"
                                                                : "outline"
                                                        }
                                                        size="xs"
                                                        onClick={() =>
                                                            toggle(m)
                                                        }
                                                    >
                                                        {open === m.id
                                                            ? "close"
                                                            : "open"}
                                                    </Button>
                                                </td>
                                            </tr>
                                            {open === m.id && (
                                                <tr className="border-b border-border/60 bg-secondary/40">
                                                    <td
                                                        colSpan={5}
                                                        className="whitespace-normal px-3 py-3"
                                                    >
                                                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                                                            {m.message}
                                                        </p>
                                                        <div className="mt-3 flex flex-wrap items-center gap-2">
                                                            <Button
                                                                asChild
                                                                size="xs"
                                                            >
                                                                <a
                                                                    href={`mailto:${m.email}`}
                                                                >
                                                                    reply
                                                                </a>
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="xs"
                                                                onClick={() =>
                                                                    setRead(
                                                                        m,
                                                                        !m.readAt,
                                                                    )
                                                                }
                                                            >
                                                                {m.readAt
                                                                    ? "mark unread"
                                                                    : "mark read"}
                                                            </Button>
                                                            <span className="text-[0.7rem] text-muted-foreground">
                                                                {m.ip &&
                                                                    `ip ${m.ip}`}
                                                                {m.locale &&
                                                                    ` / ${m.locale}`}
                                                            </span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <Pager
                            page={data.meta.page}
                            totalPages={data.meta.totalPages}
                            total={data.meta.total}
                            label="messages"
                            onPage={setPage}
                            className="border-t pt-3"
                        />
                    </>
                )}
            </div>
        </Frame>
    );
}
