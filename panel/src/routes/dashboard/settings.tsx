import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent, useEffect, useState } from "react";
import { ApiError, type AppSettings, api } from "@/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Frame } from "@/components/xp/frame";
import { AdminOnly } from "./-admin";

export const Route = createFileRoute("/dashboard/settings")({
    component: () => (
        <AdminOnly>
            <Settings />
        </AdminOnly>
    ),
});

function Settings() {
    const [settings, setSettings] = useState<AppSettings | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        api<AppSettings>("/settings")
            .then(setSettings)
            .catch((err) =>
                setError(
                    err instanceof ApiError
                        ? err.message
                        : "Failed to load settings",
                ),
            );
    }, []);

    async function onSubmit(e: FormEvent) {
        if (!settings) return;
        e.preventDefault();
        setBusy(true);
        setError(null);
        setSaved(false);

        try {
            const next = await api<AppSettings>("/settings", {
                method: "PATCH",
                body: JSON.stringify({
                    signupEnabled: settings.signupEnabled,
                }),
            });
            setSettings(next);
            setSaved(true);
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to save");
        } finally {
            setBusy(false);
        }
    }

    return (
        <Frame title="settings" focus className="mx-auto w-full max-w-xl">
            {!settings ? (
                error ? (
                    <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                        {error}
                    </p>
                ) : (
                    <p className="text-xs text-muted-foreground">loading...</p>
                )
            ) : (
                <form className="grid gap-4" onSubmit={onSubmit}>
                    <div className="flex items-start justify-between gap-4 rounded-sm border bg-secondary/40 px-3 py-3">
                        <div className="grid gap-1">
                            <Label
                                htmlFor="signup-enabled"
                                className="text-xs font-medium text-foreground"
                            >
                                open sign-up enabled
                            </Label>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                                Direct sign-up on auth.zar.mx only. App sign-up
                                is governed per app in the apps tab.
                            </p>
                        </div>
                        <Switch
                            id="signup-enabled"
                            checked={settings.signupEnabled}
                            onCheckedChange={(checked) =>
                                setSettings({
                                    ...settings,
                                    signupEnabled: checked,
                                })
                            }
                        />
                    </div>

                    {error && (
                        <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                            {error}
                        </p>
                    )}
                    {saved && (
                        <p className="rounded-sm border border-ok/50 bg-ok/10 px-3 py-2 text-xs text-ok">
                            Settings saved.
                        </p>
                    )}

                    <div>
                        <Button type="submit" disabled={busy}>
                            {busy ? "saving..." : "save settings"}
                        </Button>
                    </div>
                </form>
            )}
        </Frame>
    );
}
