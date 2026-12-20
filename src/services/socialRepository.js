import { getSupabase } from "../lib/supabaseClient";
import { prepareImageFile } from "../utils/prepareImageFile";

const POST_PHOTO_BUCKET = "post-photos";
const PAGE_SIZE = 8;

function raise(error, fallback = "Something went wrong.") {
    if (!error) {
        return;
    }

    if (error.code === "23505") {
        throw new Error("You already did that.");
    }

    throw new Error(error.message || fallback);
}

async function currentUser() {
    const supabase = getSupabase();
    const { data, error } = await supabase.auth.getUser();

    raise(error, "Sign in to use the feed.");

    if (!data.user) {
        throw new Error("Sign in to use the feed.");
    }

    return data.user;
}

export async function signedPhotoUrl(path) {
    if (!path) {
        return "";
    }

    const supabase = getSupabase();
    const { data, error } = await supabase.storage
        .from(POST_PHOTO_BUCKET)
        .createSignedUrl(path, 60 * 60);

    if (error) {
        return "";
    }

    return data?.signedUrl || "";
}

async function decoratePosts(rows, userId) {
    if (!rows.length) {
        return [];
    }

    const supabase = getSupabase();
    const authorIds = [...new Set(rows.map((row) => row.author_id))];
    const postIds = rows.map((row) => row.id);
    const [authorsResult, likesResult] = await Promise.all([
        supabase
            .from("public_profiles")
            .select("id, display_name, avatar_path, hardiness_zone, bio")
            .in("id", authorIds),
        supabase
            .from("post_likes")
            .select("post_id")
            .eq("user_id", userId)
            .in("post_id", postIds)
    ]);

    raise(authorsResult.error, "Could not load gardeners.");
    raise(likesResult.error, "Could not load likes.");

    const authors = new Map(
        (authorsResult.data || []).map((person) => [person.id, person])
    );
    const liked = new Set(
        (likesResult.data || []).map((row) => row.post_id)
    );

    return Promise.all(rows.map(async (row) => {
        const author = authors.get(row.author_id) || {
            id: row.author_id,
            display_name: "Gardener"
        };

        return {
            ...row,
            author: {
                ...author,
                avatarUrl: await signedPhotoUrl(author.avatar_path)
            },
            likedByMe: liked.has(row.id),
            photoUrl: await signedPhotoUrl(row.photo_path)
        };
    }));
}

function nextCursor(rows, limit) {
    const last = rows[rows.length - 1];

    return {
        posts: rows,
        nextCursor: last
            ? { createdAt: last.created_at, id: last.id }
            : null,
        hasMore: rows.length === limit
    };
}

export async function fetchFeedPage({
    tab = "discover",
    cursor = null,
    limit = PAGE_SIZE
} = {}) {
    const supabase = getSupabase();
    const user = await currentUser();
    let query = supabase
        .from("posts")
        .select("id, author_id, body, photo_path, created_at, like_count, comment_count")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit);

    if (tab === "following") {
        const { data: follows, error } = await supabase
            .from("follows")
            .select("following_id")
            .eq("follower_id", user.id)
            .limit(500);

        raise(error, "Could not load the people you follow.");

        const ids = (follows || []).map((row) => row.following_id);

        if (!ids.length) {
            return { posts: [], nextCursor: null, hasMore: false };
        }

        query = query.in("author_id", ids);
    }

    if (cursor?.createdAt && cursor?.id) {
        const stamp = `"${cursor.createdAt}"`;

        query = query.or(
            `created_at.lt.${stamp},and(created_at.eq.${stamp},id.lt.${cursor.id})`
        );
    }

    const { data, error } = await query;

    raise(error, "Could not load the feed.");

    const rows = data || [];

    return {
        ...nextCursor(rows, limit),
        posts: await decoratePosts(rows, user.id)
    };
}

export async function fetchPostsByAuthor(profileId, cursor = null, limit = PAGE_SIZE) {
    const supabase = getSupabase();
    const user = await currentUser();
    let query = supabase
        .from("posts")
        .select("id, author_id, body, photo_path, created_at, like_count, comment_count")
        .eq("author_id", profileId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit);

    if (cursor?.createdAt && cursor?.id) {
        const stamp = `"${cursor.createdAt}"`;

        query = query.or(
            `created_at.lt.${stamp},and(created_at.eq.${stamp},id.lt.${cursor.id})`
        );
    }

    const { data, error } = await query;

    raise(error, "Could not load posts.");

    const rows = data || [];

    return {
        ...nextCursor(rows, limit),
        posts: await decoratePosts(rows, user.id)
    };
}

