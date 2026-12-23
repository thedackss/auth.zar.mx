import { useSyncExternalStore } from "react";

/**
 * Dark or light theme: one data-theme attribute on <html>, cached in
 * localStorage once the user toggles it. Until then, prefers-color-scheme
 * decides. Cut down from ~/dev/playbook/terminal-ui/kit/src/lib/appearance.ts
 * because Zar Auth uses the fixed zar yellow accent.
 */
export type Theme = "dark" | "light";

export const STORAGE_KEY = "auth.zar.mx.theme";

const BACKGROUNDS: Record<Theme, string> = {
    dark: "#000000",
    light: "#f5f6f8",
};

const listeners = new Set<() => void>();
const emit = () => {
    for (const l of listeners) l();
};

export function systemTheme(): Theme {
    return window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
}

export function savedTheme(): Theme | null {
    try {
        const value = localStorage.getItem(STORAGE_KEY);
        return value === "dark" || value === "light" ? value : null;
    } catch {
        return null;
    }
}

export function currentTheme(): Theme {
    return document.documentElement.dataset.theme === "light"
        ? "light"
        : "dark";
}

export function applyTheme(theme: Theme, save = true) {
    document.documentElement.dataset.theme = theme;
    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", BACKGROUNDS[theme]);
    if (save) {
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch {
            // Storage can be unavailable; the choice lasts this page only.
        }
    }
    emit();
}

export function initTheme() {
    applyTheme(savedTheme() ?? systemTheme(), false);
}

export function toggleTheme() {
    applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
}

export function useTheme(): Theme {
    return useSyncExternalStore((listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    }, currentTheme);
}
