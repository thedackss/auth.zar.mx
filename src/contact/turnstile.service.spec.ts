import { env } from "@/env";
import { TurnstileService } from "./turnstile.service";

jest.mock("@/env", () => ({ env: {} }));
const envMock = env as { TURNSTILE_SECRET?: string };

describe("TurnstileService", () => {
    const fetchMock = jest.fn();
    let service: TurnstileService;

    beforeEach(() => {
        envMock.TURNSTILE_SECRET = "secret";
        global.fetch = fetchMock as unknown as typeof fetch;
        fetchMock.mockReset();
        service = new TurnstileService();
    });

    it("passes everything when no secret is configured", async () => {
        envMock.TURNSTILE_SECRET = undefined;
        await expect(service.verify(undefined)).resolves.toBe(true);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("rejects a missing token without calling Cloudflare", async () => {
        await expect(service.verify(undefined, "203.0.113.9")).resolves.toBe(
            false,
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("posts secret, token and ip to siteverify", async () => {
        fetchMock.mockResolvedValue({ json: async () => ({ success: true }) });
        await expect(service.verify("tok", "203.0.113.9")).resolves.toBe(true);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toContain("turnstile/v0/siteverify");
        const body = init.body as URLSearchParams;
        expect(body.get("secret")).toBe("secret");
        expect(body.get("response")).toBe("tok");
        expect(body.get("remoteip")).toBe("203.0.113.9");
    });

    it("rejects when Cloudflare says no", async () => {
        fetchMock.mockResolvedValue({
            json: async () => ({
                success: false,
                "error-codes": ["timeout-or-duplicate"],
            }),
        });
        await expect(service.verify("tok")).resolves.toBe(false);
    });

    it("fails closed when siteverify is unreachable", async () => {
        fetchMock.mockRejectedValue(new Error("network"));
        await expect(service.verify("tok")).resolves.toBe(false);
    });
});
