import { useState } from "react";
import { Link } from "react-router";

import Icon from "./Icon";
import {
    addComment,
    deleteComment,
    deletePost,
    fetchComments,
    reportContent,
    toggleLike
} from "../services/socialRepository";

function formatWhen(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
    });
}

function initials(name) {
    const text = String(name || "G").trim();

    return text.slice(0, 1).toUpperCase();
}

function FeedPost({
    post,
    currentUserId,
    preview = false,
    onChange,
    onRemove,
    onBlocked
}) {
    const [commentsOpen, setCommentsOpen] = useState(false);
    const [comments, setComments] = useState(post.previewComments || []);
    const [commentText, setCommentText] = useState("");
    const [commentReportId, setCommentReportId] = useState("");
    const [commentReportText, setCommentReportText] = useState("");
    const [reportOpen, setReportOpen] = useState(false);
    const [reportText, setReportText] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const mine = currentUserId && post.author_id === currentUserId;
    const authorName = post.author?.display_name || "Gardener";

    async function handleLike() {
        const wasLiked = Boolean(post.likedByMe);

        onChange(post.id, (item) => ({
            ...item,
            likedByMe: !wasLiked,
            like_count: Math.max(0, item.like_count + (wasLiked ? -1 : 1))
        }));

        if (preview) {
            return;
        }

        try {
            await toggleLike(post.id, wasLiked);
        } catch (error) {
            onChange(post.id, (item) => ({
                ...item,
                likedByMe: wasLiked,
                like_count: Math.max(0, item.like_count + (wasLiked ? 1 : -1))
            }));
            setMessage(error.message);
        }
    }

    async function openComments() {
        const nextOpen = !commentsOpen;

        setCommentsOpen(nextOpen);
        setMessage("");

        if (nextOpen) {
            window.setTimeout(() => {
                document
                    .getElementById(`comments-${post.id}`)
                    ?.scrollIntoView({
                        block: "nearest",
                        behavior: "smooth"
                    });
            }, 0);
        }

        if (!nextOpen || preview || comments.length) {
            return;
        }

        try {
            setComments(await fetchComments(post.id));
        } catch (error) {
            setMessage(error.message);
        }
    }

    async function handleComment(event) {
        event.preventDefault();
        setBusy(true);
        setMessage("");

        try {
            if (preview) {
                const next = {
                    id: `preview-${Date.now()}`,
                    body: commentText.trim(),
                    created_at: new Date().toISOString(),
                    author: { display_name: "You" }
                };

                setComments((current) => [...current, next]);
            } else {
                const saved = await addComment(post.id, commentText);

                setComments((current) => [...current, saved]);
            }

            onChange(post.id, (item) => ({
                ...item,
                comment_count: item.comment_count + 1
            }));
            setCommentText("");
            setCommentsOpen(true);
        } catch (error) {
            setMessage(error.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleDeleteComment(comment) {
        setMessage("");

        try {
            if (!preview) {
                await deleteComment(comment.id);
            }

            setComments((current) => current.filter((item) => item.id !== comment.id));
            onChange(post.id, (item) => ({
                ...item,
                comment_count: Math.max(0, item.comment_count - 1)
            }));
        } catch (error) {
            setMessage(error.message);
        }
    }

    async function handleDeletePost() {
        if (!window.confirm("Delete this post?")) {
            return;
        }

        setBusy(true);

        try {
            if (!preview) {
                await deletePost(post);
            }

            onRemove(post.id);
        } catch (error) {
            setMessage(error.message);
            setBusy(false);
        }
    }

    async function handleReport(event) {
        event.preventDefault();
        setBusy(true);
        setMessage("");

        try {
            if (!preview) {
                await reportContent({
                    postId: post.id,
                    reason: reportText
                });
            }

            setReportOpen(false);
            setReportText("");
            setMessage("Report sent. Thank you.");
        } catch (error) {
            setMessage(error.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <article className="feed-card">
            <Link className="feed-author" to={`/people/${post.author?.id || post.author_id}`}>
                {post.author?.avatarUrl ? (
                    <img
                        className="feed-avatar"
                        src={post.author.avatarUrl}
                        alt=""
                    />
                ) : (
                    <span className="feed-avatar-fallback" aria-hidden="true">
                        {initials(authorName)}
                    </span>
                )}
                <span>
                    <strong>{authorName}</strong>
                    <small>
                        {post.author?.hardiness_zone
                            ? `Zone ${post.author.hardiness_zone} · `
                            : ""}
                        {formatWhen(post.created_at)}
                    </small>
                </span>
            </Link>

            <p className="feed-body">{post.body}</p>

            {post.photoUrl && (
                <img
                    className="feed-photo"
                    src={post.photoUrl}
                    alt="Photo shared with this post"
                />
            )}

            <div className="feed-post-actions">
                <button
                    type="button"
                    className={post.likedByMe ? "feed-quiet is-active" : "feed-quiet"}
                    aria-pressed={Boolean(post.likedByMe)}
                    onClick={handleLike}
                >
                    <Icon name="heart" size={16} filled={Boolean(post.likedByMe)} />
                    {post.like_count}
                    <span className="feed-count">
                        {post.likedByMe ? "Liked" : "Like"}
                    </span>
                </button>
                <button type="button" className="feed-quiet" onClick={openComments}>
                    <Icon name="message" size={16} />
                    {post.comment_count}
                    <span className="feed-count">Comments</span>
                </button>
                {!mine && (
                    <button
                        type="button"
                        className="feed-quiet"
                        onClick={() => setReportOpen((open) => !open)}
                    >
                        <Icon name="flag" size={16} />
                        Report
                    </button>
                )}
                {!mine && (
                    <button
                        type="button"
                        className="feed-quiet"
                        onClick={() => onBlocked(post.author_id)}
                    >
                        Block
                    </button>
                )}
                {mine && (
                    <button
                        type="button"
                        className="feed-quiet"
                        onClick={handleDeletePost}
                        disabled={busy}
                    >
                        Delete
                    </button>
                )}
            </div>

            {reportOpen && (
                <form className="feed-report" onSubmit={handleReport}>
                    <label>
                        Why are you reporting this post?
                        <textarea
                            value={reportText}
                            onChange={(event) => setReportText(event.target.value)}
                            maxLength={280}
                            required
                        />
                    </label>
                    <button type="submit" className="feed-secondary" disabled={busy}>
                        Send report
                    </button>
                </form>
            )}

            {commentsOpen && (
                <div className="feed-comments" id={`comments-${post.id}`}>
                    {comments.map((comment) => {
                        const canDelete = preview
                            ? comment.author?.display_name === "You"
                            : comment.author_id === currentUserId;

                        return (
                            <div className="feed-comment" key={comment.id}>
                                <strong>{comment.author?.display_name || "Gardener"}</strong>
                                <p className="feed-body">{comment.body}</p>
                                {canDelete && (
                                    <button
                                        type="button"
                                        className="feed-quiet"
                                        onClick={() => handleDeleteComment(comment)}
                                    >
                                        Delete comment
                                    </button>
                                )}
                                {!canDelete && !preview && (
                                    <button
                                        type="button"
                                        className="feed-quiet"
                                        onClick={() => {
                                            setCommentReportId(comment.id);
                                            setCommentReportText("");
                                        }}
                                    >
                                        Report comment
                                    </button>
                                )}
                                {commentReportId === comment.id && (
                                    <form
                                        className="feed-report"
                                        onSubmit={async (event) => {
                                            event.preventDefault();
                                            setBusy(true);
                                            setMessage("");
                                            try {
                                                await reportContent({
                                                    commentId: comment.id,
                                                    reason: commentReportText
                                                });
                                                setCommentReportId("");
                                                setCommentReportText("");
                                                setMessage("Comment report sent. Thank you.");
                                            } catch (error) {
                                                setMessage(error.message);
                                            } finally {
                                                setBusy(false);
                                            }
                                        }}
                                    >
                                        <label>
                                            Why are you reporting this comment?
                                            <textarea
                                                value={commentReportText}
                                                onChange={(event) => setCommentReportText(event.target.value)}
                                                maxLength={280}
                                                required
                                            />
                                        </label>
                                        <button type="submit" className="feed-secondary" disabled={busy}>
                                            Send report
                                        </button>
                                    </form>
                                )}
                            </div>
                        );
                    })}
                    {!comments.length && (
                        <p className="feed-meta">No comments yet.</p>
                    )}
                    <form className="feed-comment-form" onSubmit={handleComment}>
                        <input
                            value={commentText}
                            onChange={(event) => setCommentText(event.target.value)}
                            maxLength={500}
                            placeholder="Add a comment"
                            aria-label="Add a comment"
                            required
                        />
                        <button type="submit" className="feed-secondary" disabled={busy}>
                            Send
                        </button>
                    </form>
                </div>
            )}

            {message && (
                <p className="feed-status" role="status">{message}</p>
            )}
        </article>
    );
}

export default FeedPost;
