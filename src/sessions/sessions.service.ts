import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { env } from "@/env";
import { RedisService } from "@/redis/redis.service";
import { CreateSessionProps } from "./interfaces/create.interface";
import { SessionData, SessionSummary } from "./interfaces/session.interface";

@Injectable()
export class SessionsService {
    constructor(private readonly redis: RedisService) {}

    private sessionKey(sessionId: string): string {
        return `session:${sessionId}`;
    }

    private userKey(userId: string): string {
        return `user-sessions:${userId}`;
    }

    private generateId(): string {
        return randomBytes(32).toString("base64url");
    }

    /** Public handle for a session: enough to pick it, useless to present it. */
    public ref(sessionId: string): string {
        return createHash("sha256")
            .update(sessionId)
            .digest("base64url")
            .slice(0, 16);
    }

    public async create(props: CreateSessionProps): Promise<string> {
        const id = this.generateId();
        const now = Date.now();
        const session: SessionData = {
            userId: props.userId,
            createdAt: now,
            lastSeenAt: now,
            ip: props.ip,
            userAgent: props.userAgent,
            via: props.via,
        };

        await this.redis.client
            .multi()
            .setex(
                this.sessionKey(id),
                env.SESSION_TTL_SECONDS,
                JSON.stringify(session),
            )
            .sadd(this.userKey(props.userId), id)
            // The set only needs to outlive its newest session; without an
            // expiry it would grow forever as sessions lapse by TTL.
            .expire(this.userKey(props.userId), env.SESSION_TTL_SECONDS)
            .exec();

        return id;
    }

    public async find(sessionId: string): Promise<SessionData | null> {
        const raw = await this.redis.client.get(this.sessionKey(sessionId));
        if (!raw) return null;
        return JSON.parse(raw) as SessionData;
    }

    public async touch(sessionId: string, session: SessionData): Promise<void> {
        session.lastSeenAt = Date.now();
        // XX: only refresh a session that still exists, so a touch racing a
        // destroy cannot bring the session back.
        await this.redis.client
            .multi()
            .set(
                this.sessionKey(sessionId),
                JSON.stringify(session),
                "EX",
                env.SESSION_TTL_SECONDS,
                "XX",
            )
            .expire(this.userKey(session.userId), env.SESSION_TTL_SECONDS)
            .exec();
    }

    public async destroy(sessionId: string): Promise<void> {
        const session = await this.find(sessionId);
        await this.redis.client.del(this.sessionKey(sessionId));
        if (session) {
            await this.redis.client.srem(
                this.userKey(session.userId),
                sessionId,
            );
        }
    }

    /** Live sessions of a user, newest first. Prunes lapsed ids from the set. */
    public async list(userId: string): Promise<SessionSummary[]> {
        const ids = await this.redis.client.smembers(this.userKey(userId));
        if (ids.length === 0) return [];

        const raws = await this.redis.client.mget(
            ...ids.map((id) => this.sessionKey(id)),
        );
        const stale: string[] = [];
        const sessions: SessionSummary[] = [];

        ids.forEach((id, i) => {
            const raw = raws[i];
            if (!raw) {
                stale.push(id);
                return;
            }
            const data = JSON.parse(raw) as SessionData;
            sessions.push({
                ref: this.ref(id),
                createdAt: data.createdAt,
                lastSeenAt: data.lastSeenAt,
                expiresAt: data.lastSeenAt + env.SESSION_TTL_SECONDS * 1000,
                ip: data.ip,
                userAgent: data.userAgent,
                via: data.via,
            });
        });

        if (stale.length > 0)
            await this.redis.client.srem(this.userKey(userId), ...stale);

        return sessions.sort((a, b) => b.lastSeenAt - a.lastSeenAt);
    }

    /** Destroys one of a user's sessions by its ref. False when not found. */
    public async destroyByRef(userId: string, ref: string): Promise<boolean> {
        const ids = await this.redis.client.smembers(this.userKey(userId));
        const id = ids.find((candidate) => this.ref(candidate) === ref);
        if (!id) return false;
        await this.destroy(id);
        return true;
    }

    public async destroyAll(userId: string): Promise<void> {
        const ids = await this.redis.client.smembers(this.userKey(userId));
        const keys = ids.map((id) => this.sessionKey(id));
        // Always drop the set too, even when empty or stale.
        await this.redis.client.del(...keys, this.userKey(userId));
    }
}
