import { useEffect, useState } from "react";
import { api, type OauthClient } from "@/api";

/**
 * When sign-in was reached from the consent screen (`redirect` is a
 * panel-internal /authorize?... URL), resolves the app behind it so the
 * page can offer "create account" for public apps. Null otherwise, and on
 * any error: sign-in itself never depends on this.
 */
export function useAuthorizeClient(redirect: string | undefined) {
    const [client, setClient] = useState<OauthClient | null>(null);

    const params = authorizeParams(redirect);
    const clientId = params?.client_id;
    const redirectUri = params?.redirect_uri;

    useEffect(() => {
        if (!clientId || !redirectUri) {
            setClient(null);
            return;
        }
        let cancelled = false;
        const q = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
        });
        api<OauthClient>(`/app/authorize-check?${q}`)
            .then((c) => {
                if (!cancelled) setClient(c);
            })
            .catch(() => {
                if (!cancelled) setClient(null);
            });
        return () => {
            cancelled = true;
        };
    }, [clientId, redirectUri]);

    return client;
}

/** client_id + redirect_uri out of a panel-internal /authorize URL, or null. */
export function authorizeParams(
    redirect: string | undefined,
): { client_id: string; redirect_uri: string } | null {
    if (!redirect?.startsWith("/authorize?")) return null;
    const q = new URLSearchParams(redirect.slice("/authorize?".length));
    const client_id = q.get("client_id");
    const redirect_uri = q.get("redirect_uri");
    return client_id && redirect_uri ? { client_id, redirect_uri } : null;
}
