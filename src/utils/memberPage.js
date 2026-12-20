export const MEMBER_THEMES = { garden: "Garden green", woodland: "Woodland", sunrise: "Sunrise", coastal: "Coastal" };
export const MEMBER_STARTERS = { leaves: "Leaves", sun: "Morning sun", soil: "Rich soil", none: "No banner" };
export const MEMBER_SECTIONS = { about: "About", featured: "Featured garden post", posts: "Recent posts", music: "Music" };
export const DEFAULT_MEMBER_PAGE = Object.freeze({theme:"garden",starter:"leaves",layout:"stacked",sections:["about","featured","music","posts"],spotify:null,featuredId:null});
export const BANNER_REPORT_REASONS = ["Sexual content", "Sexualized imagery of a minor", "Graphic violence or cruelty", "Hate or harassment", "Threat or private information", "Other"];
const own = (object, key) => typeof key === "string" && Object.hasOwn(object, key);
const spotifyId = /^[a-zA-Z0-9]{22}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validMusic = ({type,id} = {}) => (type === "track" || type === "playlist") && typeof id === "string" && spotifyId.test(id);
export const BANNER_POLICY = "No explicit sexual images, sexualized images of minors, graphic violence or cruelty, hateful or threatening imagery, targeted harassment, or images exposing someone's private information. The same rules apply to AI images and music cover art. Crop out house numbers and other private details.";

export function readSpotifyLink(input) {
    if (!input.trim()) return null;
    let url;
    try { url = new URL(input.trim()); } catch { throw new Error("Paste a Spotify track or playlist link."); }
    const [,type,id,...extra] = url.pathname.split("/");
    if (url.origin !== "https://open.spotify.com" || url.username || url.password || extra.length || !validMusic({type,id})) {
        throw new Error("Use a full open.spotify.com track or playlist link.");
    }
    return {type,id};
}
export function spotifyLink(music, embed = false) {
    if (!music || !validMusic(music)) return "";
    return `https://open.spotify.com/${embed ? "embed/" : ""}${music.type}/${music.id}`;
}
export function normalizeMemberPage(settings) {
    const source = settings && typeof settings === "object" ? settings : {};
    return {
        theme: own(MEMBER_THEMES,source.theme) ? source.theme : DEFAULT_MEMBER_PAGE.theme,
        starter: own(MEMBER_STARTERS,source.starter) ? source.starter : DEFAULT_MEMBER_PAGE.starter,
        layout: source.layout === "split" ? "split" : "stacked",
        sections: Array.isArray(source.sections) ? [...new Set(source.sections.filter(item => own(MEMBER_SECTIONS,item)))] : [...DEFAULT_MEMBER_PAGE.sections],
        spotify: source.spotify && validMusic(source.spotify) ? {type:source.spotify.type,id:source.spotify.id} : null,
        featuredId: typeof source.featuredId === "string" && uuid.test(source.featuredId) ? source.featuredId : null,
    };
}
export function memberBannerUrl(image) {
    return typeof image === "string" && image.length <= 400_000 && /^\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(image) ? `data:image/jpeg;base64,${image}` : "";
}
