export const MEMBER_THEMES = { garden: "Garden green", woodland: "Woodland", sunrise: "Sunrise", coastal: "Coastal" };
export const MEMBER_STARTERS = { leaves: "Leaves", sun: "Morning sun", soil: "Rich soil", none: "No banner" };
export const MEMBER_SECTIONS = { about: "About", featured: "Featured garden post", posts: "Recent posts", music: "Music" };
export const MEMBER_VISUAL_FIELDS = Object.freeze({
    accent: { label: "Accent", options: { theme: "Match theme", fern: "Fern", clay: "Clay", indigo: "Indigo", plum: "Plum", slate: "Slate" } },
    cards: { label: "Card style", options: { rounded: "Rounded", outline: "Outlined", flat: "Flat" } },
    spacing: { label: "Spacing", options: { balanced: "Balanced", compact: "Compact", airy: "Airy" } },
    heading: { label: "Headings", options: { clean: "Clean", classic: "Classic serif" } },
    bannerSize: { label: "Banner height", options: { standard: "Standard", slim: "Slim", tall: "Tall" } }
});
const DEFAULT_VISUAL = Object.freeze({ accent: "theme", cards: "rounded", spacing: "balanced", heading: "clean", bannerSize: "standard" });
export const DEFAULT_MEMBER_PAGE = Object.freeze({ ...DEFAULT_VISUAL,theme:"garden",starter:"leaves",layout:"stacked",sections:["about","featured","music","posts"],spotify:null,featuredId:null});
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
        ...Object.fromEntries(Object.entries(MEMBER_VISUAL_FIELDS).map(([key, field]) =>
            [key, own(field.options, source[key]) ? source[key] : DEFAULT_VISUAL[key]])),
    };
}
export function memberBannerUrl(image) {
    return typeof image === "string" && image.length <= 400_000 && /^\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(image) ? `data:image/jpeg;base64,${image}` : "";
}


const DESIGN_ENUMS = Object.freeze({
    theme: MEMBER_THEMES, starter: MEMBER_STARTERS, layout: { stacked: "", split: "" },
    ...Object.fromEntries(Object.entries(MEMBER_VISUAL_FIELDS).map(([key, field]) => [key, field.options]))
});
export const MEMBER_DESIGN_LIMIT = 1500;
export const MEMBER_DESIGN_PRESETS = Object.freeze([
    { label: "Cottage Garden", code: { version: 1, theme: "sunrise", accent: "clay", heading: "classic", spacing: "airy", cards: "rounded", starter: "leaves", bannerSize: "tall" } },
    { label: "Modern Greenhouse", code: { version: 1, theme: "garden", accent: "fern", heading: "clean", spacing: "compact", cards: "outline", layout: "split", starter: "leaves", bannerSize: "slim" } },
    { label: "Coastal Patio", code: { version: 1, theme: "coastal", accent: "indigo", heading: "clean", spacing: "airy", cards: "flat", layout: "stacked", starter: "sun", bannerSize: "standard" } },
]);
export const MEMBER_DESIGN_AI_PROMPT = [
    "Create a My Garden Builder page design inspired by [describe the look you want].",
    "Return only one JSON object with version: 1 and one or more of the following optional settings:",
    ...Object.entries(DESIGN_ENUMS).map(([key, values]) => `${key}: ${Object.keys(values).join(" | ")}`),
    `sections: an optional array with no repeated items, using ${Object.keys(MEMBER_SECTIONS).join(" | ")}`,
    "Do not include HTML, CSS, JavaScript, URLs, images or other fields."
].join("\n");

export function memberDesignCode(settings) {
    const normalized = normalizeMemberPage(settings);
    return JSON.stringify({ version: 1, ...Object.fromEntries(Object.keys(DESIGN_ENUMS).map(key =>
        [key, normalized[key]])), sections: normalized.sections }, null, 2);
}

export function readMemberDesignCode(input) {
    if (typeof input !== "string" || input.length > MEMBER_DESIGN_LIMIT) {
        throw new Error("Use a design code under 1,500 characters.");
    }
    const text = input.trim();
    const wrapped = text.match(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i);
    let parsed;
    try { parsed = JSON.parse(wrapped ? wrapped[1] : text); }
    catch { throw new Error("Paste one valid Garden Builder JSON design. HTML, CSS, and scripts don’t work here."); }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || parsed.version !== 1) {
        throw new Error('Start with a JSON object containing "version": 1.');
    }
    const result = {};
    for (const [key, value] of Object.entries(parsed)) {
        if (key === "version") continue;
        if (key === "sections") {
            if (!Array.isArray(value) || value.length > 4 || new Set(value).size !== value.length || value.some(item => !own(MEMBER_SECTIONS, item))) {
                throw new Error("Sections must be an array of supported names, with no repeats.");
            }
            result.sections = value;
        } else {
            if (!own(DESIGN_ENUMS, key) || !own(DESIGN_ENUMS[key], value)) {
                throw new Error("A field or value isn’t supported. Use the options in the AI prompt.");
            }
            result[key] = value;
        }
    }
    if (!Object.keys(result).length) throw new Error("Add at least one supported design setting.");
    return result;
}

export function memberDesignClasses(settings) {
    const value = normalizeMemberPage(settings);
    return `member-page-design theme-${value.theme} accent-${value.accent} cards-${value.cards} space-${value.spacing} heading-${value.heading} banner-size-${value.bannerSize}`;
}
