import { randomBytes } from "node:crypto";
import { BadRequestException, Injectable } from "@nestjs/common";
import { asLocale, type Locale } from "@/common/locale";
import { CredentialsService } from "@/credentials/credentials.service";
import { EmailService } from "@/email/email.service";
import { renderActionEmail } from "@/email/email-template";
import { env } from "@/env";
import { PrismaService } from "@/prisma/prisma.service";
import { RedisService } from "@/redis/redis.service";
import { UsersService } from "@/users/users.service";
import { VerificationInput } from "./interfaces/verification-input.interface";

/** App an invite was sent on behalf of; named in the email and offered after the password is set. */
export interface InviteApp {
    id: string;
    name: string;
    url: string | null;
}

export interface SetPasswordInput extends VerificationInput {
    app?: InviteApp;
}

/** Stored under the token in Redis. Legacy values are the bare user id. */
interface TokenPayload {
    userId: string;
    appId?: string;
}

const SET_PASSWORD_TTL_SECONDS = 60 * 60 * 24; // 24 hours

const TEMPLATES: Record<
    Locale,
    {
        action: string;
        actionText: string;
        link: string;
        fallback: string;
        expires: string;
        invite: {
            subject: string;
            title: string;
            intro: string;
            ignore: string;
        };
        reset: {
            subject: string;
            title: string;
            intro: string;
            ignore: string;
        };
        /** Invite sent because an admin granted an app to a new email. */
        appInvite: {
            subject: (app: string) => string;
            title: (app: string) => string;
            intro: (app: string) => string;
            after: (app: string, url: string) => string;
        };
    }
> = {
    en: {
        action: "Set your password using the button below:",
        actionText: "Set your password by visiting this link:",
        link: "set password",
        fallback: "or open this link directly:",
        expires: "This link expires in 24 hours.",
        invite: {
            subject: "Set your Zar password",
            title: "set your password",
            intro: "You have been invited to Zar.",
            ignore: "If you were not expecting this invitation, you can ignore this message.",
        },
        reset: {
            subject: "Reset your Zar password",
            title: "reset your password",
            intro: "We received a request to reset your Zar password.",
            ignore: "If you did not request this change, you can ignore this message; your current password will keep working.",
        },
        appInvite: {
            subject: (app) => `You have been given access to ${app}`,
            title: (app) => `access to ${app}`,
            intro: (app) =>
                `You have been given access to ${app}, which signs in with a Zar account. Set a password to activate yours.`,
            after: (app, url) =>
                `Once your password is set, open ${app} at ${url} and sign in with this email.`,
        },
    },
    es: {
        action: "Establece tu contraseña con el siguiente botón:",
        actionText: "Establece tu contraseña visitando este enlace:",
        link: "establecer contraseña",
        fallback: "o abre este enlace directamente:",
        expires: "Este enlace caduca en 24 horas.",
        invite: {
            subject: "Establece tu contraseña de Zar",
            title: "establece tu contraseña",
            intro: "Has sido invitado a Zar.",
            ignore: "Si no esperabas esta invitación, puedes ignorar este mensaje.",
        },
        reset: {
            subject: "Restablece tu contraseña de Zar",
            title: "restablece tu contraseña",
            intro: "Recibimos una solicitud para restablecer tu contraseña de Zar.",
            ignore: "Si no solicitaste este cambio, puedes ignorar este mensaje; tu contraseña actual seguirá funcionando.",
        },
        appInvite: {
            subject: (app) => `Te dieron acceso a ${app}`,
            title: (app) => `acceso a ${app}`,
            intro: (app) =>
                `Te dieron acceso a ${app}, que inicia sesión con una cuenta de Zar. Establece una contraseña para activar la tuya.`,
            after: (app, url) =>
                `Cuando tu contraseña esté lista, abre ${app} en ${url} e inicia sesión con este correo.`,
        },
    },
};

@Injectable()
export class SetPasswordService {
    constructor(
        private readonly redis: RedisService,
        private readonly email: EmailService,
        private readonly users: UsersService,
        private readonly credentials: CredentialsService,
        private readonly prisma: PrismaService,
    ) {}

    private tokenKey(token: string): string {
        return `set-password:${token}`;
    }

