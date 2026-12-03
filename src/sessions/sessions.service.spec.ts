import type { RedisService } from "@/redis/redis.service";
import { SessionsService } from "./sessions.service";

jest.mock("@/env", () => ({ env: { SESSION_TTL_SECONDS: 600 } }));

// Minimal ioredis stand-in: a Map store plus a chainable multi().
function fakeRedis() {
    const store = new Map<string, string>();
    const sets = new Map<string, Set<string>>();
    const ttl = new Map<string, number>();
    const ops: string[] = [];

    const commands = {
        setex: async (k: string, t: number, v: string) => {
            ops.push(`setex ${k}`);
            store.set(k, v);
            ttl.set(k, t);
        },
        set: async (
            k: string,
            v: string,
            _ex: string,
            t: number,
            mode?: string,
        ) => {
            ops.push(`set ${k} ${mode ?? ""}`.trim());
            if (mode === "XX" && !store.has(k)) return null;
            store.set(k, v);
            ttl.set(k, t);
            return "OK";
        },
        get: async (k: string) => store.get(k) ?? null,
        mget: async (...keys: string[]) =>
            keys.map((k) => store.get(k) ?? null),
        del: async (...keys: string[]) => {
            ops.push(`del ${keys.join(",")}`);
            for (const k of keys) {
                store.delete(k);
                sets.delete(k);
            }
        },
        sadd: async (k: string, m: string) => {
            ops.push(`sadd ${k}`);
            if (!sets.has(k)) sets.set(k, new Set());
            sets.get(k)?.add(m);
        },
        srem: async (k: string, ...ms: string[]) => {
            for (const m of ms) sets.get(k)?.delete(m);
        },
        smembers: async (k: string) => [...(sets.get(k) ?? [])],
        expire: async (k: string, t: number) => {
            ops.push(`expire ${k}`);
            ttl.set(k, t);
        },
    };

    const multi = () => {
        const queue: (() => Promise<unknown>)[] = [];
        const chain: Record<string, unknown> = {
            exec: async () => {
                const out: [null, unknown][] = [];
                for (const fn of queue) out.push([null, await fn()]);
                return out;
            },
        };
        for (const [name, fn] of Object.entries(commands)) {
            chain[name] = (...args: unknown[]) => {
                queue.push(() =>
                    (fn as (...a: unknown[]) => Promise<unknown>)(...args),
                );
                return chain;
            };
        }
        return chain;
    };

    return { client: { ...commands, multi }, store, sets, ttl, ops };
}

describe("SessionsService", () => {
    let redis: ReturnType<typeof fakeRedis>;
    let service: SessionsService;

    beforeEach(() => {
        redis = fakeRedis();
        service = new SessionsService(redis as unknown as RedisService);
    });

    it("creates a session and tracks it in an expiring per-user set", async () => {
        const id = await service.create({ userId: "u1" });

        expect(await service.find(id)).toMatchObject({ userId: "u1" });
        expect(redis.sets.get("user-sessions:u1")).toEqual(new Set([id]));
        expect(redis.ttl.get("user-sessions:u1")).toBe(600);
        expect(redis.ttl.get(`session:${id}`)).toBe(600);
    });

    it("touch refreshes an existing session and the user set", async () => {
        const id = await service.create({ userId: "u1" });
        const session = await service.find(id);
        if (!session) throw new Error("session missing");
        redis.ttl.clear();

        await service.touch(id, session);

        expect(redis.ttl.get(`session:${id}`)).toBe(600);
        expect(redis.ttl.get("user-sessions:u1")).toBe(600);
    });

    it("touch never recreates a destroyed session", async () => {
        const id = await service.create({ userId: "u1" });
        const session = await service.find(id);
        if (!session) throw new Error("session missing");

        await service.destroy(id);
        await service.touch(id, session);

        expect(await service.find(id)).toBeNull();
        expect(redis.ops).toContain(`set session:${id} XX`);
    });

    it("destroy removes the session and its set membership", async () => {
        const a = await service.create({ userId: "u1" });
        const b = await service.create({ userId: "u1" });

        await service.destroy(a);

        expect(await service.find(a)).toBeNull();
        expect(await service.find(b)).not.toBeNull();
        expect(redis.sets.get("user-sessions:u1")).toEqual(new Set([b]));
    });

    it("destroyAll drops every session and the set, even when empty", async () => {
        const a = await service.create({ userId: "u1" });
        const b = await service.create({ userId: "u1" });
        const other = await service.create({ userId: "u2" });

        await service.destroyAll("u1");
        expect(await service.find(a)).toBeNull();
        expect(await service.find(b)).toBeNull();
        expect(redis.sets.has("user-sessions:u1")).toBe(false);
        expect(await service.find(other)).not.toBeNull();

        await expect(service.destroyAll("nobody")).resolves.toBeUndefined();
    });

    it("lists live sessions with their metadata, pruning lapsed ids", async () => {
        const a = await service.create({
            userId: "u1",
            ip: "203.0.113.9",
            userAgent: "Firefox",
        });
        const b = await service.create({ userId: "u1", via: "zar.software" });
        // Simulate b lapsing by TTL: the key is gone, the set still has it.
        redis.store.delete(`session:${b}`);

        const list = await service.list("u1");
        expect(list).toHaveLength(1);
        expect(list[0]).toMatchObject({
            ref: service.ref(a),
            ip: "203.0.113.9",
            userAgent: "Firefox",
        });
        expect(list[0].ref).not.toContain(a);
        expect(list[0].expiresAt).toBe(list[0].lastSeenAt + 600_000);
        expect(redis.sets.get("user-sessions:u1")?.has(b)).toBe(false);
    });

    it("destroyByRef revokes exactly the matching session", async () => {
        const a = await service.create({ userId: "u1" });
        const b = await service.create({ userId: "u1" });

        await expect(service.destroyByRef("u1", service.ref(a))).resolves.toBe(
            true,
        );
        expect(await service.find(a)).toBeNull();
        expect(await service.find(b)).not.toBeNull();
        await expect(service.destroyByRef("u1", "nope")).resolves.toBe(false);
        // Refs are scoped to the user: another user's ref does not match.
        await expect(service.destroyByRef("u2", service.ref(b))).resolves.toBe(
            false,
        );
    });
});
