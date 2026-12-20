import { useId, useState } from "react";
import PasswordField from "./PasswordField";
import { createPasswordChangeAuth, getSupabase } from "../lib/supabaseClient";
import { MIN_RECOVERY_PASSWORD_LENGTH } from "../services/accountRecovery";
import { changeAccountPassword } from "../services/accountPassword";

function ChangePasswordForm({ accountId, onClose, onSuccess }) {
    const [current, setCurrent] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        try {
            await changeAccountPassword({
                accountAuth: getSupabase().auth,
                createPasswordAuth: createPasswordChangeAuth,
                accountId, current, password, confirm
            });
            onSuccess();
        } catch (issue) {
            setError(issue.message || "Couldn’t change the password.");
        } finally {
            setBusy(false);
        }
    }

    return <form className="cloud-account-form" onSubmit={submit}>
        <p>Type your current password and choose a new one with at least {MIN_RECOVERY_PASSWORD_LENGTH} characters.</p>
        <PasswordField label="Current password" name="current-password" value={current}
            onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" disabled={busy} required />
        <PasswordField label="New password" name="new-password" value={password}
            onChange={(event) => setPassword(event.target.value)} autoComplete="new-password"
            minLength={MIN_RECOVERY_PASSWORD_LENGTH} disabled={busy} required />
        <PasswordField label="Confirm new password" name="confirm-password" value={confirm}
            onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password"
            minLength={MIN_RECOVERY_PASSWORD_LENGTH} disabled={busy} required />
        <div className="app-settings-reset-actions">
            <button className="app-settings-cancel-button" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save new password"}
            </button>
            <button className="app-settings-cancel-button" type="button" onClick={onClose} disabled={busy}>
                Cancel
            </button>
        </div>
        {error && <p role="alert">{error}</p>}
    </form>;
}

export default function AccountPasswordSettings({ accountId }) {
    const [open, setOpen] = useState(false);
    const [changed, setChanged] = useState(false);
    const panelId = useId();
    return <section aria-label="Account password">
        <button className="app-settings-cancel-button" type="button" aria-expanded={open}
            aria-controls={panelId} onClick={() => { setChanged(false); setOpen(!open); }}>
            {open ? "Close password settings" : "Change password"}
        </button>
        <div id={panelId} hidden={!open}>
            {open && <ChangePasswordForm accountId={accountId} onClose={() => setOpen(false)}
                onSuccess={() => { setOpen(false); setChanged(true); }} />}
        </div>
        {changed && <p role="status">Password changed. Use the new password the next time you sign in.</p>}
    </section>;
}
