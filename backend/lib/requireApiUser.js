import { createClient } from "@supabase/supabase-js";

import { isAtLeast18 } from "../../shared/ageGate.js";
import {
    QUOTA_RULES,
    checkIpRateLimit,
    checkUserRateLimit,
    readBearerToken
} from "./rateLimit.js";

function supabaseServerConfig() {
    const url = process.env.VITE_SUPABASE_URL?.trim() || "";
    const key =
        process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
        process.env.VITE_SUPABASE_ANON_KEY?.trim() ||
        "";

    if (!url || !key) {
        return null;
    }

    return { url, key };
}

function deny(response, status, payload, retryAfter) {
    if (retryAfter) {
        response.setHeader("Retry-After", String(retryAfter));
    }

    response.status(status).json(payload);

    return null;
}

export async function requireApiUser(request, response, routeName) {
    const ipLimit = checkIpRateLimit(request);

    if (ipLimit) {
        return deny(
            response,
            429,
            {
                error: "Too many requests. Please wait a moment and try again."
            },
            ipLimit.retryAfter
        );
    }

    const token = readBearerToken(request);

    if (!token) {
        return deny(response, 401, {
            error: "Sign in to use this feature."
        });
    }

    const config = supabaseServerConfig();

    if (!config) {
        return deny(response, 503, {
            error: "Sign-in is not configured on the server yet."
        });
    }

    const supabase = createClient(config.url, config.key, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        },
        global: {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    });

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
        return deny(response, 401, {
            error: "Sign in to use this feature."
        });
    }

    const burst = checkUserRateLimit(data.user.id, routeName);

    if (burst) {
        return deny(
            response,
            429,
            {
                error: "Too many requests. Please wait a moment and try again."
            },
            burst.retryAfter
        );
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("date_of_birth")
        .eq("id", data.user.id)
        .maybeSingle();

    if (profileError) {
        console.error(
            "Could not read the profile age check:",
            profileError.message
        );

        return deny(response, 503, {
            error: "Could not confirm your account. Apply the latest Supabase migrations, then try again."
        });
    }

    if (!isAtLeast18(profile?.date_of_birth)) {
        return deny(response, 403, {
            error: "My Garden Builder is for people 18 and older."
        });
    }

    const quota = QUOTA_RULES[routeName] || QUOTA_RULES.plants;
    const { data: allowed, error: quotaError } = await supabase.rpc(
        "consume_api_quota",
        {
            route_name: routeName,
            max_hits: quota.maxHits,
            window_seconds: quota.windowSeconds
        }
    );

    if (quotaError) {
        console.error("API quota check failed:", quotaError.message);

        return deny(response, 503, {
            error: "API protection is not ready. Apply the latest Supabase migrations, then try again."
        });
    }

    if (!allowed) {
        return deny(
            response,
            429,
            {
                error: "You have reached the request limit for now. Please try again later."
            },
            quota.windowSeconds
        );
    }

    return data.user;
}
