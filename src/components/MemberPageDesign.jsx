import { useEffect, useRef, useState } from "react";
import { BANNER_POLICY, BANNER_REPORT_REASONS, MEMBER_SECTIONS, MEMBER_STARTERS, MEMBER_THEMES, MEMBER_VISUAL_FIELDS, memberBannerUrl, memberDesignClasses, normalizeMemberPage, readSpotifyLink, spotifyLink } from "../utils/memberPage";
import { prepareMemberBanner, removeMemberBanner, reportMemberBanner, saveMemberPage, submitMemberBanner } from "../services/memberPageRepository";
import MemberDesignCode from "./MemberDesignCode";
import { canUseNativePhotos, pickNativePhotoOrFallback } from "../native/nativePhotos";
import "./MemberPageDesign.css";

const pickMap = options => Object.entries(options).map(([value,label]) => <option key={value} value={value}>{label}</option>);

function Banner({starter, image}) {
    const url = memberBannerUrl(image);
    if (!url && starter === "none") return null;
    return <div className={`member-page-banner starter-${starter}`}>{url && <img src={url} alt="Member's garden banner" decoding="async"/>}</div>;
}

function BannerReport({profileId,bannerId}) {
    const [open,setOpen] = useState(false);
    const [reason,setReason] = useState("");
    const [notes,setNotes] = useState("");
    const [busy,setBusy] = useState(false);
    const [status,setStatus] = useState("");
    async function submit(event) {
        event.preventDefault();
        if (busy || !reason) return;
        setBusy(true);
        setStatus("");
        try {
            await reportMemberBanner(profileId,bannerId,[reason,notes.trim()].filter(Boolean).join(": "));
            setOpen(false);
            setStatus("Image reported privately to the moderation queue.");
        } catch (error) { setStatus(error.message); }
        finally { setBusy(false); }
    }
    return <>
        {status && <p role="status">{status}</p>}
        {!open && <button type="button" className="feed-quiet" onClick={() => setOpen(true)}>Report banner image</button>}
        {open && <form className="member-page-form" onSubmit={submit}>
            <label>Reason<select required value={reason} onChange={e => setReason(e.target.value)}><option value="">Choose a reason</option>{BANNER_REPORT_REASONS.map(item => <option key={item}>{item}</option>)}</select></label>
            <label>Details (optional)<textarea maxLength={210} value={notes} onChange={e => setNotes(e.target.value)}/></label>
            <small>Only moderators can review the report. The member is not told who sent it.</small>
            <div className="feed-profile-actions"><button className="feed-secondary" disabled={busy || !reason}>Send image report</button><button type="button" className="feed-quiet" onClick={() => setOpen(false)} disabled={busy}>Cancel</button></div>
        </form>}
    </>;
}

function GardenMusic({music, onReportMusic}) {
    const [loaded,setLoaded] = useState(false);
    return <section className="feed-card member-page-section" aria-label="Garden music">
        <h3>Garden music</h3>
        {!loaded ? <button type="button" className="feed-secondary" onClick={() => setLoaded(true)}>Load Spotify player</button> :
            <iframe src={spotifyLink(music,true)} title="Spotify garden music player" width="100%" height={music.type === "playlist" ? 352 : 152} allow="encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin"/>}
        <div className="feed-profile-actions"><a href={spotifyLink(music)} target="_blank" rel="noopener noreferrer">Open in Spotify</a>{loaded && onReportMusic && <button type="button" className="feed-quiet" onClick={onReportMusic}>Report music or cover art</button>}</div>
    </section>;
}

