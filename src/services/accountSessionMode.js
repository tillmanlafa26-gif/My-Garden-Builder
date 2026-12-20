/** Keep the normal Supabase session unchanged; opt into an SDK memory-only session before sign-in. */
export function isTemporaryAccountSession(search = "") {
    return new URLSearchParams(search).get("session") === "temporary";
}

export function accountSessionOptions(search = "") {
    return {
        persistSession: !isTemporaryAccountSession(search),
        autoRefreshToken: true,
        detectSessionInUrl: true,
    };
}

export function accountSessionChoiceUrl(location, temporary) {
    const params = new URLSearchParams(location.search);
    params.set("account", "signin");
    if (temporary) params.set("session", "temporary");
    else params.delete("session");
    return `${location.pathname}?${params}${location.hash || ""}`;
}
