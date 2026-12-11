import { ForbiddenException } from "@nestjs/common";
import type { App } from "@/prisma/generated/client";
import { AppsService } from "./apps.service";

jest.mock("@/env", () => ({ env: {} }));

const app = (overrides: Partial<App> = {}): App =>
    ({
        id: "app-1",
        name: "demo",
        url: "https://demo.test",
        public: false,
        revokedAt: null,
        ...overrides,
    }) as App;

function build() {
    const tx = { appAccess: { create: jest.fn(), update: jest.fn() } };
    const prisma = {
        client: {
            app: { findUnique: jest.fn(async () => app()) },
            user: { findUnique: jest.fn() },
            appAccess: { findUnique: jest.fn() },
            $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) =>
                fn(tx),
            ),
        },
        catchKnownErrors: () => (e: unknown) => {
            throw e;
        },
    };
    const users = { create: jest.fn(), find: jest.fn() };
    const setPassword = { issueOncePer: jest.fn(async () => true) };

    const service = new AppsService(
        prisma as never,
        {} as never,
        users as never,
        {} as never,
        setPassword as never,
    );

    return { service, prisma, tx, users, setPassword };
}

const accessRow = (user: {
    id: string;
    email: string;
    authCredentials: { id: string }[];
}) => ({
    id: "acc-1",
    appId: "app-1",
    userId: user.id,
    email: null,
    grantedBy: "admin",
    createdAt: new Date(),
    user,
});

describe("AppsService.grant", () => {
    it("creates a passwordless user, binds the grant and sends an app invite", async () => {
        const { service, prisma, tx, users, setPassword } = build();
        prisma.client.user.findUnique.mockResolvedValue(null);
        users.create.mockResolvedValue({
            id: "u-new",
            email: "new@domain.tld",
            locale: "es",
        });
        tx.appAccess.create.mockResolvedValue(
            accessRow({
                id: "u-new",
                email: "new@domain.tld",
                authCredentials: [],
            }),
        );

        const result = await service.grant(
            "app-1",
            "New@Domain.tld",
            "admin",
            "es",
        );

        expect(users.create).toHaveBeenCalledWith(
            { email: "new@domain.tld", locale: "es" },
            tx,
        );
        expect(tx.appAccess.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: { appId: "app-1", userId: "u-new", grantedBy: "admin" },
            }),
        );
        expect(setPassword.issueOncePer).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "u-new",
                locale: "es",
                app: { id: "app-1", name: "demo", url: "https://demo.test" },
            }),
            "invite",
            expect.any(Number),
        );
        expect(result).toMatchObject({
            invited: true,
            user: { id: "u-new", passwordSet: false },
        });
    });

    it("binds an existing user with a password without inviting", async () => {
        const { service, tx, prisma, users, setPassword } = build();
        prisma.client.user.findUnique.mockResolvedValue({
            id: "u-1",
            email: "old@domain.tld",
        });
        tx.appAccess.create.mockResolvedValue(
            accessRow({
                id: "u-1",
                email: "old@domain.tld",
                authCredentials: [{ id: "cred" }],
            }),
        );

        const result = await service.grant("app-1", "old@domain.tld", "admin");

        expect(users.create).not.toHaveBeenCalled();
        expect(setPassword.issueOncePer).not.toHaveBeenCalled();
        expect(result).toMatchObject({
            invited: false,
            user: { passwordSet: true },
        });
    });
});

describe("AppsService.invite", () => {
    it("refuses when the user already has a password", async () => {
        const { service, prisma } = build();
        prisma.client.appAccess.findUnique.mockResolvedValue(
            accessRow({
                id: "u-1",
                email: "old@domain.tld",
                authCredentials: [{ id: "cred" }],
            }),
        );

        await expect(service.invite("app-1", "acc-1")).rejects.toBeInstanceOf(
            ForbiddenException,
        );
    });

    it("reports a swallowed send inside the cooldown", async () => {
        const { service, prisma, users, setPassword } = build();
        prisma.client.appAccess.findUnique.mockResolvedValue(
            accessRow({
                id: "u-1",
                email: "new@domain.tld",
                authCredentials: [],
            }),
        );
        users.find.mockResolvedValue({
            id: "u-1",
            email: "new@domain.tld",
            locale: "en",
        });
        setPassword.issueOncePer.mockResolvedValue(false);

        await expect(service.invite("app-1", "acc-1")).resolves.toEqual({
            user: expect.objectContaining({ id: "u-1" }),
            sent: false,
        });
    });

    it("creates the user for a legacy email-only grant before inviting", async () => {
        const { service, prisma, tx, users, setPassword } = build();
        prisma.client.appAccess.findUnique.mockResolvedValue({
            ...accessRow({ id: "", email: "", authCredentials: [] }),
            userId: null,
            email: "legacy@domain.tld",
            user: null,
        });
        users.create.mockResolvedValue({
            id: "u-legacy",
            email: "legacy@domain.tld",
            locale: "en",
        });

        const result = await service.invite("app-1", "acc-1", "en");

        expect(tx.appAccess.update).toHaveBeenCalledWith(
            expect.objectContaining({
                data: { userId: "u-legacy", email: null },
            }),
        );
        expect(setPassword.issueOncePer).toHaveBeenCalled();
        expect(result.sent).toBe(true);
    });
});
