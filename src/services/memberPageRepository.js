import { getSupabase } from "../lib/supabaseClient";
import { prepareImageFile } from "../utils/prepareImageFile";
import { memberBannerUrl, normalizeMemberPage } from "../utils/memberPage";

async function rpc(name, payload = {}) {
    const { data, error } = await getSupabase().rpc(name, payload);
    if (error?.code === "PGRST202") throw new Error("Profile customization is not available yet.");
    if (error) throw new Error(error.message || "Could not update the garden page.");
    return data;
}

export async function getMemberPage(profileId) {
    const page = await rpc("get_member_page", {p_profile_id: profileId});
    if (!page || typeof page !== "object") return null;
    return {settings: normalizeMemberPage(page.settings), banner: page.banner, status: page.status, bannerId: page.bannerId ?? null};
}
export async function saveMemberPage(settings) {
    await rpc("save_member_page",{p_settings:normalizeMemberPage(settings)});
}
export async function prepareMemberBanner(file) {
    if (!file || !["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 12_000_000) {
        throw new Error("Choose a JPEG, PNG, or WebP photo under 12 MB.");
    }
    const blob = await prepareImageFile(file, 900, 0.76);
    if (blob.size > 300_000 || blob.type !== "image/jpeg") throw new Error("This photo is too large after resizing. Try cropping it first.");
    const jpeg = await new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(new Error("Could not read the banner."));
        reader.readAsDataURL(blob);
    });
    if (!memberBannerUrl(jpeg)) throw new Error("Could not prepare a JPEG banner.");
    return jpeg;
}
export async function submitMemberBanner(jpeg) {
    if (!memberBannerUrl(jpeg)) throw new Error("Choose a valid banner first.");
    await rpc("submit_member_banner",{p_jpeg:jpeg});
}
export async function removeMemberBanner() {
    await rpc("remove_member_banner");
}
export async function reportMemberBanner(profileId,bannerId,reason) {
    await rpc("report_member_banner",{p_profile_id:profileId,p_banner_id:bannerId,p_reason:reason});
}
