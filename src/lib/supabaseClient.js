import { createClient } from "@supabase/supabase-js";
import { createRecoveryStorage, isRecoveryPage } from "../services/accountRecovery.js";
import { accountSessionOptions, isTemporaryAccountSession } from "../services/accountSessionMode.js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const hasSupabaseConfig = Boolean(
    supabaseUrl &&
    supabaseAnonKey
);

// Keep reset emails off until the production Auth mail sender is ready.
export const isPasswordResetEnabled = hasSupabaseConfig &&
    import.meta.env.VITE_ENABLE_PASSWORD_RESET === "true";

const recoveryEntry = typeof window !== "undefined" &&
    isRecoveryPage(window.location.pathname);
const accountSearch = typeof window === "undefined" ? "" : window.location.search;
export const temporaryAccountSession = !recoveryEntry && isTemporaryAccountSession(accountSearch);
const supabase = hasSupabaseConfig && !recoveryEntry
    ? createClient(
        supabaseUrl,
        supabaseAnonKey,
        {
            auth: accountSessionOptions(accountSearch)
        }
    )
    : null;

export function getSupabase() {
    if (!supabase) {
        throw new Error(
            "Cloud sync is not configured. Add VITE_SUPABASE_URL and " +
            "VITE_SUPABASE_PUBLISHABLE_KEY to the environment."
        );
    }

    return supabase;
}

export { supabase };

let recoveryAuth;

export function getRecoveryAuth() {
    if (!isPasswordResetEnabled) throw new Error("Password reset is not available.");
    const storageKey = "my-garden-builder-account-recovery-v1";
    recoveryAuth ??= createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
            storageKey,
            storage: createRecoveryStorage(window.localStorage, storageKey),
            persistSession: true,
            autoRefreshToken: false,
            detectSessionInUrl: false,
            flowType: "pkce"
        }
    }).auth;
    return recoveryAuth;
}


export function createPasswordChangeAuth() {
    if (!hasSupabaseConfig || recoveryEntry) throw new Error("Account settings are unavailable.");
    return createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
            storageKey: "my-garden-builder-password-change",
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
        }
    }).auth;
}
