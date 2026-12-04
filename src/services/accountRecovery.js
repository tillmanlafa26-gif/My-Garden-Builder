export const RECOVERY_PATH = "/account/recovery";
export const RESET_PATH = "/account/reset-password";
export const SIGN_IN_URL = "/?account=signin";
export const MIN_RECOVERY_PASSWORD_LENGTH = 8;
export const RESET_REQUEST_MESSAGE = "If that email can receive a reset link, you'll get one shortly. Check your spam folder, and open the latest link in the same browser you used to request it.";

export function isRecoveryPage(pathname) {
    const path = pathname.replace(/\/+$/, "");
    return path === RECOVERY_PATH || path === RESET_PATH;
}

export function getResetCallback(url) {
    const params = url.searchParams;
    const code = params.get("code");
    const flowId = params.get("sb_flow_id") ?? undefined;
    return {
        code: params.getAll("code").length === 1 &&
            !params.has("error") && !params.has("error_code") && !url.hash &&
            params.getAll("sb_flow_id").length <= 1 && code?.length <= 2048
            ? code : null,
        flowId
    };
}

export function createRecoveryStorage(storage, key) {
    const memory = new Map();
    const isVerifier = (name) =>
        name.startsWith(`${key}-`) && name.endsWith("-code-verifier");
    return {
        getItem: (name) => isVerifier(name) ? storage.getItem(name) : memory.get(name) ?? null,
        setItem(name, value) {
            if (isVerifier(name)) storage.setItem(name, value);
            else memory.set(name, value);
        },
        removeItem(name) {
            if (isVerifier(name)) storage.removeItem(name);
            else memory.delete(name);
        }
    };
}

export async function requestPasswordReset(auth, email, origin) {
    // The message never distinguishes an existing account from an unknown one
    // or discloses provider errors that might depend on the account.
    try {
        await auth.resetPasswordForEmail(email.trim(), {
            redirectTo: new URL(RESET_PATH, origin).href
        });
    } catch {
        // A thrown request error gets the same non-enumerating response.
    }
    return RESET_REQUEST_MESSAGE;
}

export async function verifyRecoveryCode(auth, { code, flowId }) {
    if (!code) return null;
    try {
        const { data, error } = await auth.exchangeCodeForSession(
            code,
            flowId ? { flowId } : undefined
        );
        if (error || !data?.session) return null;
        if (data.redirectType !== "recovery") {
            await auth.signOut({ scope: "local" });
            return null;
        }
        return async (password) => {
            const { error: updateError } = await auth.updateUser({ password });
            if (updateError) throw updateError;
            try {
                await auth.signOut({ scope: "local" });
            } catch {
                // The isolated, memory-only session also disappears on navigation.
            }
        };
    } catch {
        return null;
    }
}

export function validateResetPassword(password, confirm) {
    if (password.length < MIN_RECOVERY_PASSWORD_LENGTH) {
        return `Use at least ${MIN_RECOVERY_PASSWORD_LENGTH} characters.`;
    }
    return password !== confirm ? "The passwords don't match." : "";
}
