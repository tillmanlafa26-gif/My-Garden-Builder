import { createClient } from "@supabase/supabase-js";
import { createRecoveryStorage, isRecoveryPage } from "../services/accountRecovery.js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const hasSupabaseConfig = Boolean(
    supabaseUrl &&
    supabaseAnonKey
);

const recoveryEntry = typeof window !== "undefined" &&
    isRecoveryPage(window.location.pathname);
const supabase = hasSupabaseConfig && !recoveryEntry
    ? createClient(
        supabaseUrl,
        supabaseAnonKey,
        {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
            }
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
    if (!hasSupabaseConfig) throw new Error("Account recovery is not configured.");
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
