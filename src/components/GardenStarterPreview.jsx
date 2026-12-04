import { generateGardenLayout } from "../utils/gardenLayoutEngine.js";
import "./GardenStarterPreview.css";

export function ScaledGardenMap({ layout, unit = "ft", width, length, label, children }) {
    const plotWidth = layout?.spaceWidth || Number(width);
    const plotLength = layout?.spaceLength || Number(length);
    if (!(plotWidth > 0 && plotLength > 0)) return null;
    // A minimum axis keeps very narrow plots visible without distorting the plot.
    const viewWidth = Math.max(plotWidth, plotLength / 4);
    const viewLength = Math.max(plotLength, plotWidth / 4);
    return (
        <figure className="garden-starter-map">
            <svg role="img" aria-label={label} viewBox={`0 0 ${viewWidth} ${viewLength}`}>
                <rect x="0" y="0" width={plotWidth} height={plotLength} className="garden-starter-area" />
                {layout?.items.map((item) => (
                    <rect key={item.id} x={item.x} y={item.y} width={item.width} height={item.length} className="garden-starter-item">
                        <title>{item.name}</title>
                    </rect>
                ))}
                {layout?.obstacles?.map((item) => (
                    <rect key={item.id} x={item.x} y={item.y} width={item.width} height={item.length} className="garden-starter-obstacle">
                        <title>{item.name}</title>
                    </rect>
                ))}
            </svg>
            <figcaption>
                <strong>{width} × {length} {unit}</strong>
                {children}
            </figcaption>
        </figure>
    );
}

export function GardenStarterPreview({ designSpace }) {
    const { width, length, unit = "ft" } = designSpace;
    const indoors = designSpace.spaceType === "indoor";
    const layout = indoors ? null : generateGardenLayout({
        ...designSpace,
        features: designSpace.featuresConfirmed || designSpace.features?.length
            ? designSpace.features
            : ["raised-beds"],
        buildOptions: {
            bedWidth: 4,
            bedLength: 8,
            maxRaisedBeds: 2,
            ...designSpace.buildOptions
        }
    });
    const beds = layout?.stats.raisedBedCount || 0;
    const obstacles = layout?.obstacles.length || 0;
    return (
        <section className="garden-starter-card" aria-label="Preliminary layout">
            <h3>See what fits</h3>
            <p>Preliminary layout from your confirmed measurements. This is a preview, not a saved build plan.</p>
            <ScaledGardenMap layout={layout} width={width} length={length} unit={unit}
                label={indoors ? "Scaled indoor floor footprint" : "Scaled preliminary outdoor garden layout"}
            >
                {indoors
                    ? <span>Open floor footprint. Plant choices will determine indoor placement.</span>
                    : <>
                        <span>{beds ? `${beds} example raised bed${beds === 1 ? "" : "s"}` : "No raised beds placed"}</span>
                        {beds > 0 && <span>{Number((layout.stats.walkwayWidth / (unit === "m" ? 3.28084 : 1)).toFixed(2))} {unit} planned aisles between beds</span>}
                        {obstacles > 0 && <span className="garden-starter-legend">Dashed boxes: marked obstacles (approximate)</span>}
                    </>}
            </ScaledGardenMap>
            {!indoors && !beds && layout?.warnings.some((warning) => warning.includes("raised-bed") || warning.includes("raised beds"))
                && <p>Try a smaller bed or adjust the measured space and marked obstacles in the designer.</p>}
        </section>
    );
}

const example = {
    spaceWidth: 12,
    spaceLength: 10,
    items: [{ id: "example-bed", x: 2, y: 3, width: 8, length: 4, name: "4 × 8 ft raised bed" }]
};

export function GardenExamplePlan() {
    return (
        <details className="garden-starter-card garden-example-card">
            <summary>
                <strong>See an example garden plan</strong>
                <span>Preview a scaled layout and the materials it takes to build.</span>
            </summary>
            <ScaledGardenMap layout={example} width={12} length={10} label="An eight-by-four-foot bed centered in a twelve-by-ten-foot garden">
                <span>4 × 8 ft raised bed, with room to walk around it</span>
            </ScaledGardenMap>
            <h3>Example materials</h3>
            <ul>
                <li>32 cubic feet of fill for a bed that measures 4 × 8 ft inside and has 12 inches of fill depth</li>
                <li>Boards and corner supports, sized to your final measurements</li>
                <li>Exterior screws for assembly</li>
            </ul>
            <p>Example only. Opening this preview does not change your garden.</p>
        </details>
    );
}
