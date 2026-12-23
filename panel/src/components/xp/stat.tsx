/** A small labelled number tile, used in rows of three. */
export function Stat({
    label,
    children,
    icon,
}: {
    label: string;
    children: React.ReactNode;
    icon?: React.ReactNode;
}) {
    return (
        <div className="rounded-md border bg-secondary px-2 py-1.5">
            <div className="flex items-center gap-1 text-[0.62rem] tracking-wider text-muted-foreground uppercase">
                {icon}
                {label}
            </div>
            <div className="text-[0.95rem] font-bold">{children}</div>
        </div>
    );
}
