import { Injectable, Logger } from "@nestjs/common";
import { env } from "@/env";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

interface SiteverifyResponse {
    success: boolean;
    "error-codes"?: string[];
    hostname?: string;
}

/**
 * Server-side check of Cloudflare Turnstile tokens. Tokens are single-use
 * and expire after a few minutes; a bot that never ran the widget has none.
 * Disabled (always passes) when TURNSTILE_SECRET is not configured.
 */
@Injectable()
export class TurnstileService {
    private readonly logger = new Logger(TurnstileService.name);

    public get enabled(): boolean {
        return env.TURNSTILE_SECRET !== undefined;
    }

    public async verify(
        token: string | undefined,
        ip?: string,
    ): Promise<boolean> {
        if (!this.enabled) return true;
        if (!token) return false;

        const body = new URLSearchParams({
            secret: env.TURNSTILE_SECRET as string,
            response: token,
        });
        if (ip) body.set("remoteip", ip);

        try {
            const res = await fetch(SITEVERIFY, {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body,
                signal: AbortSignal.timeout(5000),
            });
            const data = (await res.json()) as SiteverifyResponse;
            if (!data.success) {
                this.logger.warn(
                    `Turnstile rejected token: ${(data["error-codes"] ?? []).join(", ") || "unknown"}`,
                );
            }
            return data.success === true;
        } catch (error) {
            // Fail closed: a bot should not get through because Cloudflare
            // was slow. Humans can simply retry.
            this.logger.error("Turnstile siteverify unreachable", error);
            return false;
        }
    }
}
