import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleTheme, useTheme } from "@/lib/theme";

/** Current-state theme button: moon when dark, sun when light. */
export function ThemeToggle() {
    const theme = useTheme();
    const isDark = theme === "dark";

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={toggleTheme}
            aria-label={
                isDark ? "Switch to light theme" : "Switch to dark theme"
            }
            title={isDark ? "Switch to light theme" : "Switch to dark theme"}
        >
            {isDark ? (
                <Moon className="size-3.5" />
            ) : (
                <Sun className="size-3.5" />
            )}
        </Button>
    );
}
