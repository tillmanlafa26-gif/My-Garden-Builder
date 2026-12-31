import { useEffect, useState } from "react";
import { getSupabase } from "../lib/supabaseClient";
import "./OwnerModeration.css";

const PAGE_SIZE = 25;
const SECTIONS = [
    ["banner", "Banner reports"],
    ["content", "Post and profile reports"],
    ["suggestion", "Suggestions"]
];

async function callOwnerAction(name, args) {
    const { data, error } = await getSupabase().rpc(name, args);
    if (error) throw error;
    return data;
}

function ContentReview({ report, onChanged }) {
    const [busy, setBusy] = useState(false);

    async function removeReported() {
        setBusy(true);
        try {
            await callOwnerAction("owner_remove_reported_content", {
                p_report_id: report.record_id
            });
            onChanged("The reported post or comment was removed.");
        } catch (error) {
            onChanged(error.message || "Could not remove that content.");
        } finally {
            setBusy(false);
        }
    }

    async function markReviewed() {
        setBusy(true);
        try {
            await callOwnerAction("owner_resolve_content_report", {
                p_report_id: report.record_id,
                p_resolution: "Reviewed; no removal needed"
            });
            onChanged("The report was marked reviewed.");
        } catch (error) {
            onChanged(error.message || "Could not update that report.");
        } finally {
            setBusy(false);
        }
    }

    if (report.target_type === "profile") {
        return (
            <div className="owner-moderation-actions">
                <button type="button" disabled={busy} onClick={markReviewed}>
                    Mark reviewed
                </button>
                <small>To suspend a member, disable the account in the Supabase Auth dashboard.</small>
            </div>
        );
    }

    return (
        <div className="owner-moderation-actions">
            <button type="button" disabled={busy} onClick={removeReported}>
                Remove reported content
            </button>
            <button type="button" disabled={busy} onClick={markReviewed}>
                Mark reviewed
            </button>
        </div>
    );
}

function BannerReview({ report, onChanged }) {
    const [image, setImage] = useState("");
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState("");
    const args = { p_profile_id: report.target_id, p_banner_id: report.banner_id };
    const missing = report.state === "unavailable";
    const hidden = report.state === "hidden";

    async function showBanner() {
        setBusy(true);
        setNotice("");
        try {
            const data = await callOwnerAction("owner_reported_banner", args);
            if (data && /^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
                setImage(`data:image/jpeg;base64,${data}`);
            } else {
                setNotice("That version is no longer available.");
            }
        } catch {
            setNotice("Couldn’t open the image. Refresh and try again.");
        } finally {
            setBusy(false);
        }
    }

    async function updateBanner() {
        const action = hidden ? "Restore this exact banner version to the member’s page?"
            : "Hide this exact banner version from the member’s page?";
        if (!window.confirm(action)) return;
        setBusy(true);
        setNotice("");
        try {
            const changed = await callOwnerAction("owner_set_reported_banner_hidden", {
                ...args, p_hidden: !hidden
            });
            onChanged(changed ? (hidden ? "Banner restored." : "Banner hidden.")
                : "That banner changed. The reports have been refreshed.");
        } catch {
            setNotice("Couldn’t change the banner. Refresh and try again.");
        } finally {
            setBusy(false);
        }
    }

    return <>
        <p>{missing ? "Reported version was removed or replaced." : hidden ? "Hidden" : "Visible on member page"}</p>
        {!missing && <div className="owner-moderation-actions">
            <button type="button" onClick={image ? () => setImage("") : showBanner} disabled={busy}>
                {image ? "Close image" : "View reported image"}
            </button>
            {image && (report.state === "approved" || hidden) &&
                <button type="button" onClick={updateBanner} disabled={busy}>
                    {hidden ? "Restore banner" : "Hide banner"}
                </button>}
        </div>}
        {image && !missing && <img src={image} alt="Banner reported by a member" />}
        {notice && <p role="status">{notice}</p>}
    </>;
}

function ReportList() {
    const [kind, setKind] = useState("banner");
    const [page, setPage] = useState(0);
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState(null);
    const [notice, setNotice] = useState("");
    const queryKey = `${kind}:${page}:${revision}`;
    const active = result?.key === queryKey ? result : null;

    useEffect(() => {
        let live = true;
        callOwnerAction("owner_moderation_list", { p_kind: kind, p_offset: page * PAGE_SIZE })
            .then((rows) => {
                if (live) setResult({ key: queryKey, rows: rows ?? [] });
            })
            .catch(() => {
                if (live) setResult({ key: queryKey, error: true });
            });
        return () => { live = false; };
    }, [kind, page, queryKey]);

    function reload(message = "") {
        setNotice(message);
        setRevision((current) => current + 1);
    }

    return <div className="owner-moderation-list">
        <div className="owner-moderation-actions">
            <label>Review
                <select value={kind} onChange={(event) => {
                    setKind(event.target.value);
                    setPage(0);
                    setNotice("");
                }}>
                    {SECTIONS.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
                </select>
            </label>
            <button type="button" onClick={() => reload()}>Refresh</button>
        </div>
        {notice && <p role="status">{notice}</p>}
        {!active && <p role="status">Loading private reports…</p>}
        {active?.error && <p role="alert">Couldn’t load this list. Refresh or sign in again.</p>}
        {active?.rows?.length === 0 && <p>No entries on this page.</p>}
        {active?.rows?.slice(0, PAGE_SIZE).map((row) =>
            <article key={`${queryKey}:${row.record_id}`}>
                <div className="owner-moderation-heading">
                    <strong>{row.subject || row.target_type}</strong>
                    <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleDateString()}</time>
                </div>
                <p>{row.detail}</p>
                {row.context && <blockquote>{row.context}</blockquote>}
                {row.target_type === "banner"
                    ? <BannerReview report={row} onChanged={reload} />
                    : (
                        <>
                            {row.target_id && <small>Reported {row.target_type} ID: {row.target_id}</small>}
                            {kind === "content" && (
                                <ContentReview report={row} onChanged={reload} />
                            )}
                        </>
                    )}
            </article>
        )}
        {(page > 0 || active?.rows?.length > PAGE_SIZE) &&
            <div className="owner-moderation-actions">
                <button type="button" disabled={page === 0} onClick={() => { setPage(page - 1); setNotice(""); }}>Previous</button>
                <button type="button" disabled={!(active?.rows?.length > PAGE_SIZE)} onClick={() => { setPage(page + 1); setNotice(""); }}>Next</button>
            </div>}
    </div>;
}

export default function OwnerModeration() {
    const [allowed, setAllowed] = useState(false);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        let live = true;
        callOwnerAction("is_garden_owner").then((value) => {
            if (live && value === true) setAllowed(true);
        }).catch(() => {});
        return () => { live = false; };
    }, []);

    if (!allowed) return null;

    return <section className="feed-notice owner-moderation" aria-label="Owner moderation">
        <button type="button" className="feed-primary" aria-expanded={open} aria-controls="owner-moderation-list"
            onClick={() => setOpen((value) => !value)}>
            {open ? "Close Moderation" : "Moderation"}
        </button>
        <div id="owner-moderation-list" hidden={!open}>
            {open && <>
                <h2>Owner moderation</h2>
                <p>Reports and suggestions are private. Members publish profile edits without approval.</p>
                <ReportList />
            </>}
        </div>
    </section>;
}
