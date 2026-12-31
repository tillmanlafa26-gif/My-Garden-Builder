import { useState } from "react";
import { Link } from "react-router";
import { TERMS_VERSION } from "../data/storeContact";
import { getSupabase } from "../lib/supabaseClient";
import { profileNeedsTerms } from "../utils/termsAcceptance";

function TermsGate({ profile, onAccepted }) {
    const [checked, setChecked] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");

    if (!profileNeedsTerms(profile)) {
        return null;
    }

    async function handleAccept(event) {
        event.preventDefault();

        if (!checked) {
            setMessage("Agree to the Terms and Privacy Policy to keep using community features.");
            return;
        }

        setBusy(true);
        setMessage("");

        try {
            const supabase = getSupabase();
            const { error } = await supabase.rpc("accept_current_terms", {
                p_terms_version: TERMS_VERSION
            });

            if (error) {
                throw error;
            }

            onAccepted?.();
        } catch (error) {
            setMessage(error?.message || "Could not save your agreement. Try again.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="terms-gate" role="dialog" aria-modal="true" aria-labelledby="terms-gate-title">
            <form className="terms-gate-card" onSubmit={handleAccept}>
                <h2 id="terms-gate-title">Please agree to the community rules</h2>
                <p>
                    My Garden Builder accounts are for adults 18 and older. To use the feed and other community features, agree to the current Terms of Use and Privacy Policy.
                </p>
                <label className="terms-gate-check">
                    <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => setChecked(event.target.checked)}
                    />
                    <span>
                        I agree to the{" "}
                        <Link to="/terms">Terms of Use</Link>
                        {" "}and{" "}
                        <Link to="/privacy">Privacy Policy</Link>.
                    </span>
                </label>
                <button type="submit" className="feed-primary" disabled={busy}>
                    {busy ? "Saving…" : "Agree and continue"}
                </button>
                {message && <p role="status">{message}</p>}
            </form>
        </div>
    );
}

export default TermsGate;
