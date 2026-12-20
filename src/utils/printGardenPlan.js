const SVG_NS = "http://www.w3.org/2000/svg";

export function formatInches(value) {
    return `${Number(value.toFixed(2))} in`;
}

export function describeCutBoards(cutList) {
    const groups = new Map();
    for (const { cutsIn } of cutList.stockBoards) {
        const pattern = cutsIn.map(formatInches).join(" + ");
        groups.set(pattern, (groups.get(pattern) || 0) + 1);
    }
    return [...groups].map(([pattern, count]) => `${count} ${count === 1 ? "board" : "boards"}: ${pattern}`);
}

export function getCutWarning(cutList) {
    if (cutList.tooManyCuts) {
        return "This plan has too many cuts to estimate safely. Divide it into smaller builds before buying boards.";
    }
    if (!cutList.overlengthIn.length) return "";
    const lengths = [...new Set(cutList.overlengthIn)].map(formatInches).join(", ");
    const count = cutList.overlengthIn.length;
    return `${count} ${count === 1 ? "piece needs" : "pieces need"} stock longer than 8 ft (${lengths}). ${count === 1 ? "It is" : "They are"} not included in the 8 ft board count.`;
}

function drawLayout(document, parent, layout, add, label = "Layout", unit = "ft") {
    if (!(layout?.spaceWidth > 0 && layout.spaceLength > 0)) return;
    add(parent, "h2", `${label} · ${layout.spaceWidth} × ${layout.spaceLength} ${unit}`);
    const scale = Math.min(600 / layout.spaceWidth, 340 / layout.spaceLength);
    const drawingWidth = layout.spaceWidth * scale;
    const drawingHeight = layout.spaceLength * scale;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `-2 -2 ${drawingWidth + 4} ${drawingHeight + 4}`);
    svg.setAttribute("width", String(Math.max(drawingWidth, 1)));
    svg.setAttribute("height", String(Math.max(drawingHeight, 1)));
    svg.setAttribute("aria-label", "Numbered garden layout");
    svg.setAttribute("role", "img");
    parent.append(svg);
    function shape(type, attrs) {
        const element = document.createElementNS(SVG_NS, type);
        Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, String(value)));
        svg.append(element);
        return element;
    }
    shape("rect", { x: 0, y: 0, width: drawingWidth, height: drawingHeight, fill: "#fff", stroke: "#111" });
    const hasBounds = item => [item.x, item.y, item.width, item.length].every(Number.isFinite) &&
        item.width > 0 && item.length > 0;
    function plot(item, label, obstacle = false) {
        const { x, y, width, length } = item;
        shape("rect", { x: x * scale, y: y * scale, width: width * scale,
            height: length * scale, fill: "none", stroke: obstacle ? "#333" : "#406342",
            ...(obstacle ? { "stroke-width": 2, "stroke-dasharray": "5 3" } : {}) });
        shape("text", { x: (x + width / 2) * scale, y: (y + length / 2) * scale,
            "dominant-baseline": "central", "text-anchor": "middle", "font-size": 12 }).textContent = label;
    }
    const items = (layout.items || []).filter(hasBounds);
    const obstacles = (layout.obstacles || []).filter(hasBounds);
    const legend = add(parent, "ol");
    items.forEach((item, index) => {
        plot(item, String(index + 1));
        add(legend, "li", `${item.name || item.type}: ${item.width} × ${item.length} ${unit}`);
    });
    if (obstacles.length) {
        add(parent, "p", "Dashed boxes indicate areas to keep clear. Verify these areas and access on site.");
        const obstacleLegend = add(parent, "ul");
        obstacles.forEach((item, index) => {
            const label = `O${index + 1}`;
            plot(item, label, true);
            add(obstacleLegend, "li", `${label} · ${item.name || "Keep-clear area"}: ${item.width} × ${item.length} ${unit}`);
        });
    }
}

