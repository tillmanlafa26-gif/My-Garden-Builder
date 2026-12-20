import { indoorPlantData } from "../data/indoorPlantData.js";

const aspca = "https://www.aspca.org/pet-care/aspca-poison-control/toxic-and-non-toxic-plants/";
const sourced = (scientificName, status, slug) => ({ scientificName, dog: status, cat: status, source: aspca + slug });
export const indoorPetStatus = {
    "spider-plant": sourced("Chlorophytum comosum", "non-toxic", "chlorophytum"),
    "prayer-plant": sourced("Maranta leuconeura", "non-toxic", "prayer-plant"),
    "parlor-palm": sourced("Chamaedorea elegans", "non-toxic", "parlor-palm"),
    "african-violet": sourced("Saintpaulia spp.", "non-toxic", "african-violet"),
    "snake-plant": sourced("Sansevieria trifasciata", "toxic", "snake-plant"),
    "peace-lily": sourced("Spathiphyllum", "toxic", "peace-lily")
};

export const indoorLightChoices = [
    ["unknown", "Not sure yet"], ["low", "Low indirect"], ["medium", "Medium indirect"],
    ["bright", "Bright indirect"], ["direct", "Direct sun"]
];

export const emptyIndoorWindowFit = {
    scope: { width: "", depth: "", height: "", light: "unknown", hours: "", direction: "", position: "", growLight: false },
    pets: { dog: false, cat: false },
    spots: []
};

export const indoorStarters = [
    { name: "Kitchen Herb Window", width: 30, depth: 12, light: "direct", hours: 6, goal: "herb", position: "Kitchen windowsill" },
    { name: "Grow-Light Greens Shelf", width: 30, depth: 18, height: 24, light: "low", growLight: true, goal: "edible", position: "Grow-light shelf" },
    { name: "Pet-Friendly Plant Corner", width: 30, depth: 30, height: 60, light: "medium", pets: { dog: true, cat: true }, position: "Floor corner" }
];

const suitable = {
    "low-bright": ["low", "medium", "bright"], "low-medium": ["low", "medium"],
    "medium": ["medium"], "medium-bright": ["medium", "bright"], "bright-indirect": ["bright"],
    "bright": ["bright", "direct"], "bright-grow-light": ["direct"], "grow-light": []
};

export function matchIndoorPlants({ scope = {}, pets = {} } = {}) {
    const petsSelected = ["dog", "cat"].filter((pet) => pets[pet]);
    const light = scope.light || "unknown";
    const hours = Number(scope.hours);
    const directConfirmed = light !== "direct" || (hours >= 4 && hours <= 24);
    return indoorPlantData.flatMap((plant) => {
        const petStatus = indoorPetStatus[plant.id];
        if (scope.goal && plant.category !== scope.goal) return [];
        if (petsSelected.some((pet) => petStatus?.[pet] !== "non-toxic")) return [];
        const width = Number(scope.width), depth = Number(scope.depth), height = Number(scope.height);
        // Estimate canopy depth from mature width: catalog has no depth measurements.
        const footprint = Math.max(plant.matureWidthInches || 0, plant.potDiameterInches || 0);
        if (width > 0 && width < footprint || depth > 0 && depth < footprint ||
            height > 0 && height < plant.matureHeightInches) return [];
        const natural = suitable[plant.lightLevel]?.includes(light) && directConfirmed;
        const conditional = !natural && scope.growLight && light !== "direct";
        if (!natural && !conditional && light !== "unknown") return [];
        return [{ ...plant, petStatus, footprint, lighting: natural ? "Estimated natural-light fit" :
            conditional ? "Needs a suitable grow light" : "Light not verified", measured: width > 0 && depth > 0 }];
    });
}

export function placeIndoorSpot(spots, { x, y }, moveId) {
    const point = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
    return moveId ? spots.map((spot) => spot.id === moveId ? { ...spot, ...point } : spot) :
        [...spots, { id: globalThis.crypto.randomUUID(), label: "", ...point }];
}
