import { getSoilRecipe } from "./soilRecipe.js";
import { planRaisedBedCuts } from "./raisedBedCutList.js";

function roundUp(
    value
) {

    return Math.ceil(
        value
    );

}


function createMaterial({
    id,
    category,
    name,
    quantity,
    unit,
    note = "",
    volumeCuFt
}) {

    return {
        id,
        category,
        name,
        quantity,
        unit,
        note,
        ...(volumeCuFt === undefined ? {} : { volumeCuFt })
    };

}


/* =========================
   SOIL MIXES
========================= */

function getLumberName(
    material
) {

    if (
        material ===
        "pressure-treated"
    ) {

        return "2×6×8 pressure-treated boards";

    }


    if (
        material ===
        "composite"
    ) {

        return "8 ft composite garden boards";

    }


    return "2×6×8 cedar boards";

}


/* =========================
   RAISED BEDS
========================= */

function calculateRaisedBedMaterials(
    raisedBeds,
    buildOptions,
    lumberCutList,
    courses
) {

    if (
        raisedBeds.length ===
        0
    ) {

        return [];

    }


    const heightInches =
        Number(
            buildOptions.bedHeight
        ) ||
        12;


    const material =
        buildOptions.bedMaterial ||
        "cedar";


    const materials = [];


    /* =========================
       BED STRUCTURE
    ========================= */

    if (
        material ===
        "metal"
    ) {

        materials.push(

            createMaterial({

                id:
                    "metal-bed-kits",

                category:
                    "Raised Beds",

                name:
                    "Metal raised-bed kits",

                quantity:
                    raisedBeds.length,

                unit:
                    raisedBeds.length ===
                    1
                        ? "kit"
                        : "kits",

                note:
                    `Sized approximately ${buildOptions.bedLength || 8} × ${buildOptions.bedWidth || 4} ft and ${heightInches} in high.`

            })

        );

    } else {

        const boardsNeeded = lumberCutList?.stockBoards.length ?? 0;
        const needsLongerStock = Boolean(lumberCutList?.overlengthIn.length);
        if (boardsNeeded > 0) materials.push(createMaterial({
            id: "raised-bed-lumber",
            category: "Lumber",
            name: getLumberName(material),
            quantity: boardsNeeded,
            unit: boardsNeeded === 1 ? "board" : "boards",
            note: `${courses} nominal 6 in course${courses === 1 ? "" : "s"}; cut-based count with saw kerf.${needsLongerStock ? " This count excludes pieces that need longer stock." : ""}`
        }));

        const postBoards =
            raisedBeds.length;


        materials.push(

            createMaterial({

                id:
                    "raised-bed-posts",

                category:
                    "Lumber",

                name:
                    "4×4×8 corner-post boards",

                quantity:
                    postBoards,

                unit:
                    postBoards ===
                    1
                        ? "board"
                        : "boards",

                note:
                    "Cut into short corner supports."

            })

        );


        const estimatedScrews =
            raisedBeds.length *
            16 *
            courses;


        const screwBoxes =
            Math.max(
                1,
                roundUp(
                    estimatedScrews /
                    100
                )
            );


        materials.push(

            createMaterial({

                id:
                    "raised-bed-screws",

                category:
                    "Hardware",

                name:
                    "3 in exterior deck screws",

                quantity:
                    screwBoxes,

                unit:
                    screwBoxes ===
                    1
                        ? "100-count box"
                        : "100-count boxes",

                note:
                    `Approximately ${estimatedScrews} screws estimated.`

            })

        );

    }


    return materials;

}


/* =========================
   TRELLIS
========================= */

function calculateTrellisMaterials(
    trellises
) {

    if (
        trellises.length ===
        0
    ) {

        return [];

    }


    const width =
        trellises.reduce(
            (
                total,
                item
            ) =>
                total +
                item.width,
            0
        );


    return [

        createMaterial({

            id:
                "trellis-mesh",

            category:
                "Trellis",

            name:
                "Garden trellis mesh or panel",

            quantity:
                roundUp(
                    width
                ),

            unit:
                "linear ft",

            note:
                "Wire panel, garden netting, or another climbing support."

        }),

        createMaterial({

            id:
                "trellis-posts",

            category:
                "Trellis",

            name:
                "Trellis support posts",

            quantity:
                trellises.length *
                2,

            unit:
                "posts",

            note:
                "One support at each end."

        })

    ];

}


