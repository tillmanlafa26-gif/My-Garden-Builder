import { useEffect, useRef, useState } from "react";
import PasswordField from "../components/PasswordField.jsx";
import { getRecoveryAuth, isPasswordResetEnabled } from "../lib/supabaseClient.js";
import {
    MIN_RECOVERY_PASSWORD_LENGTH, RECOVERY_PATH, SIGN_IN_URL,
    requestPasswordReset, validateResetPassword, verifyRecoveryCode
} from "../services/accountRecovery.js";
import "../components/CloudAccountPanel.css";
import "./AccountRecovery.css";

function RequestReset({ emailHelp }) {
    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        if (busy || !email.trim()) return;
        setBusy(true);
        setMessage("");
        try {
            setMessage(await requestPasswordReset(getRecoveryAuth(), email, window.location.origin));
        } catch {
            setMessage("Account recovery is unavailable in this browser. Allow site storage and try again.");
        } finally {
            setBusy(false);
        }
    }

    if (emailHelp) {
        return <>
            <h1>Find your sign-in email</h1>
            <p>My Garden Builder uses your email to sign in. Your public display name isn't a username.</p>
            <ol>
                <li>If you're still signed in on another device, open Settings → Account &amp; Cloud Sync to see your email.</li>
                <li>Check your password manager for a saved My Garden Builder sign-in, or search your inboxes for the account confirmation email.</li>
            </ol>
            <p>For your privacy, the app can't look up an email by display name or send a reset link to another address.</p>
            {isPasswordResetEnabled && <a href={RECOVERY_PATH}>I found my email and need to reset my password</a>}
        </>;
    }

    return <>
        <h1>Reset your password</h1>
        <p>Enter the email you use to sign in to My Garden Builder.</p>
        {isPasswordResetEnabled ? <form className="cloud-account-form" onSubmit={handleSubmit}>
            <label>
                <span>Sign-in email</span>
                <input type="email" autoComplete="username" maxLength={254} required
                    value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <button className="app-settings-cancel-button" type="submit" disabled={busy}>
                {busy ? "Requesting…" : "Send reset link"}
            </button>
            <p role="status">{message}</p>
        </form> : <p role="status">Password reset by email is not available yet.</p>}
        <a href={`${RECOVERY_PATH}?help=email`}>Forgot your sign-in email?</a>
    </>;
}

function SetPassword({ callback }) {
    const [stage, setStage] = useState(callback.code ? "checking" : "invalid");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const attempt = useRef(null);
    const updatePassword = useRef(null);

    useEffect(() => {
        if (!callback.code) return;
        let current = true;
        attempt.current ??= Promise.resolve().then(() =>
            verifyRecoveryCode(getRecoveryAuth(), callback)
        ).catch(() => null);
        attempt.current.then((update) => {
            if (current) {
                updatePassword.current = update;
                setStage(update ? "ready" : "invalid");
            }
        });
        return () => { current = false; };
    }, [callback]);

    async function handleSubmit(event) {
        event.preventDefault();
        if (busy || !updatePassword.current) return;
        const issue = validateResetPassword(password, confirm);
        setMessage(issue);
        if (issue) return;
        setBusy(true);
        try {
            await updatePassword.current(password);
            updatePassword.current = null;
            setPassword("");
            setConfirm("");
            setStage("done");
        } catch (error) {
            if (["session_not_found", "bad_jwt", "refresh_token_not_found"].includes(error?.code)) {
                updatePassword.current = null;
                setStage("invalid");
            } else {
                setMessage(error?.code === "same_password"
                    ? "Choose a password different from your previous one."
                    : error?.code === "weak_password"
                        ? "Choose a longer, stronger password and try again."
                        : "The password wasn’t saved. Try again or request a new link.");
            }
        } finally {
            setBusy(false);
        }
    }

    return <>
        <h1>{stage === "done" ? "Password updated" : "Set a new password"}</h1>
        {stage === "checking" && <p role="status">Checking your reset link…</p>}
        {stage === "invalid" && <>
            <p role="status">This link has expired, has already been used, or was opened in a different browser.</p>
            <a href={RECOVERY_PATH}>Request a new reset link</a>
        </>}
        {stage === "done" && <p role="status">You can sign in with your new password.</p>}
        {stage === "ready" && <form className="cloud-account-form" onSubmit={handleSubmit}>
            <p>Use at least {MIN_RECOVERY_PASSWORD_LENGTH} characters.</p>
            <PasswordField label="New password" value={password} onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password" minLength={MIN_RECOVERY_PASSWORD_LENGTH} required />
            <PasswordField label="Confirm new password" name="confirm-password" value={confirm} onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password" minLength={MIN_RECOVERY_PASSWORD_LENGTH} required />
            <button className="app-settings-cancel-button" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save new password"}
            </button>
            <p role="status">{message}</p>
        </form>}
    </>;
}

export default function AccountRecovery({ callback, emailHelp }) {
    return <main className="garden-account-recovery">
        <div className="garden-account-recovery-card">
            <a className="garden-account-recovery-brand" href="/">My Garden Builder</a>
            {callback && isPasswordResetEnabled
                ? <SetPassword callback={callback} />
                : <RequestReset emailHelp={emailHelp} />}
            <a href={SIGN_IN_URL}>Back to sign in</a>
        </div>
    </main>;
}