export async function fetchMemberFeaturedPost(profileId, postId) {
    const supabase = getSupabase();
    const user = await currentUser();
    const { data, error } = await supabase
        .from("posts")
        .select("id, author_id, body, photo_path, created_at, like_count, comment_count")
        .eq("id", postId)
        .eq("author_id", profileId)
        .maybeSingle();
    raise(error, "Could not load the featured post.");
    return data ? (await decoratePosts([data], user.id))[0] : null;
}

export async function createPost({ body, photoFile }) {
    const text = String(body || "").trim();

    if (!text || text.length > 1000) {
        throw new Error("Write a post between 1 and 1000 characters.");
    }

    const supabase = getSupabase();
    const user = await currentUser();
    const id = crypto.randomUUID();
    let photoPath = null;

    if (photoFile) {
        const blob = await prepareImageFile(photoFile);

        photoPath = `${user.id}/${id}.jpg`;

        const { error: uploadError } = await supabase.storage
            .from(POST_PHOTO_BUCKET)
            .upload(photoPath, blob, {
                contentType: "image/jpeg",
                upsert: false
            });

        raise(uploadError, "Could not upload that photo.");
    }

    const { error } = await supabase.from("posts").insert({
        id,
        author_id: user.id,
        body: text,
        photo_path: photoPath
    });

    raise(error, "Could not share that post.");

    const [post] = await decoratePosts([{
        id,
        author_id: user.id,
        body: text,
        photo_path: photoPath,
        created_at: new Date().toISOString(),
        like_count: 0,
        comment_count: 0
    }], user.id);

    return post;
}

export async function deletePost(post) {
    const supabase = getSupabase();

    await currentUser();

    if (post?.photo_path) {
        await supabase.storage
            .from(POST_PHOTO_BUCKET)
            .remove([post.photo_path]);
    }

    const { error } = await supabase
        .from("posts")
        .delete()
        .eq("id", post.id);

    raise(error, "Could not delete that post.");
}

export async function toggleLike(postId, currentlyLiked) {
    const supabase = getSupabase();
    const user = await currentUser();

    if (currentlyLiked) {
        const { error } = await supabase
            .from("post_likes")
            .delete()
            .eq("post_id", postId)
            .eq("user_id", user.id);

        raise(error, "Could not update that like.");
        return;
    }

    const { error } = await supabase.from("post_likes").insert({
        post_id: postId,
        user_id: user.id
    });

    if (error?.code === "23505") {
        return;
    }

    raise(error, "Could not update that like.");
}

export async function fetchComments(postId) {
    const supabase = getSupabase();

    await currentUser();

    const { data, error } = await supabase
        .from("post_comments")
        .select("id, post_id, author_id, body, created_at")
        .eq("post_id", postId)
        .order("created_at", { ascending: true })
        .limit(50);

    raise(error, "Could not load comments.");

    const rows = data || [];
    const authorIds = [...new Set(rows.map((row) => row.author_id))];

    if (!authorIds.length) {
        return [];
    }

    const { data: authors, error: authorError } = await supabase
        .from("public_profiles")
        .select("id, display_name, avatar_path")
        .in("id", authorIds);

    raise(authorError, "Could not load comment authors.");

    const people = new Map((authors || []).map((person) => [person.id, person]));

    return rows.map((row) => ({
        ...row,
        author: people.get(row.author_id) || {
            id: row.author_id,
            display_name: "Gardener"
        }
    }));
}

export async function addComment(postId, body) {
    const text = String(body || "").trim();

    if (!text || text.length > 500) {
        throw new Error("Write a comment between 1 and 500 characters.");
    }

    const supabase = getSupabase();
    const user = await currentUser();
    const { data, error } = await supabase
        .from("post_comments")
        .insert({
            post_id: postId,
            author_id: user.id,
            body: text
        })
        .select("id, post_id, author_id, body, created_at")
        .single();

    raise(error, "Could not add that comment.");

    const { data: profile } = await supabase
        .from("public_profiles")
        .select("id, display_name, avatar_path")
        .eq("id", user.id)
        .maybeSingle();

    return {
        ...data,
        author: profile || {
            id: user.id,
            display_name: "Gardener"
        }
    };
}

