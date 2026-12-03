// In-memory burst limit for one server process.
// Vercel runs many copies of a function, so this is only the fast local guard.
// The durable per-user cap is public.consume_api_quota in Supabase.

const buckets = new Map();

const RULES = {
    ip: { limit: 40, windowMs: 60 * 1000 },
    plants: { limit: 20, windowMs: 60 * 1000 },
    "garden-assistant": { limit: 6, windowMs: 60 * 1000 },
    "garden-vision": { limit: 4, windowMs: 60 * 1000 }
};

export const QUOTA_RULES = {
    plants: { maxHits: 60, windowSeconds: 10 * 60 },
    "garden-assistant": { maxHits: 12, windowSeconds: 10 * 60 },
    "garden-vision": { maxHits: 8, windowSeconds: 10 * 60 }
};

function consume(key, limit, windowMs, now = Date.now()) {
    const current = buckets.get(key);

    if (!current || current.resetAt <= now) {
        buckets.set(key, {
            count: 1,
            resetAt: now + windowMs
        });

        return null;
    }

    current.count += 1;

    if (current.count > limit) {
        return {
            retryAfter: Math.max(
                1,
                Math.ceil((current.resetAt - now) / 1000)
            )
        };
    }

    return null;
}

export function clientIp(request) {
    const forwarded = headerValue(request, "x-forwarded-for");

    if (forwarded) {
        return forwarded.split(",")[0].trim() || "unknown";
    }

    return request.socket?.remoteAddress || "local";
}

export function headerValue(request, name) {
    const headers = request?.headers || {};
    const value = headers[name] ?? headers[name.toLowerCase()] ?? "";

    if (Array.isArray(value)) {
        return String(value[0] || "");
    }

    return String(value || "");
}

export function readBearerToken(request) {
    const header = headerValue(request, "authorization");
    const match = header.match(/^Bearer\s+(\S+)$/i);

    return match ? match[1].trim() : "";
}

export function checkIpRateLimit(request, now) {
    const rule = RULES.ip;

    return consume(
        `ip:${clientIp(request)}`,
        rule.limit,
        rule.windowMs,
        now
    );
}

export function checkUserRateLimit(userId, routeName, now) {
    const rule = RULES[routeName] || RULES.plants;

    return consume(
        `user:${userId}:${routeName}`,
        rule.limit,
        rule.windowMs,
        now
    );
}

export function resetRateLimits() {
    buckets.clear();
}