/* =========================
   IRRIGATION
========================= */

function calculateIrrigationMaterials(
    layout,
    raisedBeds,
    buildOptions
) {

    const irrigationItems =
        layout.items.filter(
            (item) =>
                item.type ===
                "irrigation"
        );


    if (
        irrigationItems.length ===
        0
    ) {

        return [];

    }


    const rawSupplyDistance = buildOptions.spigotDistanceFeet;
    const supplyDistance = rawSupplyDistance == null || String(rawSupplyDistance).trim() === ""
        ? null : Number(rawSupplyDistance);

    const mainLine =
        irrigationItems.reduce(
            (
                total,
                item
            ) =>
                total +
                item.width,
            0
        );


    const dripLayout =
        raisedBeds.reduce(
            (
                totals,
                bed
            ) => {

                const longSide =
                    Math.max(
                        bed.width,
                        bed.length
                    );


                const shortSide =
                    Math.min(
                        bed.width,
                        bed.length
                    );


                /*
                    Approximate one drip run every
                    18 inches across the short side,
                    with each run following the long
                    side of the bed.
                */

                const lineCount =
                    Math.max(
                        1,
                        Math.ceil(
                            shortSide /
                            1.5
                        )
                    );


                totals.linearFeet +=
                    longSide *
                    lineCount;


                totals.lineCount +=
                    lineCount;


                return totals;

            },
            {
                linearFeet: 0,
                lineCount: 0
            }
        );


    const tubing =
        (
            mainLine +
            dripLayout.linearFeet
        ) *
        1.1;


    return [

        createMaterial({

            id:
                "irrigation-tubing",

            category:
                "Irrigation",

            name:
                "Irrigation / drip tubing",

            quantity:
                roundUp(
                    tubing
                ),

            unit:
                "linear ft",

            note:
                "Includes approximately 10% extra."

        }),

        createMaterial({

            id:
                "irrigation-connectors",

            category:
                "Irrigation",

            name:
                "Drip fittings / connectors",

            quantity:
                Math.max(
                    2,
                    dripLayout.lineCount *
                        2
                ),

            unit:
                "fittings",

            note:
                "Starter estimate for drip-line starts and ends at approximately 18 in spacing."

        }),

        createMaterial({

            id:
                "irrigation-timer",

            category:
                "Irrigation",

            name:
                "Hose timer",

            quantity:
                1,

            unit:
                "timer",
            note: "Skip a separate timer if your compatible kit already includes one."

        }),

        createMaterial({

            id:
                "pressure-regulator",

            category:
                "Irrigation",

            name:
                "Drip pressure regulator",

            quantity:
                1,

            unit:
                "regulator",
            note: "Match the pressure to the drip kit. Skip a separate regulator if included."

        }),
        createMaterial({
            id: "drip-filter", category: "Irrigation", name: "Compatible drip filter",
            quantity: 1, unit: "filter",
            note: "Match the filtration rating and fittings to your drip kit; skip if already included."
        }),
        createMaterial({
            id: "backflow-protection", category: "Irrigation", name: "Backflow protection (verify requirements)",
            quantity: 1, unit: "device",
            note: "Confirm the appropriate device with the manufacturer and local water authority. Do not duplicate an approved compatible device already installed."
        }),
        ...(Number.isFinite(supplyDistance) && supplyDistance > 0 ? [createMaterial({
            id: "irrigation-supply-line", category: "Irrigation", name: "Water-source supply hose or line",
            quantity: Math.ceil(supplyDistance), unit: "ft",
            note: "Separate from in-garden tubing. Based on your measured route; verify fittings and practical slack before buying."
        })] : [])

    ];

}


/* =========================
   OTHER FEATURES
========================= */

