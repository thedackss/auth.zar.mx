import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Pager({
    page,
    totalPages,
    total,
    label,
    onPage,
    className,
}: {
    page: number;
    totalPages: number;
    total?: number;
    label?: string;
    onPage: (next: number) => void;
    className?: string;
}) {
    const pages = Math.max(totalPages, 1);

    return (
        <div
            className={cn(
                "flex items-center justify-between gap-2 text-xs",
                className,
            )}
        >
            <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={page <= 1}
                onClick={() => onPage(page - 1)}
            >
                prev
            </Button>
            <span className="tabular-nums text-muted-foreground">
                page {page} / {pages}
                {total !== undefined && (
                    <span className="hidden sm:inline">
                        {" "}
                        ({total}
                        {label ? ` ${label}` : ""})
                    </span>
                )}
            </span>
            <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={page >= pages}
                onClick={() => onPage(page + 1)}
            >
                next
            </Button>
        </div>
    );
}
