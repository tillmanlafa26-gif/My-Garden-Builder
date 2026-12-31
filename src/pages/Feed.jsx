import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import { Link } from "react-router";

import BottomNav from "../components/BottomNav";
import FeedPost from "../components/FeedPost";
import OwnerModeration from "../components/OwnerModeration";
import {
    blockUser,
    createPost,
    fetchFeedPage
} from "../services/socialRepository";
import { openCloudAccount } from "../utils/openCloudAccount";
import { canUseNativePhotos, pickNativePhotoOrFallback } from "../native/nativePhotos";
import "./feed.css";

function samplePosts() {
    const now = Date.now();

    return [
        {
            id: "preview-tomato",
            author_id: "preview-maya",
            body: "First tomatoes of the season went in the front bed today. The basil is tucked along the sunny edge.",
            created_at: new Date(now - 1000 * 60 * 40).toISOString(),
            like_count: 3,
            comment_count: 1,
            likedByMe: false,
            photoUrl: "/images/garden-scenes.png",
            author: {
                id: "preview-maya",
                display_name: "Maya Chen",
                hardiness_zone: "7b"
            },
            previewComments: [
                {
                    id: "preview-comment",
                    body: "Those beds look ready. What variety did you plant?",
                    created_at: new Date(now - 1000 * 60 * 20).toISOString(),
                    author: { display_name: "Luis Ortega" }
                }
            ]
        },
        {
            id: "preview-basil",
            author_id: "preview-luis",
            body: "Cut-and-come-again lettuce is still happy on the balcony. Sharing this so other small-space growers can see the spacing.",
            created_at: new Date(now - 1000 * 60 * 60 * 5).toISOString(),
            like_count: 8,
            comment_count: 0,
            likedByMe: true,
            photoUrl: "/images/plant-scenes.png",
            author: {
                id: "preview-luis",
                display_name: "Luis Ortega",
                hardiness_zone: "9a"
            }
        }
    ];
}