function Editor({ page, posts, reload, openEditor }) {
    const summary = useRef(null);
    useEffect(() => {
        if (openEditor) summary.current?.focus();
    }, [openEditor]);
    const [draft,setDraft] = useState(() => normalizeMemberPage(page.settings));
    const [spotify,setSpotify] = useState(() => spotifyLink(page.settings.spotify));
    const [photo,setPhoto] = useState("");
    const [acknowledged,setAcknowledged] = useState(false);
    const [busy,setBusy] = useState(false);
    const [status,setStatus] = useState("");
    function set(key,value) { setDraft(current => ({...current,[key]:value})); }
    async function run(action, success) {
        if (busy) return;
        setBusy(true);
        setStatus("");
        try { await action(); setStatus(success); }
        catch (error) { setStatus(error.message); }
        finally { setBusy(false); }
    }
    function move(index,direction) {
        const adjusted = [...draft.sections];
        [adjusted[index],adjusted[index+direction]] = [adjusted[index+direction],adjusted[index]];
        set("sections",adjusted);
    }
    return <details className="feed-card member-page-editor" open={openEditor || undefined}>
        <summary ref={summary}>Customize my garden page</summary>
        <form className="member-page-form" onSubmit={event => {event.preventDefault(); void run(async () => {
            await saveMemberPage({...draft,spotify:readSpotifyLink(spotify)});
            await reload();
        },"Garden page settings saved.");}}>
            <div className="member-page-controls">
                <label>Theme<select value={draft.theme} onChange={e => set("theme",e.target.value)}>{pickMap(MEMBER_THEMES)}</select></label>
                <label>Layout<select value={draft.layout} onChange={e => set("layout",e.target.value)}><option value="stacked">One column</option><option value="split">Two columns on wider screens</option></select></label>
                <label>Starter banner<select value={draft.starter} onChange={e => set("starter",e.target.value)}>{pickMap(MEMBER_STARTERS)}</select></label>
                {Object.entries(MEMBER_VISUAL_FIELDS).map(([key, { label, options }]) =>
                    <label key={key}>{label}<select value={draft[key]} onChange={e => set(key, e.target.value)}>{pickMap(options)}</select></label>
                )}
            </div>
            <MemberDesignCode draft={draft} onApply={patch => setDraft(current => ({ ...current, ...patch }))} />
            <section className={`${memberDesignClasses(draft)} member-design-preview`} aria-label="Design preview">
                <small>Design preview</small>
                <div className="feed-card member-page-hero">
                    <Banner starter={draft.starter} image={photo || (page.status === "approved" ? page.banner : null)} />
                    <div className="member-profile-identity"><h2>My Garden Page</h2></div>
                </div>
                {draft.sections.length ? <div className={`member-page-sections layout-${draft.layout}`}>
                    {draft.sections.map(id => <div key={id} className="feed-card member-page-section"><h3>{MEMBER_SECTIONS[id]}</h3></div>)}
                </div> : <p>No sections selected.</p>}
            </section>
            <fieldset>
                <legend>Sections and order</legend>
                {draft.sections.map((id,index) => <div className="member-section-control" key={id}>
                    <span>{MEMBER_SECTIONS[id]}</span>
                    <button type="button" className="feed-quiet" onClick={() => move(index,-1)} aria-label={`Move ${MEMBER_SECTIONS[id]} up`} disabled={index===0}>Up</button>
                    <button type="button" className="feed-quiet" onClick={() => move(index,1)} aria-label={`Move ${MEMBER_SECTIONS[id]} down`} disabled={index===draft.sections.length-1}>Down</button>
                    <button type="button" className="feed-quiet" onClick={() => set("sections",draft.sections.filter(value => value!==id))} aria-label={`Hide ${MEMBER_SECTIONS[id]}`}>Hide</button>
                </div>)}
                {Object.keys(MEMBER_SECTIONS).filter(id => !draft.sections.includes(id)).map(id => <button key={id} type="button" className="feed-quiet" onClick={() => set("sections",[...draft.sections,id])}>Show {MEMBER_SECTIONS[id]}</button>)}
            </fieldset>
            <label>Featured post<select value={draft.featuredId || ""} onChange={e => set("featuredId",e.target.value || null)}>
                <option value="">None</option>
                {draft.featuredId && !posts.some(post => post.id === draft.featuredId) && <option value={draft.featuredId}>Previously featured post</option>}
                {posts.map(post => <option key={post.id} value={post.id}>{(post.body || post.content || "").slice(0,64) || new Date(post.created_at).toLocaleDateString()}</option>)}
            </select></label>
            <small>Only posts you already shared in the Feed can be featured. Private garden plans stay private.</small>
            <label>Spotify track or playlist link<input type="url" maxLength={300} value={spotify} placeholder="https://open.spotify.com/…" onChange={e => setSpotify(e.target.value)}/></label>
            <small>One link. Music never starts automatically, and the player loads only when a visitor asks.</small>
            <button className="feed-primary" disabled={busy}>Save page settings</button>
        </form>
        <div className="member-page-form">
            <h3>Custom banner</h3>
            <p>{BANNER_POLICY}</p>
            <p>One image. Your banner goes live as soon as you publish it. Members can report it, and moderators can hide images that break the rules.</p>
            {page.status && page.status !== "none" && <p><strong>Banner status:</strong> {page.status === "hidden" ? "Hidden by a moderator" : page.status === "pending" ? "Not published" : "Published"}</p>}
            <label>Choose a JPEG, PNG, or WebP<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onClick={async (e) => {
                if (!canUseNativePhotos()) return;
                e.preventDefault();
                try {
                    const file = await pickNativePhotoOrFallback("gallery");
                    if (!file) return;
                    setPhoto("");
                    setAcknowledged(false);
                    void run(async () => {setPhoto(await prepareMemberBanner(file));},"Photo ready. Review the preview before submitting.");
                } catch {
                    // The file input remains available if the native picker fails.
                }
            }} onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) {
                    setPhoto("");
                    setAcknowledged(false);
                    void run(async () => {setPhoto(await prepareMemberBanner(file));},"Photo ready. Review the preview before submitting.");
                }
            }}/></label>
            {photo && <Banner starter={draft.starter} image={photo}/>}
            {photo && <label className="member-banner-check"><input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)}/> My banner follows the image rules.</label>}
            <div className="feed-profile-actions">
                {photo && <button type="button" className="feed-primary" disabled={busy || !acknowledged} onClick={() => void run(async () => {
                    await submitMemberBanner(photo);setPhoto("");setAcknowledged(false);await reload();
                },"Banner published.")}>Publish banner</button>}
                {["approved", "pending"].includes(page.status) && <button type="button" className="feed-secondary" disabled={busy} onClick={() => void run(async () => {
                    await removeMemberBanner();await reload();
                },"Custom banner removed.")}>Remove custom banner</button>}
            </div>
            {status && <p role="status">{status}</p>}
        </div>
    </details>;
}

