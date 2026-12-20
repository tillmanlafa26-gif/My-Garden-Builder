export const SOIL_CONTEXT_OPTIONS = [
    { value: "new-raised-bed", label: "New raised bed" },
    { value: "existing-bed", label: "Existing raised bed" },
    { value: "in-ground", label: "In-ground garden" },
    { value: "containers", label: "Containers" }
];

export const SOIL_STRATEGY_OPTIONS = [
    { value: "topsoil-compost", label: "70% topsoil / 30% finished compost" },
    { value: "premixed", label: "Premixed raised-bed fill" },
    { value: "balanced", label: "Balanced (60/30/10)" },
    { value: "basic", label: "Basic (70/20/10)" },
    { value: "compost-rich", label: "Compost-rich (45/45/10)" }
];

const mixes = {
    "topsoil-compost": [70, 30, 0],
    balanced: [60, 30, 10],
    basic: [70, 20, 10],
    "compost-rich": [45, 45, 10]
};

const positive = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0;
const round = (value, digits = 1) => Number(value.toFixed(digits));

export function getSoilRecipe(layout, options = {}) {
    const items = layout.items || [];
    const beds = items.filter(item => item.type === "raised-bed");
    const containers = items.filter(item => item.type === "container");
    const bedArea = beds.reduce((area, item) => area + positive(item.width) * positive(item.length), 0);
    const context = SOIL_CONTEXT_OPTIONS.some(option => option.value === options.soilContext)
        ? options.soilContext : bedArea ? "new-raised-bed" : containers.length ? "containers" : "in-ground";
    const requested = options.soilStrategy === "budget" ? "basic" : options.soilStrategy;
    const strategy = SOIL_STRATEGY_OPTIONS.some(option => option.value === requested) ? requested : "balanced";
    const materials = [];
    const guidance = [];
    const add = (id, name, volume, note, category = "Growing Medium") => {
        if (volume > 0 && Number.isFinite(volume)) materials.push({
            id, name, category, quantity: round(volume, 2), volumeCuFt: volume, unit: "cu ft", note
        });
    };
    let title = "Soil test first";
    if (context === "new-raised-bed") {
        title = SOIL_STRATEGY_OPTIONS.find(option => option.value === strategy).label;
        const bedHeight = positive(options.bedHeight) || 12;
        const fillDepth = Math.min(positive(options.soilFillDepthInches) || bedHeight, bedHeight);
        const volume = bedArea * fillDepth / 12;
        add("total-bed-fill", "Total raised-bed fill", volume, `${round(volume / 27, 2)} cubic yards total. This is a subtotal, not an extra purchase.`);
        if (strategy === "premixed") {
            add("premixed-bed-fill", "Premixed raised-bed soil", volume, "Ready-to-use fill labeled for raised beds.");
            guidance.push("Use a ready-to-use raised-bed soil. No separate topsoil or compost is included in this recipe.");
        } else {
            const [soil, compost, aeration] = mixes[strategy];
            add("garden-soil", strategy === "topsoil-compost" ? "Topsoil" : "Garden soil", volume * soil / 100, `${soil}% by volume.`);
            add("compost-fill", "Finished compost", volume * compost / 100, `${compost}% by volume.`);
            add("aeration-fill", "Aeration material", volume * aeration / 100, `${aeration}% by volume.`);
            guidance.push("Mix the listed ingredients by volume. Use finished compost, not fresh manure.");
        }
        guidance.push(volume ? `Fill is estimated from bed area × ${fillDepth} in of soil. Confirm the inside dimensions and planned depth before ordering.` :
            "Add a raised bed to calculate fill quantities.");
    } else if (context === "existing-bed" || context === "in-ground") {
        guidance.push("Keep the soil you already have. Test a representative sample through your local extension office or a soil lab before amending it.");
        guidance.push("This plan does not add fertilizer or lime automatically. Use your test results and crop needs to decide what to apply.");
    }
    if (context === "containers" || containers.length) {
        if (context === "containers") title = "Container potting mix";
        const volume = positive(options.containerVolumeCuFt);
        add("container-mix", "Container potting mix", volume, "Based on your measured total container fill volume.");
        guidance.push("Choose potting mix labeled for containers; do not substitute topsoil or raised-bed fill.");
        if (!volume) guidance.push("Enter your total container fill volume to estimate potting mix. Container counts alone do not tell us how much mix you need.");
    }
    const mulchDepth = positive(options.mulchDepthInches);
    const mulchArea = positive(options.mulchAreaSqFt) || (context.endsWith("bed") ? bedArea : 0);
    if (mulchDepth) {
        add("surface-mulch", "Optional surface mulch", mulchArea * mulchDepth / 12,
            `${mulchArea} sq ft × ${mulchDepth} in deep. Not included in soil fill.`, "Optional Mulch");
        guidance.push(mulchArea ? "Apply optional mulch on the surface after planting. Keep it away from stems." :
            "Enter only the surface area you plan to mulch to get a separate volume estimate.");
    }
    return { context, strategy, title, guidance, materials };
}
