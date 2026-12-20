import { validateResetPassword } from "./accountRecovery.js";

export function validatePasswordChange(current, password, confirm) {
    if (!current) return "Enter your current password.";
    if (password === current) return "Choose a password different from your current one.";
    return validateResetPassword(password, confirm);
}

export async function changeAccountPassword({
    accountAuth, createPasswordAuth, accountId, current, password, confirm
}) {
    const issue = validatePasswordChange(current, password, confirm);
    if (issue) throw new Error(issue);
    const { data, error } = await accountAuth.getUser();
    const user = data?.user;
    if (error || !accountId || user?.id !== accountId || !user.email) {
        throw new Error("Sign in again before changing your password.");
    }

    // Use a separate, ephemeral auth client so verifying this password never
    // replaces the device's signed-in session or leaves another saved login.
    const auth = createPasswordAuth();
    const result = await auth.signInWithPassword({ email: user.email, password: current });
    if (result.error) {
        const code = result.error.code;
        if (code === "invalid_credentials") throw new Error("The current password is incorrect.");
        if (code === "over_request_rate_limit" || result.error.status === 429) {
            throw new Error("Too many attempts. Wait a few minutes and try again.");
        }
        throw new Error("Couldn’t verify your current password. Try again.");
    }

    try {
        if (result.data?.user?.id !== accountId || !result.data?.session) {
            throw new Error("The sign-in did not match this account. Nothing was changed.");
        }
        const { data: latest, error: sessionError } = await accountAuth.getUser();
        if (sessionError || latest?.user?.id !== accountId) {
            throw new Error("Your signed-in account changed. Start again from Account Settings.");
        }
        const { error: updateError } = await auth.updateUser({
            password,
            current_password: current
        });
        if (updateError?.code === "weak_password") throw new Error("Choose a longer, stronger password.");
        if (updateError?.code === "same_password") throw new Error("Choose a different new password.");
        if (updateError) throw new Error("Couldn’t save the new password. Try again.");
    } finally {
        try { await auth.signOut({ scope: "local" }); } catch {
            // This isolated session is never persisted, even if sign-out fails.
        }
    }
}
