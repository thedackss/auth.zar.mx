import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ApiError, type AuthEvent, api, type Paginated } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Frame } from "@/components/xp/frame";
import { Pager } from "@/components/xp/pager";
import { usePageSize } from "@/hooks/page-size";
import { AdminOnly } from "./-admin";

interface AuditSearch {
    page?: number;
}

export const Route = createFileRoute("/dashboard/audit")({
    validateSearch: (s: Record<string, unknown>): AuditSearch => ({
        page:
            typeof s.page === "number" && s.page > 1
                ? Math.floor(s.page)
                : undefined,
    }),
    component: () => (
        <AdminOnly>
            <Audit />
        </AdminOnly>
    ),
});

function Audit() {
    const { page: pageParam } = Route.useSearch();
    const navigate = Route.useNavigate();
    const page = pageParam ?? 1;
    const limit = usePageSize({ rowHeight: 37 });
    const setPage = useCallback(
        (next: number) =>
            void navigate({
                search: { page: next > 1 ? next : undefined },
                replace: true,
            }),
        [navigate],
    );
    const [events, setEvents] = useState<Paginated<AuthEvent> | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        api<Paginated<AuthEvent>>(`/audit/events?page=${page}&limit=${limit}`)
            .then((res) => {
                if (cancelled) return;
                const maxPage = Math.max(res.meta.totalPages, 1);
                if (page > maxPage) {
                    setPage(maxPage);
                    return;
                }
                setEvents(res);
            })
            .catch((err) => {
                if (cancelled) return;
                setError(
                    err instanceof ApiError
                        ? err.message
                        : "Failed to load events",
                );
            });
        return () => {
            cancelled = true;
        };
    }, [page, limit, setPage]);

    return (
        <Frame
            title="audit log"
            focus
            className="flex min-h-[calc(100dvh-8.75rem)] flex-col md:min-h-[calc(100dvh-6.5rem)]"
        >
            <div className="flex flex-1 flex-col gap-3">
                {error && (
                    <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                        {error}
                    </p>
                )}

                {!events ? (
                    !error && (
                        <p className="text-xs text-muted-foreground">
                            loading...
                        </p>
                    )
                ) : (
                    <>
                        <Pager
                            page={events.meta.page}
                            totalPages={events.meta.totalPages}
                            total={events.meta.total}
                            label="events"
                            onPage={setPage}
                            className="border-b pb-3"
                        />

                        <div className="flex-1 overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                                <thead>
                                    <tr className="border-b text-left text-[0.7rem] text-muted-foreground">
                                        <th className="py-2 pr-4 font-normal">
                                            when
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            event
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            email
                                        </th>
                                        <th className="py-2 font-normal">ip</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {events.items.map((ev) => (
                                        <tr
                                            key={ev.id}
                                            className="border-b border-border/60 last:border-b-0"
                                        >
                                            <td className="whitespace-nowrap py-2 pr-4 tabular-nums text-muted-foreground">
                                                {new Date(
                                                    ev.createdAt,
                                                ).toLocaleString()}
                                            </td>
                                            <td className="py-2 pr-4">
                                                <Badge variant="outline">
                                                    {ev.type
                                                        .toLowerCase()
                                                        .replaceAll("_", " ")}
                                                </Badge>
                                            </td>
                                            <td className="py-2 pr-4">
                                                {ev.email ?? "-"}
                                            </td>
                                            <td className="whitespace-nowrap py-2 tabular-nums text-muted-foreground">
                                                {ev.ip ?? "-"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <Pager
                            page={events.meta.page}
                            totalPages={events.meta.totalPages}
                            total={events.meta.total}
                            label="events"
                            onPage={setPage}
                            className="mt-auto border-t pt-3"
                        />
                    </>
                )}
            </div>
        </Frame>
    );
}
