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