function drawIndoorLayout(document, parent, layout, add) {
    const dimensions = layout.dimensionsInches || {};
    const drawSurface = (surface, label) => drawLayout(document, parent, {
        spaceWidth: surface.width,
        spaceLength: surface.depth || surface.length || dimensions.length,
        items: (surface.placements || []).map(plant => ({ ...plant, length: plant.depth }))
    }, add, label, "in");
    if (layout.mode === "linear" && layout.levels?.length) {
        [...layout.levels].reverse().forEach(level => drawSurface(level, level.label));
    } else {
        drawSurface({ ...dimensions, placements: layout.placements }, layout.indoorSpaceName || "Indoor layout");
    }
}

export function openPrintableGardenPlan({ layout, indoorLayout, materialPlan, buildPlan, bagRows }) {
    const preview = window.open("", "_blank");
    if (!preview) return false;
    preview.opener = null;
    const { document } = preview;
    document.documentElement.lang = "en";
    document.title = "My Garden Builder · Build and shopping plan";
    const add = (parent, tag, text = "") => {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.append(element);
        return element;
    };
    add(document.head, "style", `
        @page { margin: 15mm; }
        body { max-width: 780px; padding: 16px; margin: auto; color: #111; font: 11pt/1.45 system-ui, sans-serif; }
        h1 { font-size: 21pt; } h2 { font-size: 15pt; border-bottom: 1px solid #888; }
        h3 { font-size: 12pt; } h2, h3 { break-after: avoid; }
        svg { max-width: 100%; height: auto; } li { break-inside: avoid; }
        button { padding: .65rem 1rem; font: inherit; }
        @media print { button { display: none; } body { padding: 0; } }
    `);
    const button = add(document.body, "button", "Print / Save as PDF");
    button.type = "button";
    button.addEventListener("click", () => preview.print());
    add(document.body, "h1", "My Garden Builder · Build and shopping plan");
    if (indoorLayout) drawIndoorLayout(document, document.body, indoorLayout, add);
    else drawLayout(document, document.body, layout, add);
    if (materialPlan.soilRecipe) {
        add(document.body, "h2", "Soil Recipe");
        add(document.body, "h3", materialPlan.soilRecipe.title);
        const guidance = add(document.body, "ul");
        for (const tip of materialPlan.soilRecipe.guidance) add(guidance, "li", tip);
    }
    for (const [title, notes] of [["Before You Build", buildPlan?.sitePlanningNotes], ["Indoor plant spots", buildPlan?.indoorPlacementNotes]]) {
        if (notes?.length) {
            add(document.body, "h2", title);
            const list = add(document.body, "ul");
            for (const tip of notes) add(list, "li", tip);
        }
    }
    add(document.body, "h2", "Materials checklist");
    const list = add(document.body, "ul");
    for (const item of materialPlan.materials) {
        const bag = bagRows.find(row => row.material.id === item.id);
        const bagDetails = bag?.count != null ? ` · ${bag.count} ${bag.count === 1 ? "bag" : "bags"} of ${bag.size} cu ft` : "";
        const note = item.note ? ` · ${item.note}` : "";
        add(list, "li", `${item.id === "total-bed-fill" ? "" : "□ "}${item.quantity} ${item.unit} · ${item.name}${bagDetails}${note}`);
    }
    const cutList = materialPlan.lumberCutList;
    if (cutList) {
        add(document.body, "h2", "Raised-bed cut list");
        add(document.body, "p", "Nominal side lengths. Confirm measurements and corner joinery before cutting. Stock: 8 ft; saw kerf: ⅛ in.");
        const cuts = add(document.body, "ul");
        for (const row of describeCutBoards(cutList)) add(cuts, "li", row);
        const warning = getCutWarning(cutList);
        if (warning) add(document.body, "p", warning);
    }
    if (buildPlan?.stages?.length) {
        add(document.body, "h2", "Build instructions");
        for (const stage of buildPlan.stages) {
            add(document.body, "h3", `${stage.number}. ${stage.title}`);
            if (stage.description) add(document.body, "p", stage.description);
            const steps = add(document.body, "ol");
            for (const step of stage.steps || []) add(steps, "li", step);
        }
    }
    add(document.body, "p", "Planning estimates only. Confirm stock sizes, fit, and site conditions before buying or building.");
    preview.focus();
    preview.print();
    return true;
}
