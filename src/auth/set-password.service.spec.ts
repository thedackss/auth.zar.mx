import { SetPasswordService } from "./set-password.service";

jest.mock("@/env", () => ({ env: { APP_URL: "https://auth.test" } }));

function build() {
    const store = new Map<string, string>();
    const redis = {
        client: {
            setex: jest.fn(async (k: string, _ttl: number, v: string) => {
                store.set(k, v);
            }),
            getdel: jest.fn(async (k: string) => {
                const v = store.get(k) ?? null;
                store.delete(k);
                return v;
            }),
            set: jest.fn(async () => "OK"),
        },
    };
    const email = { send: jest.fn() };
    const users = {
        update: jest.fn(async ({ id }: { id: string }) => ({
            id,
            email: "x@domain.tld",
        })),
    };
    const credentials = { passwords: { set: jest.fn() } };
    const prisma = {
        client: {
            app: {
                findFirst: jest.fn(async () => ({
                    id: "app-1",
                    name: "demo",
                    url: "https://demo.test",
                })),
            },
        },
    };
    const service = new SetPasswordService(
        redis as never,
        email as never,
        users as never,
        credentials as never,
        prisma as never,
    );
    return { service, store, redis, email, users, prisma };
}

function tokenFrom(url: string) {
    return new URL(url).searchParams.get("token") as string;
}

describe("SetPasswordService", () => {
    it("names the app in an invite and hands it back when the password is set", async () => {
        const { service, email, prisma } = build();

        await service.issue({
            userId: "u-1",
            email: "x@domain.tld",
            locale: "es",
            app: { id: "app-1", name: "demo", url: "https://demo.test" },
        });

        const sent = email.send.mock.calls[0][0];
        expect(sent.subject).toBe("Te dieron acceso a demo");
        expect(sent.text).toContain("https://demo.test");

        const result = await service.setPassword(
            tokenFrom(sent.text.match(/https:\S+/)?.[0] ?? ""),
            "Str0ng!pass",
        );

        expect(prisma.client.app.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: "app-1", revokedAt: null },
            }),
        );
        expect(result).toEqual({
            user: expect.objectContaining({ id: "u-1" }),
            app: { id: "app-1", name: "demo", url: "https://demo.test" },
        });
    });

    it("keeps plain reset emails and legacy bare-id tokens working", async () => {
        const { service, store, email, prisma } = build();

        await service.issue({ userId: "u-2", email: "x@domain.tld" }, "reset");
        expect(email.send.mock.calls[0][0].subject).toBe(
            "Reset your Zar password",
        );

        store.set("set-password:legacy", "u-legacy");
        const result = await service.setPassword("legacy", "Str0ng!pass");

        expect(prisma.client.app.findFirst).not.toHaveBeenCalled();
        expect(result).toEqual({
            user: expect.objectContaining({ id: "u-legacy" }),
            app: null,
        });
    });
});
