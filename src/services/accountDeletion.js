import { getSupabase } from "../lib/supabaseClient";

async function listFolderPaths(bucket, prefix) {
    const supabase = getSupabase();
    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
        limit: 100
    });

    if (error || !Array.isArray(data)) {
        return [];
    }

    const paths = [];

    for (const item of data) {
        const path = prefix ? `${prefix}/${item.name}` : item.name;

        if (item.id) {
            paths.push(path);
        } else {
            paths.push(...await listFolderPaths(bucket, path));
        }
    }

    return paths;
}

async function removeOwnedStorage(userId) {
    const supabase = getSupabase();

    for (const bucket of ["garden-photos", "post-photos"]) {
        const paths = await listFolderPaths(bucket, userId);

        if (paths.length) {
            await supabase.storage.from(bucket).remove(paths);
        }
    }
}

export async function deleteSignedInAccount() {
    const supabase = getSupabase();
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
        throw new Error("Sign in to delete your account.");
    }

    await removeOwnedStorage(data.user.id);

    const result = await supabase.rpc("delete_own_account");

    if (result.error) {
        throw new Error(
            result.error.message ||
            "Could not delete the account. Apply the latest database migration, then try again."
        );
    }

    await supabase.auth.signOut();
}
