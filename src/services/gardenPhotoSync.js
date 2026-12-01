import { getSupabase } from "../lib/supabaseClient";

const GARDEN_PHOTO_BUCKET = "garden-photos";
const MAX_PHOTO_BYTES = 6 * 1024 * 1024;

function hashDataUrl(value) {
    let hash = 2166136261;
    const text = String(value);

    for (let index = 0; index < text.length; index += 1) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }

    return (hash >>> 0).toString(36);
}

function positiveInt(value) {
    const number = Number(value);

    return Number.isInteger(number) && number > 0
        ? number
        : null;
}

function asObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return {};
    }

    return value;
}

export function withSpacePhoto(profile, fields) {
    if (!profile) {
        return profile;
    }

    return {
        ...profile,
        designSpace: {
            ...(profile.designSpace || {}),
            spacePhoto: {
                ...(profile.designSpace?.spacePhoto || {}),
                ...fields
            }
        }
    };
}

function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(
            reader.error || new Error("Could not read the garden photo.")
        );
        reader.readAsDataURL(blob);
    });
}

async function requireUser() {
    const supabase = getSupabase();
    const { data, error } = await supabase.auth.getUser();

    if (error) {
        throw error;
    }

    if (!data.user) {
        throw new Error("Sign in to save garden photos.");
    }

    return data.user;
}

// Uploads the garden-space photo into the private garden-photos bucket.
// The bytes are not copied into the garden JSON snapshot.
export async function syncGardenSpacePhoto({
    gardenId,
    gardenProfile
}) {
    const photo = gardenProfile?.designSpace?.spacePhoto;

    if (!gardenId || !photo?.dataUrl) {
        return null;
    }

    const cloudHash = hashDataUrl(photo.dataUrl);

    if (photo.storagePath && photo.cloudHash === cloudHash) {
        return null;
    }

    const supabase = getSupabase();
    const user = await requireUser();
    const fileResponse = await fetch(photo.dataUrl);
    const blob = await fileResponse.blob();
    const mime = blob.type === "image/jpg" ? "image/jpeg" : blob.type;

    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
        throw new Error("Garden photos must be a JPEG, PNG, or WebP.");
    }

    if (blob.size > MAX_PHOTO_BYTES) {
        throw new Error("That garden photo is larger than 6 MB.");
    }

    const extension = mime === "image/png"
        ? "png"
        : mime === "image/webp"
            ? "webp"
            : "jpg";
    const storagePath = `${user.id}/${gardenId}/space.${extension}`;
    const { error: uploadError } = await supabase.storage
        .from(GARDEN_PHOTO_BUCKET)
        .upload(storagePath, blob, {
            contentType: mime,
            upsert: true
        });

    if (uploadError) {
        throw uploadError;
    }

    const source = photo.source === "camera" ? "camera" : "upload";
    const { error: rowError } = await supabase
        .from("garden_photos")
        .upsert({
            garden_id: gardenId,
            user_id: user.id,
            storage_path: storagePath,
            source,
            width: positiveInt(photo.width),
            height: positiveInt(photo.height),
            mime_type: mime,
            is_primary: true,
            markup_data: asObject(photo.markup),
            analysis_data: asObject(photo.analysis)
        }, {
            onConflict: "garden_id,storage_path"
        });

    if (rowError) {
        throw rowError;
    }

    await supabase
        .from("garden_photos")
        .update({ is_primary: false })
        .eq("garden_id", gardenId)
        .neq("storage_path", storagePath);

    return {
        localFields: {
            storagePath,
            cloudHash
        },
        cloudFields: {
            storagePath,
            cloudHash,
            source,
            width: positiveInt(photo.width),
            height: positiveInt(photo.height),
            markup: asObject(photo.markup),
            analysis: asObject(photo.analysis)
        }
    };
}

// Downloads a previously uploaded space photo back into the local profile.
export async function attachStoredSpacePhoto(gardenId, profile) {
    if (!gardenId || !profile) {
        return profile;
    }

    if (profile.designSpace?.spacePhoto?.dataUrl) {
        return profile;
    }

    const supabase = getSupabase();
    let storagePath = profile.designSpace?.spacePhoto?.storagePath || "";
    let row = null;

    if (!storagePath) {
        const { data, error } = await supabase
            .from("garden_photos")
            .select("storage_path, source, width, height, markup_data, analysis_data")
            .eq("garden_id", gardenId)
            .eq("is_primary", true)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

        if (error) {
            throw error;
        }

        row = data;
        storagePath = data?.storage_path || "";
    }

    if (!storagePath) {
        return profile;
    }

    const { data: file, error: downloadError } = await supabase.storage
        .from(GARDEN_PHOTO_BUCKET)
        .download(storagePath);

    if (downloadError) {
        throw downloadError;
    }

    const dataUrl = await blobToDataUrl(file);
    const current = profile.designSpace?.spacePhoto || {};

    return withSpacePhoto(profile, {
        source: current.source || row?.source || "upload",
        width: current.width || row?.width || null,
        height: current.height || row?.height || null,
        markup: current.markup || row?.markup_data || {},
        analysis: current.analysis || row?.analysis_data || {},
        storagePath,
        dataUrl,
        cloudHash: hashDataUrl(dataUrl)
    });
}
