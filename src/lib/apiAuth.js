import {
    getSupabase,
    hasSupabaseConfig
} from "./supabaseClient";

async function readAccessToken() {
    if (!hasSupabaseConfig) {
        return "";
    }

    try {
        const { data } = await getSupabase().auth.getSession();

        return data.session?.access_token || "";
    } catch {
        return "";
    }
}

export async function authHeaders(extra = {}) {
    const headers = { ...extra };
    const token = await readAccessToken();

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
}
