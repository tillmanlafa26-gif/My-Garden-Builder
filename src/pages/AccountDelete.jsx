import { useState } from "react";
import { Link } from "react-router";
import BottomNav from "../components/BottomNav";
import Icon from "../components/Icon";
import { deleteSignedInAccount } from "../services/accountDeletion";
import {
    ACCOUNT_DELETE_PATH,
    STORE_SUPPORT_EMAIL,
    STORE_WEB_ORIGIN
} from "../data/storeContact";
import { openCloudAccount } from "../utils/openCloudAccount";

function AccountDelete({ cloudSync }) {
    const [confirmText, setConfirmText] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const signedIn = Boolean(cloudSync?.user);

    async function handleDelete(event) {
        event.preventDefault();

        if (confirmText.trim().toUpperCase() !== "DELETE") {
            setMessage("Type DELETE to confirm.");
            return;
        }

        setBusy(true);
        setMessage("");

        try {
            await deleteSignedInAccount();
            setMessage("Your account and stored garden data have been deleted.");
            window.setTimeout(() => {
                window.location.assign("/");
            }, 1200);
        } catch (error) {
            setMessage(error?.message || "Could not delete the account.");
            setBusy(false);
        }
    }

    return (
        <div className="app-container legal-page">
            <header className="app-header legal-page-header">
                <span className="legal-page-icon">
                    <Icon name="shield" size={26} />
                </span>
                <h1>Delete your account</h1>
                <p>
                    Use this page to delete a My Garden Builder account and the data stored with it.
                </p>
            </header>

            <section className="legal-card">
                <h2>What deletion removes</h2>
                <p>
                    Deleting the account removes the login, private profile, birthday, cloud garden records, journal, watering history, feed posts, comments, follows, blocks, and photos stored for that account. This cannot be undone.
                </p>
                <p>
                    A local garden saved only on this device is separate. Use Settings → Reset to Original State if you also want that local copy removed.
                </p>
            </section>

            <section className="legal-card">
                <h2>Delete from the app or website</h2>
                {signedIn ? (
                    <form className="cloud-account-form" onSubmit={handleDelete}>
                        <p>
                            Signed in as {cloudSync.user.email}. Type DELETE to permanently remove this account.
                        </p>
                        <label>
                            <span>Confirmation</span>
                            <input
                                value={confirmText}
                                onChange={(event) => setConfirmText(event.target.value)}
                                autoComplete="off"
                                required
                            />
                        </label>
                        <button type="submit" className="app-settings-reset-button" disabled={busy}>
                            {busy ? "Deleting…" : "Delete my account"}
                        </button>
                    </form>
                ) : (
                    <>
                        <p>
                            Sign in first, then return to this page or open Settings → Account & Cloud Sync → Delete account.
                        </p>
                        <button type="button" className="legal-link-button" onClick={openCloudAccount}>
                            Sign in to delete
                        </button>
                    </>
                )}
                {message && <p role="status">{message}</p>}
            </section>

            <section className="legal-card">
                <h2>If you cannot sign in</h2>
                <p>
                    Email {STORE_SUPPORT_EMAIL} from the address on the account and ask for deletion. Include the email used to sign in. The publisher will verify the request and delete the account.
                </p>
                <p>
                    Store listing URL: {STORE_WEB_ORIGIN}{ACCOUNT_DELETE_PATH}
                </p>
            </section>

            <div className="legal-page-actions">
                <Link to="/privacy" className="legal-link-button">
                    Read Privacy
                </Link>
                <Link to="/" className="legal-link-button secondary">
                    Return Home
                </Link>
            </div>

            <BottomNav />
        </div>
    );
}

export default AccountDelete;