    private generateToken(): string {
        return randomBytes(32).toString("base64url");
    }

    private template(
        kind: "invite" | "reset",
        locale: Locale,
        app?: InviteApp,
    ) {
        const t = TEMPLATES[locale][kind];
        const common = TEMPLATES[locale];

        // An app invite reuses the invite template with the app named in the
        // subject and intro, plus a pointer to the app once the password is set.
        const subject =
            kind === "invite" && app
                ? common.appInvite.subject(app.name)
                : t.subject;
        const title =
            kind === "invite" && app
                ? common.appInvite.title(app.name)
                : t.title;
        const intro =
            kind === "invite" && app
                ? common.appInvite.intro(app.name)
                : t.intro;
        const after =
            kind === "invite" && app?.url
                ? common.appInvite.after(app.name, app.url)
                : null;

        function html(url: string) {
            return renderActionEmail({
                path: kind === "reset" ? "reset" : "invite",
                title,
                intro,
                actionHint: common.action,
                actionLabel: common.link,
                actionUrl: url,
                after,
                fallbackLabel: common.fallback,
                note: `${common.expires} ${t.ignore}`,
            });
        }

        function text(url: string) {
            return [
                intro,
                "",
                common.actionText,
                url,
                ...(after ? ["", after] : []),
                "",
                `${common.expires} ${t.ignore}`,
            ].join("\n");
        }

        return { subject, html, text };
    }

    public async issue(
        { userId, email, locale, app }: SetPasswordInput,
        kind: "invite" | "reset" = "invite",
    ): Promise<void> {
        const token = this.generateToken();
        const payload: TokenPayload = { userId, appId: app?.id };

        await this.redis.client.setex(
            this.tokenKey(token),
            SET_PASSWORD_TTL_SECONDS,
            JSON.stringify(payload),
        );

        const url = `${env.APP_URL}/auth/set-password?token=${token}`;
        const template = this.template(kind, asLocale(locale), app);

        await this.email.send({
            to: email,
            subject: template.subject,
            html: template.html(url),
            text: template.text(url),
        });
    }

    /**
     * Like issue(), but sends at most once per cooldown window per user.
     * Atomic (SET NX), so concurrent callers and restart loops cannot
     * double-send. Returns whether an email was actually sent.
     */
    public async issueOncePer(
        input: SetPasswordInput,
        kind: "invite" | "reset",
        cooldownSeconds: number,
    ): Promise<boolean> {
        // Keyed per kind: the 24h invite cooldown (startup loops) must not
        // block an on-demand reset via /auth/recover-password.
        const acquired = await this.redis.client.set(
            `set-password-cooldown:${kind}:${input.userId}`,
            "1",
            "EX",
            cooldownSeconds,
            "NX",
        );
        if (acquired !== "OK") return false;

        await this.issue(input, kind);
        return true;
    }

    private parsePayload(raw: string): TokenPayload {
        try {
            const parsed = JSON.parse(raw) as unknown;
            if (
                parsed &&
                typeof parsed === "object" &&
                typeof (parsed as TokenPayload).userId === "string"
            )
                return parsed as TokenPayload;
        } catch {
            // Legacy token issued before payloads were JSON: a bare user id.
        }
        return { userId: raw };
    }

    /**
     * Sets the password and marks the email verified. When the link came from
     * an app invite, returns the app too so the panel can offer a way in.
     */
    public async setPassword(token: string, password: string) {
        // GETDEL guarantees the token is single-use even under concurrent hits.
        const raw = await this.redis.client.getdel(this.tokenKey(token));

        if (!raw)
            throw new BadRequestException(
                "The set-password link is invalid or has expired",
            );

        const { userId, appId } = this.parsePayload(raw);

        // set (upsert), not create: the same flow serves first-time invites
        // and password resets for users who already have a password.
        await this.credentials.passwords.set({ userId, password });

        const user = await this.users.update({
            id: userId,
            data: { emailVerifiedAt: new Date() },
        });

        const app = appId
            ? await this.prisma.client.app.findFirst({
                  where: { id: appId, revokedAt: null },
                  select: { id: true, name: true, url: true },
              })
            : null;

        return { user, app };
    }
}
