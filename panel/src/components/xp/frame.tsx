import { cn } from "@/lib/utils";

/** A panel with its title cut into the top border, like a tiling-WM window. */
export function Frame({
    title,
    focus,
    className,
    children,
}: {
    title?: React.ReactNode;
    /** Outline in the accent: the panel that matters most right now. */
    focus?: boolean;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <section
            className={cn(
                "relative rounded-md border bg-card px-3 pt-4 pb-2.5 sm:px-5 sm:pt-5 sm:pb-4",
                focus &&
                    "border-brand shadow-[0_0_0_1px_color-mix(in_oklch,var(--brand)_18%,transparent),0_0_20px_color-mix(in_oklch,var(--brand)_7%,transparent)]",
                className,
            )}
        >
            {title && (
                <h2
                    className={cn(
                        // One line, cut with "..." when long (a long name in a title).
                        "absolute -top-[0.72em] left-2.5 block max-w-[calc(100%-1.25rem)] truncate bg-background px-1.5 text-xs font-normal [&>span]:ml-1.5 [&>svg]:mr-1.5 [&>svg]:inline-block [&>svg]:align-[-2px]",
                        focus ? "text-brand-ink" : "text-muted-foreground",
                    )}
                >
                    {title}
                </h2>
            )}
            {children}
        </section>
    );
}
