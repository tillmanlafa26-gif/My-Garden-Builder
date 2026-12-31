const ALLOWED_ORIGINS = new Set([
    "https://localhost",
    "http://localhost",
    "capacitor://localhost",
    "ionic://localhost",
    "https://my-garden-builder.vercel.app"
]);

function isAllowedOrigin(origin) {
    if (!origin) {
        return false;
    }

    if (ALLOWED_ORIGINS.has(origin)) {
        return true;
    }

    try {
        const url = new URL(origin);
        return (
            url.protocol === "https:" &&
            url.hostname.endsWith(".vercel.app") &&
            url.hostname.includes("my-garden-builder")
        );
    } catch {
        return false;
    }
}

export function applyCors(request, response) {
    const origin = request.headers?.origin || request.headers?.Origin;

    if (!isAllowedOrigin(origin)) {
        return false;
    }

    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Vary", "Origin");
    response.setHeader(
        "Access-Control-Allow-Headers",
        "Authorization, Content-Type, Accept"
    );
    response.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, OPTIONS"
    );
    response.setHeader("Access-Control-Max-Age", "86400");
    return true;
}

export function withCors(handler) {
    return async function corsHandler(request, response) {
        applyCors(request, response);

        if (request.method === "OPTIONS") {
            response.statusCode = 204;
            if (typeof response.end === "function") {
                response.end();
            }
            return;
        }

        return handler(request, response);
    };
}