function calculateOtherMaterials(
    layout
) {

    const materials = [];


    const compost =
        layout.items.filter(
            (item) =>
                item.type ===
                "compost"
        );


    const containers =
        layout.items.filter(
            (item) =>
                item.type ===
                "container"
        );


    const vertical =
        layout.items.filter(
            (item) =>
                item.type ===
                "vertical"
        );


    const hydro =
        layout.items.filter(
            (item) =>
                item.type ===
                "hydroponic"
        );


    if (
        compost.length >
        0
    ) {

        materials.push(

            createMaterial({

                id:
                    "compost-bin",

                category:
                    "Compost",

                name:
                    "3×3 compost enclosure",

                quantity:
                    compost.length,

                unit:
                    compost.length ===
                    1
                        ? "bin"
                        : "bins"

            })

        );

    }


    if (
        containers.length >
        0
    ) {

        materials.push(

            createMaterial({

                id:
                    "containers",

                category:
                    "Containers",

                name:
                    "Plant containers with drainage",

                quantity:
                    containers.length,

                unit:
                    "containers"

            })

        );

    }


    if (
        vertical.length >
        0
    ) {

        const width =
            vertical.reduce(
                (
                    total,
                    item
                ) =>
                    total +
                    item.width,
                0
            );


        materials.push(

            createMaterial({

                id:
                    "vertical-frame",

                category:
                    "Vertical Growing",

                name:
                    "Vertical support/frame",

                quantity:
                    roundUp(
                        width
                    ),

                unit:
                    "linear ft"

            })

        );

    }


    if (
        hydro.length >
        0
    ) {

        materials.push(

            createMaterial({

                id:
                    "hydro-reservoir",

                category:
                    "Hydroponics",

                name:
                    "Growing reservoir",

                quantity:
                    hydro.length,

                unit:
                    "reservoir"

            }),

            createMaterial({

                id:
                    "hydro-water-pump",

                category:
                    "Hydroponics",

                name:
                    "Water pump",

                quantity:
                    hydro.length,

                unit:
                    "pump"

            }),

            createMaterial({

                id:
                    "hydro-air-pump",

                category:
                    "Hydroponics",

                name:
                    "Air pump",

                quantity:
                    hydro.length,

                unit:
                    "pump"

            })

        );

    }


    return materials;

}


/* =========================
   MAIN CALCULATOR
========================= */

export function calculateGardenMaterials(
    layout,
    buildOptions = {}
) {

    if (
        !layout ||
        !Array.isArray(
            layout.items
        )
    ) {

        return null;

    }


    const raisedBeds =
        layout.items.filter(
            (item) =>
                item.type ===
                "raised-bed"
        );


    const trellises =
        layout.items.filter(
            (item) =>
                item.type ===
                "trellis"
        );


    const courses = Math.max(1, Math.ceil((Number(buildOptions.bedHeight) || 12) / 6));
    const lumberCutList = raisedBeds.length && buildOptions.bedMaterial !== "metal"
        ? planRaisedBedCuts(raisedBeds, courses)
        : null;
    const soilRecipe = getSoilRecipe(layout, buildOptions);
    const materials = [

        ...calculateRaisedBedMaterials(
            raisedBeds,
            buildOptions,
            lumberCutList,
            courses
        ),

        ...calculateTrellisMaterials(
            trellises
        ),

        ...calculateIrrigationMaterials(
            layout,
            raisedBeds,
            buildOptions
        ),

        ...calculateOtherMaterials(
            layout
        ),
        ...soilRecipe.materials

    ];


    const categories =
        [
            ...new Set(
                materials.map(
                    (item) =>
                        item.category
                )
            )
        ];


    return {

        version:
            4,

        soilRecipe,

        lumberCutList,

        buildOptions,

        assumptions: {

            raisedBedHeightInches:
                Number(
                    buildOptions.bedHeight
                ) ||
                12,

            raisedBedMaterial:
                buildOptions.bedMaterial ||
                "cedar",

            bedLength:
                Number(
                    buildOptions.bedLength
                ) ||
                8,

            bedWidth:
                Number(
                    buildOptions.bedWidth
                ) ||
                4,

            walkwayWidth:
                Number(
                    buildOptions.walkwayWidth
                ) ||
                3,

            soilStrategy: soilRecipe.strategy

        },

        categories,

        materials

    };

}