import assert from "node:assert/strict";
import test from "node:test";
import { calculateGardenMaterials } from "../src/utils/materialsCalculator.js";
import { getBagCount } from "../src/utils/raisedBedCutList.js";

const bed = { type: "raised-bed", width: 4, length: 8 };
const plan = (options, items = [bed]) => calculateGardenMaterials({ items }, options);
const row = (plan, id) => plan.materials.find(item => item.id === id);

test("70/30 splits the exact fill and mulch stays separate", () => {
    const materialPlan = plan({ bedHeight: 12, soilStrategy: "topsoil-compost", mulchDepthInches: 2 });
    assert.equal(materialPlan.version, 4);
    assert.equal(row(materialPlan, "total-bed-fill").volumeCuFt, 32);
    assert.equal(row(materialPlan, "garden-soil").volumeCuFt, 22.4);
    assert.equal(row(materialPlan, "compost-fill").volumeCuFt, 9.6);
    assert.equal(row(materialPlan, "aeration-fill"), undefined);
    assert.equal(getBagCount(row(materialPlan, "surface-mulch").volumeCuFt, 2), 3);
});
test("premixed soil is one purchase; existing and in-ground plans defer to soil tests", () => {
    const premixed = plan({ soilStrategy: "premixed" });
    assert.equal(row(premixed, "premixed-bed-fill").volumeCuFt, 32);
    assert.equal(row(premixed, "garden-soil"), undefined);
    for (const soilContext of ["existing-bed", "in-ground"]) {
        const existing = plan({ soilContext });
        assert.equal(row(existing, "total-bed-fill"), undefined);
        assert.match(existing.soilRecipe.guidance.join(" "), /soil lab.*fertilizer or lime automatically/);
    }
});
test("container materials need a measured fill volume instead of guessing from count", () => {
    const item = { type: "container", width: 2, length: 2 };
    assert.equal(row(plan({}, [item]), "container-mix"), undefined);
    const measured = plan({ containerVolumeCuFt: 3.1 }, [item]);
    assert.equal(row(measured, "container-mix").volumeCuFt, 3.1);
    assert.equal(getBagCount(row(measured, "container-mix").volumeCuFt, 1.5), 3);
});

test("irrigation supply and equipment are listed separately from in-garden tubing", () => {
    const items = [bed, { type: "irrigation", width: 8, length: 1 }];
    const base = plan({ spigotDistanceFeet: "" }, items);
    assert.equal(row(base, "irrigation-supply-line"), undefined);
    assert.equal(row(plan({ spigotDistanceFeet: 0 }, items), "irrigation-supply-line"), undefined);
    const measured = plan({ spigotDistanceFeet: "12.5" }, items);
    assert.equal(row(measured, "irrigation-supply-line").quantity, 13);
    assert.equal(row(measured, "irrigation-tubing").quantity, row(base, "irrigation-tubing").quantity);
    assert.equal(row(measured, "drip-filter").quantity, 1);
    assert.equal(row(measured, "backflow-protection").quantity, 1);
});

test("soil fill depth can be shallower than the sidewalls", () => {
    const shallow = plan({ bedHeight: 18, soilFillDepthInches: 9, soilStrategy: "topsoil-compost" });
    assert.equal(row(shallow, "total-bed-fill").volumeCuFt, 24);
    assert.equal(row(plan({ bedHeight: 18 }, [bed]), "total-bed-fill").volumeCuFt, 48);
});