export default function MemberPageDesign({ page, profileId, mine, profile, posts, renderPost, reload, onReportMusic, header, editorVisit }) {
    if (!page) return <><div className="feed-card">{header}{profile.bio && <p className="feed-body">{profile.bio}</p>}</div>{posts.map(renderPost)}</>;
    const {settings} = page;
    const featured = settings.sections.includes("featured") && posts.find(post => post.id === settings.featuredId);
    const hasApprovedBanner = page.status === "approved" && Boolean(memberBannerUrl(page.banner));
    return <div className={memberDesignClasses(settings)}>
        <div className="feed-card member-page-hero">
            <Banner starter={settings.starter} image={hasApprovedBanner ? page.banner : null}/>
            {header}
            {!mine && hasApprovedBanner && page.bannerId && <BannerReport key={page.bannerId} profileId={profileId} bannerId={page.bannerId}/>}
        </div>
        {mine && <Editor key={editorVisit || "default-editor"} page={page} posts={posts} reload={reload} openEditor={Boolean(editorVisit)}/>}
        <div className={`member-page-sections layout-${settings.layout}`}>
            {settings.sections.map(section => {
                if (section === "about" && profile.bio) return <section className="feed-card member-page-section" key={section}><h3>About</h3><p className="feed-body">{profile.bio}</p></section>;
                if (section === "music" && settings.spotify) return <GardenMusic key={spotifyLink(settings.spotify)} music={settings.spotify} onReportMusic={mine ? null : onReportMusic}/>;
                if (section === "featured" && featured) return <section className="member-page-section" key={section}><h3>Featured garden post</h3>{renderPost(featured)}</section>;
                if (section === "posts") return <section className="member-page-section" key={section}><h3>Recent posts</h3>{posts.filter(post => !featured || post.id !== featured.id).map(renderPost)}</section>;
                return null;
            })}
        </div>
    </div>;
}