function Feed({ cloudSync }) {
    const preview = import.meta.env.DEV &&
        new URLSearchParams(window.location.search).get("preview") === "1";
    const signedIn = Boolean(cloudSync?.user);
    const ready = Boolean(cloudSync?.configured && signedIn && !preview);
    const [tab, setTab] = useState("discover");
    const [posts, setPosts] = useState(() => preview ? samplePosts() : []);
    const [body, setBody] = useState("");
    const [photoFile, setPhotoFile] = useState(null);
    const [photoPreview, setPhotoPreview] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(preview);
    const [sharing, setSharing] = useState(false);
    const cursorRef = useRef(null);
    const hasMoreRef = useRef(preview);
    const loadingMoreRef = useRef(false);
    const generationRef = useRef(0);
    const sentinelRef = useRef(null);
    const userId = cloudSync?.user?.id || (preview ? "preview-you" : "");

    const changePost = useCallback((postId, updater) => {
        setPosts((current) => current.map((item) => (
            item.id === postId ? updater(item) : item
        )));
    }, []);

    const removePost = useCallback((postId) => {
        setPosts((current) => current.filter((item) => item.id !== postId));
    }, []);

    const removeAuthor = useCallback((authorId) => {
        setPosts((current) => current.filter((item) => item.author_id !== authorId));
    }, []);

    function choosePhoto(file) {
        setPhotoFile(file);
        setPhotoPreview((current) => {
            if (current) {
                URL.revokeObjectURL(current);
            }

            return file ? URL.createObjectURL(file) : "";
        });
    }

    const feedKey = ready ? `${tab}:${userId}` : "";
    const [activeFeedKey, setActiveFeedKey] = useState(feedKey);

    if (feedKey !== activeFeedKey) {
        setActiveFeedKey(feedKey);
        setLoading(Boolean(ready));
        setError("");
        setHasMore(Boolean(ready));

        if (!preview) {
            setPosts([]);
        }
    }

    useEffect(() => {
        if (!ready) {
            return undefined;
        }

        let cancelled = false;
        const generation = generationRef.current + 1;

        generationRef.current = generation;
        cursorRef.current = null;
        hasMoreRef.current = true;

        fetchFeedPage({ tab, cursor: null })
            .then((page) => {
                if (cancelled || generation !== generationRef.current) {
                    return;
                }

                cursorRef.current = page.nextCursor;
                hasMoreRef.current = page.hasMore;
                setPosts(page.posts);
                setHasMore(page.hasMore);
            })
            .catch((loadError) => {
                if (cancelled) {
                    return;
                }

                setError(loadError.message);
                hasMoreRef.current = false;
                setHasMore(false);
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [ready, tab, userId]);

    const loadMore = useCallback(async () => {
        if (
            !ready ||
            loading ||
            loadingMoreRef.current ||
            !hasMoreRef.current
        ) {
            return;
        }

        loadingMoreRef.current = true;
        setLoadingMore(true);

        try {
            const page = await fetchFeedPage({
                tab,
                cursor: cursorRef.current
            });

            cursorRef.current = page.nextCursor;
            hasMoreRef.current = page.hasMore;
            setHasMore(page.hasMore);
            setPosts((current) => {
                const seen = new Set(current.map((item) => item.id));

                return [
                    ...current,
                    ...page.posts.filter((item) => !seen.has(item.id))
                ];
            });
        } catch (loadError) {
            setError(loadError.message);
        } finally {
            loadingMoreRef.current = false;
            setLoadingMore(false);
        }
    }, [loading, ready, tab]);

    useEffect(() => {
        const node = sentinelRef.current;

        if (!node || !hasMore || loading) {
            return undefined;
        }

        const observer = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting) {
                loadMore();
            }
        }, { rootMargin: "240px" });

        observer.observe(node);

        return () => observer.disconnect();
    }, [hasMore, loadMore, loading, posts.length]);

    async function handleShare(event) {
        event.preventDefault();
        setMessage("");
        setError("");

        if (preview) {
            setMessage("Preview only. Connect Supabase to share a real post.");
            return;
        }

        setSharing(true);

        try {
            const post = await createPost({ body, photoFile });

            setPosts((current) => [post, ...current]);
            setBody("");
            choosePhoto(null);
            setMessage("Posted to the feed.");
        } catch (shareError) {
            setError(shareError.message);
        } finally {
            setSharing(false);
        }
    }

    async function handleBlocked(authorId) {
        if (!window.confirm("Block this member? Their posts will disappear from your feed.")) {
            return;
        }

        try {
            if (!preview) {
                await blockUser(authorId);
            }

            removeAuthor(authorId);
            setMessage("Blocked. You will not see each other's posts.");
        } catch (blockError) {
            setError(blockError.message);
        }
    }

    const showComposer = ready || preview;
    const emptyFollowing = ready && tab === "following" && !loading && !posts.length && !error;
    const emptyDiscover = ready && tab === "discover" && !loading && !posts.length && !error;

    return (
        <div className="app-container leafy-app feed-page">
            <header className="app-header feed-header">
                <h1>Garden Feed</h1>
                <p>
                    Share a plant, a bed, or what you are growing. Your private garden plan stays private.
                </p>
                {ready && <Link className="feed-back" to={`/people/${cloudSync.user.id}`}>My Garden Page</Link>}
            </header>

            {ready && <OwnerModeration key={userId} />}

            {preview && (
                <p className="feed-notice" role="status">
                    Layout preview with sample posts. It is not live community data.
                </p>
            )}

            <div className="feed-tabs" role="tablist" aria-label="Feed">
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "discover"}
                    onClick={() => setTab("discover")}
                >
                    Discover
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "following"}
                    onClick={() => setTab("following")}
                >
                    Following
                </button>
            </div>

            {!cloudSync?.configured && !preview && (
                <section className="feed-notice">
                    <strong>Cloud accounts are not connected yet.</strong>
                    <p>
                        Add the Supabase keys from the README, then sign in to read and share posts.
                    </p>
                </section>
            )}

            {cloudSync?.configured && !signedIn && !preview && (
                <section className="feed-notice">
                    <strong>Sign in to see the feed.</strong>
                    <p>
                        Accounts are for adults 18 and older. Your garden records are still saved on this device.
                    </p>
                    <button type="button" className="feed-primary" onClick={openCloudAccount}>
                        Sign in or create an account
                    </button>
                </section>
            )}

            {showComposer && (
                <form className="feed-composer" onSubmit={handleShare}>
                    <label>
                        Share an update
                        <textarea
                            value={body}
                            onChange={(event) => setBody(event.target.value)}
                            maxLength={1000}
                            placeholder="What are you growing?"
                            required
                        />
                    </label>
                    <div className="feed-composer-actions">
                        <label className="feed-file">
                            Photo (optional)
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
                                            choosePhoto(file);
                                        }
                                    } catch (photoError) {
                                        setError(photoError.message || "Could not open the photo picker.");
                                    }
                                }}
                                onChange={(event) => choosePhoto(event.target.files?.[0] || null)}
                            />
                        </label>
                        {canUseNativePhotos() && (
                            <button
                                type="button"
                                className="feed-secondary"
                                onClick={async () => {
                                    try {
                                        const file = await pickNativePhotoOrFallback("camera");
                                        if (file) {
                                            choosePhoto(file);
                                        }
                                    } catch (photoError) {
                                        setError(photoError.message || "Could not open the camera.");
                                    }
                                }}
                            >
                                Take photo
                            </button>
                        )}
                        <button type="submit" className="feed-primary" disabled={sharing}>
                            {sharing ? "Sharing..." : "Share"}
                        </button>
                    </div>
                    {photoPreview && (
                        <img className="feed-photo-preview" src={photoPreview} alt="Selected post photo" />
                    )}
                    <small className="feed-count">{body.trim().length}/1000</small>
                </form>
            )}

            {loading && <p className="feed-sentinel">Loading posts...</p>}
            {error && <p className="feed-status is-error" role="alert">{error}</p>}
            {message && <p className="feed-status" role="status">{message}</p>}
            {emptyDiscover && (
                <p className="feed-notice">No posts yet. Be the first to share what you are growing.</p>
            )}
            {emptyFollowing && (
                <p className="feed-notice">
                    You are not following anyone yet. Open Discover and visit a gardener to follow them.
                </p>
            )}

            {(preview && tab === "following"
                ? posts.filter((post) => post.author_id === "preview-luis")
                : posts
            ).map((post) => (
                <FeedPost
                    key={post.id}
                    post={post}
                    currentUserId={userId}
                    preview={preview}
                    onChange={changePost}
                    onRemove={removePost}
                    onBlocked={handleBlocked}
                />
            ))}

            <div ref={sentinelRef} className="feed-sentinel">
                {loadingMore ? "Loading more posts..." : ""}
            </div>

            <BottomNav />
        </div>
    );
}

export default Feed;
