export const GARDEN_TOUR_STATUS_KEY = "my-garden-builder:welcome-tour:v1";
export const GARDEN_TOUR_OPEN_EVENT = "garden-open-onboarding";

export const gardenTourSteps = [
    {
        id: "measure",
        icon: "📐",
        eyebrow: "Start with your space",
        title: "Measure what you can build in",
        description: "From Home, choose Enter Dimensions or Use Your Camera. Pick an outdoor or indoor space and enter the actual length and width (and height indoors).",
        tip: "You can get a useful plan with a tape measure and no photo."
    },
    {
        id: "photo",
        icon: "📷",
        eyebrow: "Optional photo mapping",
        title: "Mark boundaries and keep-clear areas",
        description: "Take or upload a photo, mark the four corners of your measured area, and add any obstacle markers you need. Enter keep-clear sizes for trees, doors, or equipment, then confirm your measured dimensions to use the markings.",
        tip: "Photo markings are approximate. Check the real dimensions and clearances before building."
    },
    {
        id: "preview",
        icon: "🗺️",
        eyebrow: "See what fits",
        title: "Preview the layout before choosing plants",
        description: "After measuring, set your Environment, then pick Features such as raised beds, trellises, or containers. Plant choices are optional outdoors. Then use Design to generate your layout.",
        tip: "The materials estimate changes with your outdoor layout and build settings."
    },
    {
        id: "materials",
        icon: "🔨",
        eyebrow: "Take the plan with you",
        title: "Save your design and review materials",
        description: "After Design, review Materials, then choose Continue to Build Instructions (Setup Instructions indoors). Finish the plan to find it under My Garden. It stays in this browser without an account. Set the bag size to get bag counts, and print your plan and shopping list.",
        tip: "For wooden raised beds, check the cut list for standard boards and any pieces that need longer stock."
    },
    {
        id: "account",
        icon: "🌿",
        eyebrow: "Make it yours",
        title: "Sync when you want, and share ideas",
        description: "An account is optional. Adults 18 and older can sign in to sync their garden across devices and use the Feed. In account settings, you can change your display name twice in a rolling 12-month period.",
        tip: "Use Suggestion Box in the app menu to share feedback. You can reopen this tour anytime from How to Use."
    }
];

export function hasSeenGardenTour(storage) {
    try {
        return storage?.getItem(GARDEN_TOUR_STATUS_KEY) === "seen";
    } catch {
        return false;
    }
}

export function rememberGardenTour(storage) {
    try {
        storage?.setItem(GARDEN_TOUR_STATUS_KEY, "seen");
    } catch {
        // The tour still dismisses for the current session when storage is blocked.
    }
}

export function shouldOfferGardenTour({ pathname, hasSeen, isOpen }) {
    return pathname === "/" && !hasSeen && !isOpen;
}

export function adjacentGardenTourStep(index, offset) {
    return Math.min(gardenTourSteps.length - 1, Math.max(0, index + offset));
}
