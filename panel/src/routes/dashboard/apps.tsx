import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, type AppAccess, api, type ZarApp } from "@/api";
import { KeyReveal } from "@/components/dialog/key-reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ask } from "@/components/xp/confirm";
import { Field, Pick } from "@/components/xp/field";
import { FormSheet } from "@/components/xp/form-sheet";
import { Frame } from "@/components/xp/frame";
import { AdminOnly } from "./-admin";

interface AppsSearch {
    /** App id whose access panel is open; survives reloads and links. */
    app?: string;
}

export const Route = createFileRoute("/dashboard/apps")({
    validateSearch: (s: Record<string, unknown>): AppsSearch => ({
        app: typeof s.app === "string" ? s.app : undefined,
    }),
    component: () => (
        <AdminOnly>
            <Apps />
        </AdminOnly>
    ),
});

function Apps() {
    const [apps, setApps] = useState<ZarApp[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [createOpen, setCreateOpen] = useState(false);
    // Key returned by create/regenerate: shown exactly once.
    const [freshKey, setFreshKey] = useState<{
        appName: string;
        key: string;
    } | null>(null);
    const { app: selectedId } = Route.useSearch();
    const navigate = Route.useNavigate();
    const selected = apps?.find((a) => a.id === selectedId) ?? null;
    const setSelected = (app: ZarApp | null) =>
        void navigate({ search: { app: app?.id }, replace: true });

    const load = useCallback(async () => {
        try {
            setApps(await api<ZarApp[]>("/apps"));
        } catch (err) {
            setError(
                err instanceof ApiError ? err.message : "Failed to load apps",
            );
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function act(run: () => Promise<unknown>) {
        setError(null);
        try {
            await run();
            await load();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Action failed");
        }
    }

    async function regenerateKey(app: ZarApp) {
        const ok = await ask({
            title: `issue a new key for ${app.name}?`,
            description:
                "The current key stops working immediately; the app's backend must be updated with the new one.",
            action: "new key",
            danger: true,
        });
        if (!ok) return;

        await act(async () => {
            const data = await api<{ app: ZarApp; key: string }>(
                `/apps/${app.id}/key`,
                { method: "POST" },
            );
            setFreshKey({ appName: data.app.name, key: data.key });
        });
    }

    async function revokeApp(app: ZarApp) {
        const ok = await ask({
            title: `revoke ${app.name}?`,
            description:
                "Its key stops authenticating and its origin leaves the CORS allow-list. Issuing a new key re-enables it.",
            action: "revoke",
            danger: true,
        });
        if (!ok) return;

        await act(() => api(`/apps/${app.id}/revoke`, { method: "POST" }));
    }

    return (
        <div className="grid grid-cols-1 gap-6">
            {freshKey && (
                <KeyReveal
                    appName={freshKey.appName}
                    secret={freshKey.key}
                    onDone={() => setFreshKey(null)}
                />
            )}

            <FormSheet
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                title="register app"
                description="Register a downstream app to issue an X-App-Key and configure OAuth redirects."
            >
                <CreateAppForm
                    onCreated={(appName, key) => {
                        setCreateOpen(false);
                        setFreshKey({ appName, key });
                        void load();
                    }}
                    onError={setError}
                />
            </FormSheet>

            <Frame title="apps" focus={!selected}>
                <div className="grid gap-3">
                    {error && (
                        <p className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-xs text-danger">
                            {error}
                        </p>
                    )}

                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground">
                            {apps ? `${apps.length} registered` : "loading..."}
                        </p>
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => setCreateOpen(true)}
                        >
                            <Plus className="size-3.5" />
                            new app
                        </Button>
                    </div>

                    {apps && (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                                <thead>
                                    <tr className="border-b text-left text-[0.7rem] text-muted-foreground">
                                        <th className="py-2 pr-4 font-normal">
                                            name
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            url
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            visibility
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            key
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            grants
                                        </th>
                                        <th className="py-2 font-normal" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {apps.map((app) => {
                                        const isSelected =
                                            selected?.id === app.id;
                                        return (
                                            <tr
                                                key={app.id}
                                                className="border-b border-border/60 last:border-b-0"
                                            >
                                                <td className="py-2.5 pr-4 font-medium">
                                                    {app.name}
                                                </td>
                                                <td className="py-2.5 pr-4 text-muted-foreground">
                                                    {app.url ?? "-"}
                                                </td>
                                                <td className="py-2.5 pr-4">
                                                    {app.revokedAt ? (
                                                        <Badge variant="destructive">
                                                            revoked
                                                        </Badge>
                                                    ) : app.public ? (
                                                        <Badge variant="default">
                                                            public
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline">
                                                            private
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="py-2.5 pr-4">
                                                    <Badge
                                                        variant={
                                                            app.confidential
                                                                ? "secondary"
                                                                : "outline"
                                                        }
                                                        title={
                                                            app.confidential
                                                                ? "server-side: forwarded visitor headers are trusted"
                                                                : "shipped to clients: forwarded visitor headers are ignored"
                                                        }
                                                    >
                                                        {app.confidential
                                                            ? "server-side"
                                                            : "in bundle"}
                                                    </Badge>
                                                </td>
                                                <td className="py-2.5 pr-4 tabular-nums">
                                                    {app._count?.accesses ?? 0}
                                                </td>
                                                <td className="py-2.5 text-right">
                                                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                                                        <Button
                                                            type="button"
                                                            variant={
                                                                isSelected
                                                                    ? "secondary"
                                                                    : "outline"
                                                            }
                                                            size="xs"
                                                            onClick={() =>
                                                                setSelected(
                                                                    isSelected
                                                                        ? null
                                                                        : app,
                                                                )
                                                            }
                                                        >
                                                            {isSelected
                                                                ? "close"
                                                                : "access"}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="xs"
                                                            onClick={() =>
                                                                act(() =>
                                                                    api(
                                                                        `/apps/${app.id}`,
                                                                        {
                                                                            method: "PATCH",
                                                                            body: JSON.stringify(
                                                                                {
                                                                                    public:
                                                                                        !app.public,
                                                                                },
                                                                            ),
                                                                        },
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            make{" "}
                                                            {app.public
                                                                ? "private"
                                                                : "public"}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="xs"
                                                            onClick={() =>
                                                                act(() =>
                                                                    api(
                                                                        `/apps/${app.id}`,
                                                                        {
                                                                            method: "PATCH",
                                                                            body: JSON.stringify(
                                                                                {
                                                                                    confidential:
                                                                                        !app.confidential,
                                                                                },
                                                                            ),
                                                                        },
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            {app.confidential
                                                                ? "key in bundle"
                                                                : "key server-side"}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="xs"
                                                            onClick={() =>
                                                                regenerateKey(
                                                                    app,
                                                                )
                                                            }
                                                        >
                                                            new key
                                                        </Button>
                                                        {!app.revokedAt && (
                                                            <Button
                                                                type="button"
                                                                variant="destructive"
                                                                size="xs"
                                                                onClick={() =>
                                                                    revokeApp(
                                                                        app,
                                                                    )
                                                                }
                                                            >
                                                                revoke
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </Frame>

            {selected && (
                <AccessPanel
                    key={selected.id}
                    app={selected}
                    onChanged={load}
                    onError={setError}
                />
            )}
        </div>
    );
}

function CreateAppForm({
    onCreated,
    onError,
}: {
    onCreated: (appName: string, key: string) => void;
    onError: (message: string) => void;
}) {
    const [name, setName] = useState("");
    const [url, setUrl] = useState("");
    const [isPublic, setIsPublic] = useState(false);
    const [confidential, setConfidential] = useState(true);
    const [busy, setBusy] = useState(false);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setBusy(true);

        try {
            const data = await api<{ app: ZarApp; key: string }>("/apps", {
                method: "POST",
                body: JSON.stringify({
                    name,
                    url: url || undefined,
                    public: isPublic,
                    confidential,
                }),
            });
            setName("");
            setUrl("");
            setIsPublic(false);
            setConfidential(true);
            onCreated(data.app.name, data.key);
        } catch (err) {
            onError(
                err instanceof ApiError ? err.message : "Failed to create app",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <form className="grid gap-4" onSubmit={onSubmit}>
            <Field label="app name">
                {(id) => (
                    <Input
                        id={id}
                        placeholder="my app"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                )}
            </Field>

            <Field label="app url (optional)">
                {(id) => (
                    <Input
                        id={id}
                        placeholder="https://app.zar.mx"
                        type="url"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                    />
                )}
            </Field>

            <div className="flex items-center justify-between gap-3 rounded-sm border bg-secondary/40 px-3 py-2.5">
                <div className="grid gap-0.5">
                    <Label htmlFor="create-public" className="text-xs">
                        public app
                    </Label>
                    <span className="text-[0.7rem] text-muted-foreground">
                        Any zar account can sign in without an access grant.
                    </span>
                </div>
                <Switch
                    id="create-public"
                    checked={isPublic}
                    onCheckedChange={setIsPublic}
                />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-sm border bg-secondary/40 px-3 py-2.5">
                <div className="grid gap-0.5">
                    <Label htmlFor="create-confidential" className="text-xs">
                        server-side key
                    </Label>
                    <span className="text-[0.7rem] text-muted-foreground">
                        Key stays on a server; trust forwarded visitor headers.
                    </span>
                </div>
                <Switch
                    id="create-confidential"
                    checked={confidential}
                    onCheckedChange={setConfidential}
                />
            </div>

            <Button type="submit" disabled={busy} className="w-full">
                {busy ? "creating..." : "create app"}
            </Button>
        </form>
    );
}

function AccessPanel({
    app,
    onChanged,
    onError,
}: {
    app: ZarApp;
    onChanged: () => Promise<void>;
    onError: (message: string) => void;
}) {
    const [accesses, setAccesses] = useState<AppAccess[] | null>(null);
    const [email, setEmail] = useState("");
    // "auto" maps to undefined (the admin's own locale on the server).
    const [lang, setLang] = useState<"auto" | "en" | "es">("auto");
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setAccesses(await api<AppAccess[]>(`/apps/${app.id}/access`));
        } catch (err) {
            onError(
                err instanceof ApiError
                    ? err.message
                    : "Failed to load access grants",
            );
        }
    }, [app.id, onError]);

    useEffect(() => {
        void load();
    }, [load]);

    async function grant(e: FormEvent) {
        e.preventDefault();
        setBusy(true);

        try {
            const granted = await api<AppAccess & { invited: boolean }>(
                `/apps/${app.id}/access`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        email,
                        lang: lang === "auto" ? undefined : lang,
                    }),
                },
            );
            setNotice(
                granted.invited
                    ? `invite sent to ${email}`
                    : `access granted to ${email}`,
            );
            setEmail("");
            await load();
            await onChanged();
        } catch (err) {
            onError(err instanceof ApiError ? err.message : "Failed to grant");
        } finally {
            setBusy(false);
        }
    }

    async function resend(access: AppAccess) {
        const who = access.user?.email ?? access.email;
        try {
            const { sent } = await api<{ sent: boolean }>(
                `/apps/${app.id}/access/${access.id}/invite`,
                { method: "POST", body: JSON.stringify({}) },
            );
            setNotice(
                sent
                    ? `invite sent to ${who}`
                    : `an invite went to ${who} in the last 24h; try again later`,
            );
            await load();
        } catch (err) {
            onError(
                err instanceof ApiError ? err.message : "Failed to send invite",
            );
        }
    }

    async function revoke(access: AppAccess) {
        const ok = await ask({
            title: `revoke access for ${access.user?.email ?? access.email}?`,
            description: app.public
                ? "The app is public, so this only matters if it goes private."
                : "They can no longer obtain tokens for this app.",
            action: "revoke",
            danger: true,
        });
        if (!ok) return;

        try {
            await api(`/apps/${app.id}/access/${access.id}`, {
                method: "DELETE",
            });
            await load();
            await onChanged();
        } catch (err) {
            onError(err instanceof ApiError ? err.message : "Failed to revoke");
        }
    }

    return (
        <div className="grid grid-cols-1 gap-6">
            <Frame title={`oauth redirects: ${app.name}`}>
                <RedirectUris
                    app={app}
                    onChanged={onChanged}
                    onError={onError}
                />
            </Frame>

            <Frame title={`access: ${app.name}`} focus>
                <div className="grid gap-4">
                    <p className="text-xs text-muted-foreground">
                        A new email gets an account and an invite to set a
                        password; the email names {app.name}.
                        {app.public &&
                            " This app is public, so grants only matter if it goes private."}
                    </p>

                    <form
                        className="flex flex-col gap-2 sm:flex-row sm:items-end"
                        onSubmit={grant}
                    >
                        <div className="flex-1">
                            <Field label="email to grant">
                                {(id) => (
                                    <Input
                                        id={id}
                                        placeholder="user@domain.tld"
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) =>
                                            setEmail(e.target.value)
                                        }
                                    />
                                )}
                            </Field>
                        </div>
                        <div className="sm:w-40">
                            <Field label="invite language">
                                {(id) => (
                                    <Pick
                                        id={id}
                                        value={lang}
                                        onChange={(v) =>
                                            setLang(v as "auto" | "en" | "es")
                                        }
                                        options={[
                                            { value: "auto", label: "mine" },
                                            { value: "en", label: "english" },
                                            { value: "es", label: "spanish" },
                                        ]}
                                    />
                                )}
                            </Field>
                        </div>
                        <Button type="submit" disabled={busy}>
                            grant
                        </Button>
                    </form>

                    {notice && (
                        <p className="rounded-sm border border-ok/50 bg-ok/10 px-3 py-2 text-xs text-ok">
                            {notice}
                        </p>
                    )}

                    {accesses === null ? (
                        <p className="text-xs text-muted-foreground">
                            loading...
                        </p>
                    ) : accesses.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                            no grants yet
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                                <thead>
                                    <tr className="border-b text-left text-[0.7rem] text-muted-foreground">
                                        <th className="py-2 pr-4 font-normal">
                                            who
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            kind
                                        </th>
                                        <th className="py-2 pr-4 font-normal">
                                            granted
                                        </th>
                                        <th className="py-2 font-normal" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {accesses.map((access) => (
                                        <tr
                                            key={access.id}
                                            className="border-b border-border/60 last:border-b-0"
                                        >
                                            <td className="py-2.5 pr-4">
                                                {access.user?.email ??
                                                    access.email}
                                            </td>
                                            <td className="py-2.5 pr-4">
                                                {access.user?.passwordSet ? (
                                                    <Badge variant="default">
                                                        user
                                                    </Badge>
                                                ) : access.user ? (
                                                    <Badge
                                                        variant="outline"
                                                        title="account created, password not set yet"
                                                    >
                                                        invited
                                                    </Badge>
                                                ) : (
                                                    <Badge
                                                        variant="outline"
                                                        title="pre-authorized before invites existed; resend creates the account"
                                                    >
                                                        pending sign-up
                                                    </Badge>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-muted-foreground">
                                                {new Date(
                                                    access.createdAt,
                                                ).toLocaleDateString()}
                                            </td>
                                            <td className="py-2.5 text-right">
                                                <div className="inline-flex flex-wrap justify-end gap-1.5">
                                                    {!access.user
                                                        ?.passwordSet && (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="xs"
                                                            onClick={() =>
                                                                resend(access)
                                                            }
                                                        >
                                                            resend invite
                                                        </Button>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        variant="destructive"
                                                        size="xs"
                                                        onClick={() =>
                                                            revoke(access)
                                                        }
                                                    >
                                                        revoke
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </Frame>
        </div>
    );
}

/** OAuth (PKCE) callback URIs, one per line; exact match on the server. */
function RedirectUris({
    app,
    onChanged,
    onError,
}: {
    app: ZarApp;
    onChanged: () => Promise<void>;
    onError: (message: string) => void;
}) {
    const [text, setText] = useState(app.redirectUris.join("\n"));
    const [busy, setBusy] = useState(false);
    const dirty = text.trim() !== app.redirectUris.join("\n");

    async function save(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        try {
            await api(`/apps/${app.id}`, {
                method: "PATCH",
                body: JSON.stringify({
                    redirectUris: text
                        .split("\n")
                        .map((l) => l.trim())
                        .filter(Boolean),
                }),
            });
            await onChanged();
        } catch (err) {
            onError(
                err instanceof ApiError
                    ? err.message
                    : "Failed to save redirect URIs",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <form className="grid gap-3" onSubmit={save}>
            <Field
                label="oauth redirect uris"
                hint="One per line; https or custom scheme, exact match on the server."
            >
                {(id) => (
                    <textarea
                        id={id}
                        rows={3}
                        placeholder={
                            "https://app.domain.tld/auth/callback\nxp24://auth/callback"
                        }
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        className="w-full rounded-none border border-input bg-transparent px-2.5 py-2 text-xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50"
                    />
                )}
            </Field>
            <div>
                <Button type="submit" size="sm" disabled={busy || !dirty}>
                    {busy ? "saving..." : "save redirect uris"}
                </Button>
            </div>
        </form>
    );
}
