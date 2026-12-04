import { useRef, useState } from "react";
import BottomNav from "../components/BottomNav";
import Icon from "../components/Icon";
import { supabase } from "../lib/supabaseClient";
import { openCloudAccount } from "../utils/openCloudAccount";
import { SUGGESTION_CATEGORIES, SUGGESTION_MAX, submitGardenSuggestion, validateSuggestion } from "../utils/gardenSuggestions";
import "./Suggestions.css";

export default function Suggestions({ cloudSync }) {
    const [category, setCategory] = useState("idea");
    const [message, setMessage] = useState("");
    const [result, setResult] = useState(null);
    const [sending, setSending] = useState(false);
    const attempt = useRef(null);
    const inFlight = useRef(false);
    const configured = Boolean(cloudSync?.configured && supabase);
    const formReady = configured && Boolean(cloudSync?.user);

    function update(setter, value) {
        setter(value);
        setResult(null);
    }

    async function send(event) {
        event.preventDefault();
        if (!formReady || inFlight.current) return;
        const validation = validateSuggestion(category, message);
        if (validation) {
            setResult({ error: true, text: validation });
            return;
        }

        const body = message.trim();
        const userId = cloudSync.user.id;
        try {
            inFlight.current = true;
            setSending(true);
            setResult(null);
            if (attempt.current?.body !== body || attempt.current?.category !== category || attempt.current?.userId !== userId) {
                attempt.current = { body, category, userId, requestId: window.crypto.randomUUID() };
            }
            await submitGardenSuggestion(supabase, { category, message: body, requestId: attempt.current.requestId });
            attempt.current = null;
            setMessage("");
            setResult({ error: false, text: "Suggestion sent privately. Thanks for helping improve My Garden Builder." });
        } catch (error) {
            setResult({ error: true, text: error.message });
        } finally {
            inFlight.current = false;
            setSending(false);
        }
    }

    return <div className="app-container legal-page suggestion-page">
        <header className="app-header legal-page-header">
            <span className="legal-page-icon"><Icon name="sprout" size={26} /></span>
            <h1>Suggestion Box</h1>
            <p>Tell us what would make My Garden Builder more useful for your next project.</p>
        </header>

        <section className="legal-card" aria-labelledby="suggestion-form-heading">
            <h2 id="suggestion-form-heading">Send private feedback</h2>
            <p>Your suggestion goes to the app owner, never to the Garden Feed. Don’t include contact details or anything sensitive.</p>
            {!configured && <p role="status">The suggestion box isn’t connected on this version of the app. You can write a draft, but it can’t be sent here.</p>}
            {configured && !formReady && <div className="suggestion-sign-in">
                <p>You can draft your suggestion here. Sign in to send it privately; no account is needed to use the planner.</p>
                <button type="button" className="legal-link-button secondary" onClick={openCloudAccount}>
                    Sign In to Send
                </button>
            </div>}
            <form className="suggestion-form" onSubmit={send} aria-busy={sending}>
                <fieldset disabled={sending}>
                    <label htmlFor="suggestion-category">What kind of feedback?</label>
                    <select id="suggestion-category" value={category} onChange={event => update(setCategory, event.target.value)}>
                        {SUGGESTION_CATEGORIES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                    <label htmlFor="suggestion-message">Your suggestion</label>
                    <textarea id="suggestion-message" value={message} rows={6} maxLength={SUGGESTION_MAX * 2} required
                        aria-describedby="suggestion-limit"
                        onChange={event => update(setMessage, event.target.value)}
                        placeholder="What were you trying to do? What could make it easier?" />
                    <small id="suggestion-limit">{[...message.trim()].length.toLocaleString()} / {SUGGESTION_MAX.toLocaleString()} characters. Minimum 10.</small>
                    <button type="submit" className="legal-link-button" disabled={!formReady}>
                        {sending ? "Sending…" : "Send Suggestion"}
                    </button>
                </fieldset>
                {result && <p className="suggestion-result" role={result.error ? "alert" : "status"}>{result.text}</p>}
            </form>
        </section>
        <BottomNav />
    </div>;
}
