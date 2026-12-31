import {
    useEffect,
    useState
} from "react";

import { Link, useLocation, useParams } from "react-router";

import BottomNav from "../components/BottomNav";
import FeedPost from "../components/FeedPost";
import MemberPageDesign from "../components/MemberPageDesign";
import { getMemberPage } from "../services/memberPageRepository";
import {
    blockUser,
    fetchBlockStatus,
    fetchFollowState,
    fetchMemberFeaturedPost,
    fetchPostsByAuthor,
    fetchPublicProfile,
    followUser,
    reportContent,
    unblockUser,
    unfollowUser,
    uploadAvatar
} from "../services/socialRepository";
import { openCloudAccount } from "../utils/openCloudAccount";
import { canUseNativePhotos, pickNativePhotoOrFallback } from "../native/nativePhotos";
import "./feed.css";

function initials(name) {
    return String(name || "G").trim().slice(0, 1).toUpperCase();
}

function MemberProfile({ cloudSync, profileId }) {
    const signedIn = Boolean(cloudSync?.user);
    const mine = signedIn && cloudSync.user.id === profileId;
    const location = useLocation();
    const editorVisit = mine && new URLSearchParams(location.search).get("design") === "1"
        ? location.key : null;
    const [profile, setProfile] = useState(null);
    const [posts, setPosts] = useState([]);
    const [featuredPost, setFeaturedPost] = useState(null);
    const [memberPage, setMemberPage] = useState(null);
    const [follow, setFollow] = useState({
        following: false,
        followers: 0,
        followingCount: 0
    });
    const [blocked, setBlocked] = useState(false);
    const [missing, setMissing] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [reportOpen, setReportOpen] = useState(false);
    const [reportKind, setReportKind] = useState("member");
    const [reportText, setReportText] = useState("");
    const requestKey = cloudSync?.configured && signedIn && profileId
        ? profileId
        : "";
    const [loadedProfileId, setLoadedProfileId] = useState(requestKey);

    if (requestKey !== loadedProfileId) {
        setLoadedProfileId(requestKey);
        setError("");
        setMissing(false);
        setMessage("");
        setProfile(null);
        setPosts([]);
        setMemberPage(null);
        setFeaturedPost(null);
        setBlocked(false);
    }

    useEffect(() => {
        if (!requestKey) {
            return undefined;
        }

        let cancelled = false;

        Promise.all([
            fetchPublicProfile(profileId),
            fetchPostsByAuthor(profileId),
            fetchFollowState(profileId),
            fetchBlockStatus(profileId)
        ]).then(([nextProfile, page, nextFollow, isBlocked]) => {
            if (cancelled) {
                return;
            }

            if (!nextProfile) {
                setMissing(true);
                return;
            }

            setProfile(nextProfile);
            setPosts(page.posts);
            setFollow(nextFollow);
            setBlocked(isBlocked);
            if (!isBlocked) {
                void getMemberPage(profileId).then(async nextPage => {
                    if (cancelled) return;
                    setMemberPage(nextPage);
                    const featured = nextPage?.settings?.featuredId;
                    if (featured && !page.posts.some(post => post.id === featured)) {
                        const row = await fetchMemberFeaturedPost(profileId,featured);
                        if (!cancelled) setFeaturedPost(row);
                    }
                }).catch(() => {
                    // If the separate customization migration is absent, keep normal profiles available.
                });
            }
        }).catch((loadError) => {
            if (!cancelled) {
                setError(loadError.message);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [requestKey, profileId]);

    async function reloadMemberPage() {
        setMemberPage(await getMemberPage(profileId));
    }

    function changePost(postId, updater) {
        setFeaturedPost(current => current?.id === postId ? updater(current) : current);
        setPosts((current) => current.map((item) => (
            item.id === postId ? updater(item) : item
        )));
    }

    async function handleFollow() {
        setBusy(true);
        setError("");

        try {
            if (follow.following) {
                await unfollowUser(profileId);
                setFollow((current) => ({
                    ...current,
                    following: false,
                    followers: Math.max(0, current.followers - 1)
                }));
            } else {
                await followUser(profileId);
                setFollow((current) => ({
                    ...current,
                    following: true,
                    followers: current.followers + 1
                }));
            }
        } catch (followError) {
            setError(followError.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleBlock() {
        const nextAction = blocked ? "Unblock" : "Block";

        if (!window.confirm(`${nextAction} this member?`)) {
            return;
        }

        setBusy(true);
        setError("");

        try {
            if (blocked) {
                await unblockUser(profileId);
                setBlocked(false);
                try { await reloadMemberPage(); } catch { /* Conventional profile is still available. */ }
                setMessage("Unblocked.");
            } else {
                await blockUser(profileId);
                setBlocked(true);
                setMemberPage(null);
                setFeaturedPost(null);
                setPosts([]);
                setMessage("Blocked. Their posts are hidden.");
            }
        } catch (blockError) {
            setError(blockError.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleReport(event) {
        event.preventDefault();
        setBusy(true);
        setError("");

        try {
            await reportContent({
                reportedUserId: profileId,
                reason: reportKind === "music" ? `Spotify music or cover art: ${reportText.trim()}` : reportText
            });
            setReportOpen(false);
            setReportText("");
            setMessage("Report sent. Thank you.");
        } catch (reportError) {
            setError(reportError.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleAvatar(event) {
        const file = event instanceof Blob ? event : event?.target?.files?.[0];

        if (!file) {
            return;
        }

        setBusy(true);
        setError("");

        try {
            const avatarUrl = await uploadAvatar(file);

            setProfile((current) => ({
                ...current,
                avatarUrl
            }));
            setMessage("Avatar saved.");
        } catch (avatarError) {
            setError(avatarError.message);
        } finally {
            setBusy(false);
        }
    }

    const name = profile?.display_name || "Gardener";

    const displayedPosts = featuredPost && !posts.some(post => post.id === featuredPost.id) ? [...posts,featuredPost] : posts;
    const renderPost = post => <FeedPost
        key={post.id}
        post={post}
        currentUserId={cloudSync?.user?.id || ""}
        onChange={changePost}
        onRemove={postId => {
            setPosts(current => current.filter(item => item.id !== postId));
            setFeaturedPost(current => current?.id === postId ? null : current);
        }}
        onBlocked={() => handleBlock()}
    />;

    return (
        <div className="app-container leafy-app feed-page">
            <header className="app-header feed-header">
                <Link className="feed-back" to="/feed">Back to feed</Link>
                <h1>Gardener</h1>
            </header>

            {!cloudSync?.configured && (
                <section className="feed-notice">
                    <p>Connect Supabase to view public profiles.</p>
                </section>
            )}

            {cloudSync?.configured && !signedIn && (
                <section className="feed-notice">
                    <p>Sign in with an 18+ account to view profiles.</p>
                    <button type="button" className="feed-primary" onClick={openCloudAccount}>
                        Sign in or create an account
                    </button>
                </section>
            )}

            {error && <p className="feed-status is-error" role="alert">{error}</p>}
            {message && <p className="feed-status" role="status">{message}</p>}
            {missing && (
                <p className="feed-notice">This profile is not available.</p>
            )}

            {profile && (
                <MemberPageDesign page={blocked ? null : memberPage} profileId={profileId} profile={profile} mine={mine} editorVisit={editorVisit}
                    posts={displayedPosts} renderPost={renderPost} reload={reloadMemberPage}
                    onReportMusic={() => {setReportKind("music");setReportText("");setReportOpen(true);}}
                    header={<div className="member-profile-identity">
                    <div className="feed-profile-top">
                        {profile.avatarUrl ? (
                            <img className="feed-avatar" src={profile.avatarUrl} alt="" />
                        ) : (
                            <span className="feed-avatar-fallback">{initials(name)}</span>
                        )}
                        <div>
                            <h2>{name}</h2>
                            {profile.hardiness_zone && (
                                <p>Zone {profile.hardiness_zone}</p>
                            )}
                            <p className="feed-meta">
                                {follow.followers} followers · {follow.followingCount} following
                            </p>
                        </div>
                    </div>
                    <div className="feed-profile-actions">
                        {!mine && (
                            <button
                                type="button"
                                className="feed-primary"
                                onClick={handleFollow}
                                disabled={busy || blocked}
                            >
                                {follow.following ? "Following" : "Follow"}
                            </button>
                        )}
                        {!mine && (
                            <button type="button" className="feed-secondary" onClick={handleBlock} disabled={busy}>
                                {blocked ? "Unblock" : "Block"}
                            </button>
                        )}
                        {!mine && (
                            <button
                                type="button"
                                className="feed-quiet"
                                onClick={() => {setReportKind("member");setReportText("");setReportOpen(reportKind !== "member" || !reportOpen);}}
                            >
                                Report
                            </button>
                        )}
                    </div>
                    {mine && (
                        <label className="feed-file">
                            Profile photo
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onClick={async (event) => {
                                    if (!canUseNativePhotos()) {
                                        return;
                                    }

                                    event.preventDefault();

                                    try {
                                        const file = await pickNativePhotoOrFallback("gallery");
                                        if (file) {
                                            await handleAvatar(file);
                                        }
                                    } catch (photoError) {
                                        setError(photoError.message || "Could not open the photo picker.");
                                    }
                                }}
                                onChange={handleAvatar}
                            />
                        </label>
                    )}
                    {mine && (
                        <p className="feed-meta">
                            Edit your name, bio, and zone from the menu, then Settings.
                        </p>
                    )}
                    {reportOpen && (
                        <form className="feed-report" onSubmit={handleReport}>
                            <label>
                                {reportKind === "music" ? "Why are you reporting this music or cover art?" : "Why are you reporting this member?"}
                                <textarea
                                    value={reportText}
                                    onChange={(event) => setReportText(event.target.value)}
                                    maxLength={reportKind === "music" ? 250 : 280}
                                    required
                                />
                            </label>
                            <button type="submit" className="feed-secondary" disabled={busy}>
                                Send report
                            </button>
                        </form>
                    )}
                    </div>}
                />
            )}

            <BottomNav />
        </div>
    );
}

export default function MemberProfileRoute({cloudSync}) {
    const { profileId } = useParams();
    return <MemberProfile key={profileId} profileId={profileId} cloudSync={cloudSync}/>;
}
