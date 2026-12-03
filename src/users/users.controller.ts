import {
    Body,
    Controller,
    Delete,
    ForbiddenException,
    Get,
    HttpCode,
    HttpStatus,
    NotFoundException,
    Param,
    Patch,
    Post,
    Req,
} from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { AuditService } from "@/audit/audit.service";
import { requestMeta } from "@/audit/request-meta";
import { RequirePermissions } from "@/auth/decorators/require-permissions.decorator";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { RefreshTokensService } from "@/oauth/refresh-tokens.service";
import type { User } from "@/prisma/generated/client";
import { SessionsService } from "@/sessions/sessions.service";
import { FindOneUserDto } from "./dto/find-one.dto";
import {
    SessionRefParamsDto,
    UserFamilyParamsDto,
} from "./dto/session-ref-params.dto";
import { UpdateUserRoleDto } from "./dto/update-role.dto";
import { UsersService } from "./users.service";

@ApiTags("users")
@ApiCookieAuth()
@Controller("users")
export class UsersController {
    constructor(
        private readonly users: UsersService,
        private readonly sessions: SessionsService,
        private readonly refreshTokens: RefreshTokensService,
        private readonly audit: AuditService,
    ) {}

    @Get()
    @RequirePermissions("users.read")
    public async findAll() {
        const data = await this.users.findAll();
        return { data, message: "Users retrieved successfully" };
    }

    @Get(":id")
    @RequirePermissions("users.read")
    public async findOne(@Param() { id }: FindOneUserDto) {
        const data = await this.users.check({ id });
        return {
            data,
            message: `User (${data.email}) retrieved successfully`,
        };
    }

    /**
     * Session monitor: the user's live browser sessions (Redis) and app
     * sign-ins (refresh token families). The admin's own current session is
     * flagged so the UI can warn before revoking it.
     */
    @Get(":id/sessions")
    @RequirePermissions("users.sessions.manage")
    public async sessionsOf(
        @Param() { id }: FindOneUserDto,
        @Req() req: Request,
    ) {
        const user = await this.users.check({ id });
        const [sessions, apps] = await Promise.all([
            this.sessions.list(id),
            this.refreshTokens.listForUser(id),
        ]);
        const currentRef = req.sessionId
            ? this.sessions.ref(req.sessionId)
            : null;

        return {
            data: {
                sessions: sessions.map((s) => ({
                    ...s,
                    current: s.ref === currentRef,
                })),
                apps,
            },
            message: `Sessions of ${user.email} retrieved successfully`,
        };
    }

    @Delete(":id/sessions/:ref")
    @RequirePermissions("users.sessions.manage")
    @HttpCode(HttpStatus.OK)
    public async revokeSession(
        @CurrentUser() currentUser: User,
        @Param() { id, ref }: SessionRefParamsDto,
        @Req() req: Request,
    ) {
        const user = await this.users.check({ id });
        if (!(await this.sessions.destroyByRef(id, ref)))
            throw new NotFoundException("Session not found");

        await this.audit.record({
            type: "SESSION_REVOKED",
            userId: id,
            email: user.email,
            actorId: currentUser.id,
            metadata: { ref },
            ...requestMeta(req),
        });

        return { data: null, message: "Session revoked" };
    }

    @Delete(":id/app-sessions/:familyId")
    @RequirePermissions("users.sessions.manage")
    @HttpCode(HttpStatus.OK)
    public async revokeAppSession(
        @CurrentUser() currentUser: User,
        @Param() { id, familyId }: UserFamilyParamsDto,
        @Req() req: Request,
    ) {
        const user = await this.users.check({ id });
        const family = await this.refreshTokens.familyBelongsTo(familyId, id);
        if (!family) throw new NotFoundException("App session not found");

        await this.refreshTokens.revokeFamily(familyId);
        await this.audit.record({
            type: "APP_TOKEN_REVOKED",
            userId: id,
            email: user.email,
            actorId: currentUser.id,
            metadata: { appId: family.appId, familyId, by: "admin" },
            ...requestMeta(req),
        });

        return { data: null, message: "App session revoked" };
    }

    @Patch(":id/role")
    @RequirePermissions("users.roles.assign")
    public async setRole(
        @CurrentUser() currentUser: User,
        @Param() { id }: FindOneUserDto,
        @Body() body: UpdateUserRoleDto,
        @Req() req: Request,
    ) {
        if (id === currentUser.id)
            throw new ForbiddenException("You cannot change your own role");

        const previous = await this.users.check({ id });
        const data = await this.users.update({
            id,
            data: { role: body.role },
        });

        await this.audit.record({
            type: "ROLE_CHANGED",
            userId: id,
            email: data.email,
            actorId: currentUser.id,
            metadata: { from: previous.role, to: body.role },
            ...requestMeta(req),
        });

        return {
            data,
            message: `User (${data.email}) role updated to ${data.role}`,
        };
    }

    @Post(":id/disable")
    @RequirePermissions("users.disable")
    @HttpCode(HttpStatus.OK)
    public async disable(
        @CurrentUser() currentUser: User,
        @Param() { id }: FindOneUserDto,
        @Req() req: Request,
    ) {
        if (id === currentUser.id)
            throw new ForbiddenException("You cannot disable your own account");

        const data = await this.users.update({
            id,
            data: { disabledAt: new Date() },
        });
        await this.sessions.destroyAll(id);
        await this.refreshTokens.revokeAll({ userId: id });

        await this.audit.record({
            type: "ACCOUNT_DISABLED",
            userId: id,
            email: data.email,
            actorId: currentUser.id,
            ...requestMeta(req),
        });

        return {
            data,
            message: `User (${data.email}) disabled and signed out everywhere`,
        };
    }

    @Post(":id/enable")
    @RequirePermissions("users.disable")
    @HttpCode(HttpStatus.OK)
    public async enable(
        @CurrentUser() currentUser: User,
        @Param() { id }: FindOneUserDto,
        @Req() req: Request,
    ) {
        const data = await this.users.update({
            id,
            data: { disabledAt: null },
        });

        await this.audit.record({
            type: "ACCOUNT_ENABLED",
            userId: id,
            email: data.email,
            actorId: currentUser.id,
            ...requestMeta(req),
        });

        return { data, message: `User (${data.email}) enabled` };
    }
}
