import { test } from "node:test";
import assert from "node:assert/strict";
import { generateIndoorLayout } from "../src/utils/indoorLayoutEngine.js";

test("an empty indoor footprint still yields a measured layout without choosing plants", () => {
    const layout = generateIndoorLayout({ width: 6, length: 4, height: 6, indoorSpaceType: "floor" });
    assert.ok(layout);
    assert.deepEqual(layout.placements, []);
    assert.equal(layout.dimensionsInches.width, 72);
    assert.equal(layout.dimensionsInches.length, 48);
});

test("a supplemental light match adds a fixture to the indoor plan", () => {
    const layout = generateIndoorLayout({
        width: 6, length: 4, height: 6, indoorSpaceType: "floor",
        selectedPlants: ["spider-plant"], sunlight: "full",
        supplementalLightPlantIds: ["spider-plant"],
    });
    assert.equal(layout.placements[0].plantId, "spider-plant");
    assert.equal(layout.placements[0].needsGrowLight, true);
    assert.ok(layout.growLights.length > 0);
});
