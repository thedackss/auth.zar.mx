import { createHash, randomBytes } from "node:crypto";
import {
    ForbiddenException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { SetPasswordService } from "@/auth/set-password.service";
import type { Locale } from "@/common/locale";
import { CredentialsService } from "@/credentials/credentials.service";
import { RefreshTokensService } from "@/oauth/refresh-tokens.service";
import type { App, User } from "@/prisma/generated/client";
import type { PrismaTx } from "@/prisma/interfaces/transaction.interface";
import { PrismaService } from "@/prisma/prisma.service";
import { UsersService } from "@/users/users.service";

/** Invites are re-sent at most this often per user (panel "resend invite"). */
const INVITE_COOLDOWN_SECONDS = 60 * 60 * 24;

export interface RegisterProps {
    email: string;
    password: string;
    lang?: Locale;
}

// keyHash is a sha256 of the full key: keys are high-entropy random strings,
// so a fast hash is fine (unlike passwords) and allows unique-index lookup.
const KEY_PREFIX = "zak_";

export interface CreateAppProps {
    name: string;
    url?: string;
    public: boolean;
    confidential?: boolean;
    redirectUris?: string[];
}

export interface UpdateAppProps {
    name?: string;
    url?: string | null;
    public?: boolean;
    confidential?: boolean;
    redirectUris?: string[];
}

@Injectable()
export class AppsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly refreshTokens: RefreshTokensService,
        private readonly users: UsersService,
        private readonly credentials: CredentialsService,
        private readonly setPassword: SetPasswordService,
    ) {}

    // Never expose keyHash outside this service.
    private readonly publicFields = {
        id: true,
        name: true,
        url: true,
        public: true,
        confidential: true,
        redirectUris: true,
        createdAt: true,
        updatedAt: true,
        revokedAt: true,
    } as const;

    private hashKey(key: string): string {
        return createHash("sha256").update(key).digest("hex");
    }

    // Origins of registered (non-revoked) app urls, cached briefly so the
    // CORS callback does not hit the database on every request.
    private originsCache: { at: number; origins: Set<string> } | null = null;
    private static readonly ORIGINS_CACHE_TTL_MS = 60_000;

    public async isAllowedOrigin(origin: string): Promise<boolean> {
        const cache = this.originsCache;

        if (
            !cache ||
            Date.now() - cache.at > AppsService.ORIGINS_CACHE_TTL_MS
        ) {
            const apps = await this.prisma.client.app.findMany({
                where: { revokedAt: null, url: { not: null } },
                select: { url: true },
            });

            const origins = new Set<string>();
            for (const app of apps) {
                if (!app.url) continue;
                try {
                    origins.add(new URL(app.url).origin);
                } catch {
                    // Ignore malformed urls; they simply never match.
                }
            }

            this.originsCache = { at: Date.now(), origins };
        }

        return (this.originsCache as NonNullable<typeof cache>).origins.has(
            origin,
        );
    }

    private generateKey(): string {
        return `${KEY_PREFIX}${randomBytes(32).toString("hex")}`;
    }

    public findAll() {
        return this.prisma.client.app.findMany({
            select: {
                ...this.publicFields,
                _count: { select: { accesses: true } },
            },
            orderBy: { createdAt: "asc" },
        });
    }

    public async check(id: string): Promise<App> {
        const app = await this.prisma.client.app.findUnique({ where: { id } });
        if (!app) throw new NotFoundException("App not found");
        return app;
    }

    public async create(props: CreateAppProps) {
        const key = this.generateKey();

        const app = await this.prisma.client.app
            .create({
                data: {
                    name: props.name.trim(),
                    url: props.url,
                    public: props.public,
                    confidential: props.confidential ?? false,
                    redirectUris: props.redirectUris ?? [],
                    keyHash: this.hashKey(key),
                },
                select: this.publicFields,
            })
            .catch(
                this.prisma.catchKnownErrors({
                    P2002: "An app with the same name already exists",
                }),
            );

        this.originsCache = null;
        return { app, key };
    }

    public async update(id: string, data: UpdateAppProps) {
        await this.check(id);

        const updated = await this.prisma.client.app
            .update({ where: { id }, data, select: this.publicFields })
            .catch(
                this.prisma.catchKnownErrors({
                    P2002: "An app with the same name already exists",
                }),
            );
        this.originsCache = null;
        return updated;
    }

    public async regenerateKey(id: string) {
        await this.check(id);
        const key = this.generateKey();

        const app = await this.prisma.client.app.update({
            where: { id },
            data: { keyHash: this.hashKey(key), revokedAt: null },
            select: this.publicFields,
        });

        this.originsCache = null;
        return { app, key };
    }

    public async revoke(id: string) {
        await this.check(id);
        // Native/cross-site sign-ins die with the app.
        await this.refreshTokens.revokeAll({ appId: id });

        this.originsCache = null;
        return this.prisma.client.app.update({
            where: { id },
            data: { revokedAt: new Date() },
            select: this.publicFields,
        });
    }

    public async remove(id: string) {
        await this.check(id);
        await this.prisma.client.app.delete({ where: { id } });
        this.originsCache = null;
    }

    /** Resolves an app from its API key; null for unknown or revoked keys. */
    public async findByKey(key: string): Promise<App | null> {
        if (!key.startsWith(KEY_PREFIX)) return null;

        const app = await this.prisma.client.app.findUnique({
            where: { keyHash: this.hashKey(key) },
        });

        if (!app || app.revokedAt) return null;
        return app;
    }

    // ---- access grants -------------------------------------------------

    // Grant rows carry whether the user has finished setting up: an invited
    // user exists without a password until the invite link is used.
    private readonly accessInclude = {
        user: {
            select: {
                id: true,
                email: true,
                authCredentials: {
                    where: { provider: "password" },
                    select: { id: true },
                },
            },
        },
    } as const;

    private presentAccess<
        T extends {
            user: {
                id: string;
                email: string;
                authCredentials: { id: string }[];
            } | null;
        },
    >({ user, ...access }: T) {
        return {
            ...access,
            user: user
                ? {
                      id: user.id,
                      email: user.email,
                      passwordSet: user.authCredentials.length > 0,
                  }
                : null,
        };
    }

    public async listAccess(appId: string) {
        await this.check(appId);

        const rows = await this.prisma.client.appAccess.findMany({
            where: { appId },
            include: this.accessInclude,
            orderBy: { createdAt: "asc" },
        });

        return rows.map((row) => this.presentAccess(row));
    }

    /**
     * Grants an app to an email. An existing user is bound directly. A new
     * email gets a passwordless user created on the spot, bound to the grant,
     * and an invite to set a password (the email names the app). Returns
     * whether an invite went out.
     */
    public async grant(
        appId: string,
        email: string,
        grantedBy: string,
        lang?: Locale,
    ) {
        const app = await this.check(appId);
        const normalized = email.trim().toLowerCase();

        const existing = await this.prisma.client.user.findUnique({
            where: { email: normalized },
        });

        // Create user + grant atomically; the invite goes out only once both
        // exist, so a failed grant never leaves a stray user behind.
        const { access, user } = await this.prisma.client
            .$transaction(async (tx) => {
                const user =
                    existing ??
                    (await this.users.create(
                        { email: normalized, locale: lang },
                        tx,
                    ));
                const access = await tx.appAccess.create({
                    data: { appId, userId: user.id, grantedBy },
                    include: this.accessInclude,
                });
                return { access, user };
            })
            .catch(
                this.prisma.catchKnownErrors({
                    P2002: "That email already has access to this app",
                }),
            );

        // Also invites an existing user who never set a password (e.g. one
        // created by hand), since they cannot sign in otherwise.
        const invited = access.user?.authCredentials.length
            ? false
            : await this.sendInvite(app, user);

        return { ...this.presentAccess(access), invited };
    }

    private async sendInvite(app: App, user: User): Promise<boolean> {
        return this.setPassword.issueOncePer(
            {
                userId: user.id,
                email: user.email,
                locale: user.locale,
                app: { id: app.id, name: app.name, url: app.url },
            },
            "invite",
            INVITE_COOLDOWN_SECONDS,
        );
    }

    /**
     * Re-sends the invite for a grant whose user has no password yet. A legacy
     * email-only grant gets its user created and bound first. Returns the
     * user and whether an email was sent (false inside the cooldown).
     */
    public async invite(appId: string, accessId: string, lang?: Locale) {
        const app = await this.check(appId);
        const access = await this.prisma.client.appAccess.findUnique({
            where: { id: accessId },
            include: this.accessInclude,
        });
        if (!access || access.appId !== appId)
            throw new NotFoundException("Access grant not found");

        if (access.user?.authCredentials.length)
            throw new ForbiddenException(
                "That user already has a password; they can sign in or use forgot password",
            );

        let user: User;
        if (access.user) {
            user = (await this.users.find({ id: access.user.id })) as User;
        } else if (access.email) {
            const email = access.email;
            user = await this.prisma.client.$transaction(async (tx) => {
                const created = await this.users.create(
                    { email, locale: lang },
                    tx,
                );
                await this.consumeEmailGrant(appId, email, created.id, tx);
                return created;
            });
        } else {
            throw new NotFoundException("Access grant has no user or email");
        }

        const sent = await this.sendInvite(app, user);
        return { user, sent };
    }

    public async revokeAccess(appId: string, accessId: string) {
        const access = await this.prisma.client.appAccess.findUnique({
            where: { id: accessId },
        });
        if (!access || access.appId !== appId)
            throw new NotFoundException("Access grant not found");

        await this.prisma.client.appAccess.delete({ where: { id: accessId } });
        if (access.userId)
            await this.refreshTokens.revokeAll({
                appId,
                userId: access.userId,
            });
        return access;
    }

    /** May this existing user obtain a token for this app? */
    public async hasAccess(app: App, userId: string): Promise<boolean> {
        if (app.public) return true;

        const access = await this.prisma.client.appAccess.findUnique({
            where: { appId_userId: { appId: app.id, userId } },
        });

        return access !== null;
    }

    /** May this email register through this app? */
    public async hasEmailGrant(appId: string, email: string): Promise<boolean> {
        const access = await this.prisma.client.appAccess.findUnique({
            where: {
                appId_email: { appId, email: email.trim().toLowerCase() },
            },
        });

        return access !== null;
    }

    /**
     * Creates a user through an app: public apps register anyone, private
     * apps only emails that were pre-authorized before invites existed
     * (new grants create the user up front, see grant()).
     */
    public async register(app: App, body: RegisterProps): Promise<User> {
        if (!app.public && !(await this.hasEmailGrant(app.id, body.email))) {
            throw new ForbiddenException(
                "This app is private and that email has not been authorized to sign up",
            );
        }

        return this.prisma.client.$transaction(async (tx) => {
            const created = await this.users.create(
                { email: body.email, locale: body.lang },
                tx,
            );

            await this.credentials.passwords.create(
                { userId: created.id, password: body.password },
                tx,
            );

            if (!app.public) {
                await this.consumeEmailGrant(
                    app.id,
                    body.email,
                    created.id,
                    tx,
                );
            }

            return created;
        });
    }

    /** Converts an email pre-authorization into a user grant on sign-up. */
    public async consumeEmailGrant(
        appId: string,
        email: string,
        userId: string,
        tx?: PrismaTx,
    ) {
        const client = tx ?? this.prisma.client;

        await client.appAccess.update({
            where: {
                appId_email: { appId, email: email.trim().toLowerCase() },
            },
            data: { userId, email: null },
        });
    }
}