export async function deleteComment(commentId) {
    const supabase = getSupabase();

    await currentUser();

    const { error } = await supabase
        .from("post_comments")
        .delete()
        .eq("id", commentId);

    raise(error, "Could not delete that comment.");
}

export async function reportContent({
    postId = null,
    commentId = null,
    reportedUserId = null,
    reason
}) {
    const text = String(reason || "").trim();

    if (!text || text.length > 280) {
        throw new Error("Add a short reason, up to 280 characters.");
    }

    const supabase = getSupabase();
    const user = await currentUser();
    const { error } = await supabase.from("content_reports").insert({
        reporter_id: user.id,
        post_id: postId,
        comment_id: commentId,
        reported_user_id: reportedUserId,
        reason: text
    });

    if (error?.code === "23505") {
        throw new Error("You already reported that.");
    }

    raise(error, "Could not send that report.");
}

export async function blockUser(userId) {
    const supabase = getSupabase();
    const user = await currentUser();

    if (user.id === userId) {
        throw new Error("You cannot block yourself.");
    }

    const { error } = await supabase.from("user_blocks").insert({
        blocker_id: user.id,
        blocked_id: userId
    });

    if (error?.code !== "23505") {
        raise(error, "Could not block that member.");
    }

    await supabase
        .from("follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", userId);
}

export async function unblockUser(userId) {
    const supabase = getSupabase();
    const user = await currentUser();
    const { error } = await supabase
        .from("user_blocks")
        .delete()
        .eq("blocker_id", user.id)
        .eq("blocked_id", userId);

    raise(error, "Could not unblock that member.");
}

export async function fetchBlockStatus(profileId) {
    const supabase = getSupabase();
    const user = await currentUser();
    const { data, error } = await supabase
        .from("user_blocks")
        .select("blocked_id")
        .eq("blocker_id", user.id)
        .eq("blocked_id", profileId)
        .maybeSingle();

    raise(error, "Could not check the block list.");

    return Boolean(data);
}

export async function followUser(userId) {
    const supabase = getSupabase();
    const user = await currentUser();

    if (user.id === userId) {
        throw new Error("You cannot follow yourself.");
    }

    const { error } = await supabase.from("follows").insert({
        follower_id: user.id,
        following_id: userId
    });

    if (error?.code === "23505") {
        return;
    }

    raise(error, "Could not follow that gardener.");
}

export async function unfollowUser(userId) {
    const supabase = getSupabase();
    const user = await currentUser();
    const { error } = await supabase
        .from("follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", userId);

    raise(error, "Could not unfollow that gardener.");
}

export async function fetchFollowState(profileId) {
    const supabase = getSupabase();
    const user = await currentUser();
    const [followingResult, followerCount, followingCount] = await Promise.all([
        supabase
            .from("follows")
            .select("following_id")
            .eq("follower_id", user.id)
            .eq("following_id", profileId)
            .maybeSingle(),
        supabase
            .from("follows")
            .select("follower_id", { count: "exact", head: true })
            .eq("following_id", profileId),
        supabase
            .from("follows")
            .select("following_id", { count: "exact", head: true })
            .eq("follower_id", profileId)
    ]);

    raise(followingResult.error, "Could not check follow status.");
    raise(followerCount.error, "Could not count followers.");
    raise(followingCount.error, "Could not count follows.");

    return {
        following: Boolean(followingResult.data),
        followers: followerCount.count || 0,
        followingCount: followingCount.count || 0
    };
}

export async function fetchPublicProfile(profileId) {
    const supabase = getSupabase();

    await currentUser();

    const { data, error } = await supabase
        .from("public_profiles")
        .select("id, display_name, avatar_path, bio, hardiness_zone, created_at")
        .eq("id", profileId)
        .maybeSingle();

    raise(error, "Could not load that profile.");

    if (!data) {
        return null;
    }

    return {
        ...data,
        avatarUrl: await signedPhotoUrl(data.avatar_path)
    };
}

export async function uploadAvatar(file) {
    const supabase = getSupabase();
    const user = await currentUser();
    const blob = await prepareImageFile(file, 800, 0.85);
    const path = `${user.id}/avatar.jpg`;
    const { error: uploadError } = await supabase.storage
        .from(POST_PHOTO_BUCKET)
        .upload(path, blob, {
            contentType: "image/jpeg",
            upsert: true
        });

    raise(uploadError, "Could not upload that avatar.");

    const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: path })
        .eq("id", user.id);

    raise(error, "Could not save that avatar.");

    return signedPhotoUrl(path);
}
