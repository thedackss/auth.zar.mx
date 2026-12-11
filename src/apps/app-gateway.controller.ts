import {
    Body,
    Controller,
    ForbiddenException,
    Get,
    HttpCode,
    HttpException,
    HttpStatus,
    Post,
    Query,
    Req,
    Res,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AuditService } from "@/audit/audit.service";
import { requestMeta } from "@/audit/request-meta";
import { Authenticated } from "@/auth/decorators/authenticated.decorator";
import { SignUpDto } from "@/auth/dto/sign-up.dto";
import { EmailVerificationService } from "@/auth/email-verification.service";
import { TokenService } from "@/auth/token.service";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import type { App, User } from "@/prisma/generated/client";
import { setSessionCookie } from "@/sessions/session-cookie";
import { SessionsService } from "@/sessions/sessions.service";
import { AppsService } from "./apps.service";
import {
    AppAuthenticated,
    CurrentApp,
} from "./decorators/app-authenticated.decorator";
import { RedirectCheckDto } from "./dto/redirect-check.dto";

/**
 * Server-to-server endpoints for registered apps (X-App-Key). Public apps
 * may register anyone; private apps only pre-authorized emails. The token
 * exchange is app-scoped: private apps require an access grant, and the
 * issued JWT carries the app id as its audience.
 */
@ApiTags("app")
@Controller("app")
export class AppGatewayController {
    constructor(
        private readonly apps: AppsService,
        private readonly verification: EmailVerificationService,
        private readonly tokens: TokenService,
        private readonly audit: AuditService,
        private readonly sessions: SessionsService,
    ) {}

    /**
     * May the panel send a user back to this URL after sign-in? Only origins
     * of registered, non-revoked apps qualify, so `?redirect=` on the panel
     * can never act as an open redirector. Same trust set as dynamic CORS.
     */
    @Get("redirect-check")
    @Throttle({ default: { limit: 30, ttl: 60_000 } })
    public async redirectCheck(@Query() query: RedirectCheckDto) {
        let allowed = false;
        try {
            allowed = await this.apps.isAllowedOrigin(
                new URL(query.url).origin,
            );
        } catch {
            // Unparseable: stays false.
        }

        return {
            data: { allowed },
            message: allowed
                ? "Redirect target is a registered app"
                : "Redirect target is not a registered app",
        };
    }

    @Post("sign-up")
    @AppAuthenticated()
    @Throttle({ default: { limit: 20, ttl: 60_000 } })
    @HttpCode(HttpStatus.CREATED)
    public async signUp(
        @CurrentApp() app: App,
        @Body() body: SignUpDto,
        @Req() req: Request,
        @Res({ passthrough: true }) res: Response,
    ) {
        let user: User;
        try {
            user = await this.apps.register(app, body);
        } catch (error) {
            await this.audit.record({
                type: "SIGN_UP_FAILURE",
                email: body.email,
                metadata: {
                    appId: app.id,
                    appName: app.name,
                    reason:
                        error instanceof HttpException
                            ? error.message
                            : "error",
                },
                ...requestMeta(req),
            });
            throw error;
        }

        await this.verification.issue({
            userId: user.id,
            email: user.email,
            locale: user.locale,
        });

        // Same as direct sign-up: the new user is signed in, so the app does
        // not have to replay the password through /sign-in.
        const sessionId = await this.sessions.create({
            userId: user.id,
            via: app.name,
            ...requestMeta(req),
        });
        setSessionCookie(res, sessionId);

        await this.audit.record({
            type: "SIGN_UP",
            userId: user.id,
            email: user.email,
            metadata: { appId: app.id, appName: app.name },
            ...requestMeta(req),
        });

        return {
            data: user,
            message: `User (${user.email}) created successfully. A verification email has been sent.`,
        };
    }

    @Post("token")
    @AppAuthenticated()
    @Authenticated()
    @HttpCode(HttpStatus.OK)
    public async token(
        @CurrentApp() app: App,
        @CurrentUser() user: User,
        @Req() req: Request,
    ) {
        // Private-app grants are keyed by email, so the email must be proven:
        // otherwise anyone could sign up with a pre-authorized address (or
        // pre-register it on auth.zar.mx) and inherit the grant.
        if (!app.public && !user.emailVerifiedAt) {
            throw new ForbiddenException(
                "Verify your email address before accessing this app",
            );
        }

        if (!(await this.apps.hasAccess(app, user.id))) {
            await this.audit.record({
                type: "APP_TOKEN_DENIED",
                userId: user.id,
                email: user.email,
                metadata: { appId: app.id, appName: app.name },
                ...requestMeta(req),
            });

            throw new ForbiddenException(
                "This account does not have access to this app",
            );
        }

        const data = this.tokens.sign(user, app);

        // Successes are recorded too: without them there is no way to tell
        // whether a registered app is still in use.
        await this.audit.record({
            type: "APP_TOKEN_ISSUED",
            userId: user.id,
            email: user.email,
            metadata: { appId: app.id, appName: app.name },
            ...requestMeta(req),
        });

        return { data, message: "Access token issued successfully" };
    }
}
