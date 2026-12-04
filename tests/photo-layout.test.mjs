import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateGardenLayout } from "../src/utils/gardenLayoutEngine.js";
import {
    getPhotoLayoutObstacles,
    getValidLayoutQuad,
    mapUnitPointToQuad,
    photoPointToMeasuredUnit
} from "../src/utils/gardenPhotoGeometry.js";

const areaPoints = [
    { xPercent: 21, yPercent: 18 },
    { xPercent: 74, yPercent: 12 },
    { xPercent: 94, yPercent: 84 },
    { xPercent: 7, yPercent: 89 }
];

function mappedPhoto(u, v) {
    return {
        markup: {
            areaPoints,
            obstacles: [{ type: "tree", ...mapUnitPointToQuad(u, v, areaPoints) }]
        }
    };
}

function intersects(a, b) {
    return a.x < b.x + b.width && b.x < a.x + a.width &&
        a.y < b.y + b.length && b.y < a.y + a.length;
}

describe("photo-guided garden layout", () => {
    it("projects a mark back into the same measured coordinates as the overlay", () => {
        const rectified = photoPointToMeasuredUnit(mapUnitPointToQuad(0.28, 0.71, areaPoints), getValidLayoutQuad(areaPoints));
        assert.ok(Math.abs(rectified.u - 0.28) < 1e-6);
        assert.ok(Math.abs(rectified.v - 0.71) < 1e-6);
    });

    it("ignores marks outside the confirmed footprint and rejects degenerate boundaries", () => {
        assert.deepEqual(getPhotoLayoutObstacles({ markup: {
            areaPoints,
            obstacles: [{ xPercent: 0, yPercent: 0 }]
        } }, 16, 16), []);
        assert.equal(getValidLayoutQuad(Array(4).fill(areaPoints[0])), null);
    });

    it("keeps all build items clear of marked obstacles and within the measured boundary", () => {
        const space = {
            width: 24, length: 21, unit: "ft",
            features: ["raised-beds", "compost", "trellis", "irrigation", "containers"],
            spacePhoto: mappedPhoto(0.17, 0.14)
        };
        const photoLayout = generateGardenLayout({ ...space, usePhotoLayout: true });
        const manual = generateGardenLayout({ ...space, usePhotoLayout: false });
        assert.equal(photoLayout.photoMapped, true);
        assert.equal(photoLayout.obstacles.length, 1);
        assert.ok(photoLayout.items.length > 0);
        assert.ok(manual.items.some((item) => intersects(item, photoLayout.obstacles[0])));
        assert.equal(manual.obstacles.length, 0);
        for (const item of photoLayout.items) {
            assert.ok(!intersects(item, photoLayout.obstacles[0]), item.name);
            assert.ok(item.x >= 0 && item.y >= 0, item.name);
            assert.ok(item.x + item.width <= 24 && item.y + item.length <= 21, item.name);
        }
    });

    it("reports when a valid footprint has no room for the requested beds", () => {
        const layout = generateGardenLayout({
            width: 10, length: 6,
            features: ["raised-beds"],
            spacePhoto: mappedPhoto(0.5, 0.5),
            usePhotoLayout: true
        });
        assert.equal(layout.stats.raisedBedCount, 0);
        assert.ok(layout.warnings.some((warning) => /No raised beds/.test(warning)));
    });

    it("uses the measured metric footprint instead of inferring size from photo pixels", () => {
        const layout = generateGardenLayout({
            width: 4, length: 3, unit: "m",
            features: ["raised-beds"],
            spacePhoto: mappedPhoto(0.5, 0.5),
            usePhotoLayout: true
        });
        assert.equal(layout.spaceWidth, 13.12);
        assert.equal(layout.spaceLength, 9.84);
        assert.ok(Math.abs(layout.obstacles[0].x - (2 * 3.28084 - 1.5)) < 1e-6);
    });
});

it("honors actual keep-clear dimensions entered for a marked obstacle", () => {
    const photo = mappedPhoto(0.5, 0.5);
    Object.assign(photo.markup.obstacles[0], { keepClearWidthFeet: "7", keepClearLengthFeet: "5" });
    const [obstacle] = getPhotoLayoutObstacles(photo, 20, 16);
    assert.ok(Math.abs(obstacle.x - 6.5) < 1e-6);
    assert.ok(Math.abs(obstacle.y - 5.5) < 1e-6);
    assert.equal(obstacle.width, 7);
    assert.equal(obstacle.length, 5);
});
