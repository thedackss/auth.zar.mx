import { useEffect, useState } from "react";

/**
 * Picks a table page size that fills the current viewport without vertical
 * scrolling (recomputes on resize/orientation change).
 */
export function usePageSize({
    rowHeight = 37,
    min = 5,
    max = 50,
    extraChrome = 0,
}: {
    rowHeight?: number;
    min?: number;
    max?: number;
    extraChrome?: number;
} = {}): number {
    const calc = () => {
        if (typeof window === "undefined") return 12;
        const mobile = window.innerWidth < 768;
        // Header + (mobile bottom tab bar) + main/frame padding + top & bottom pagers + thead.
        const chrome = (mobile ? 308 : 284) + extraChrome;
        const rows = Math.floor((window.innerHeight - chrome) / rowHeight);
        return Math.max(min, Math.min(max, rows));
    };

    const [size, setSize] = useState(calc);

    useEffect(() => {
        const onResize = () => setSize(calc());
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    });

    return size;
}
