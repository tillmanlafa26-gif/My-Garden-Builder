import assert from "node:assert/strict";
import test from "node:test";
import { calculateGardenMaterials } from "../src/utils/materialsCalculator.js";
import { generateGardenLayout } from "../src/utils/gardenLayoutEngine.js";
import { getBagCount, planRaisedBedCuts } from "../src/utils/raisedBedCutList.js";
import { describeCutBoards, getCutWarning, openPrintableGardenPlan } from "../src/utils/printGardenPlan.js";

test("a generated 5 × 5 ft cedar bed needs four separate 8 ft stock boards", () => {
    const options = { bedWidth: 5, bedLength: 5, bedHeight: 6, bedMaterial: "cedar", maxRaisedBeds: 1 };
    const layout = generateGardenLayout({
        width: 12, length: 12, unit: "ft", features: ["raised-beds"], designGoal: "balanced", buildOptions: options
    });
    assert.equal(layout.items.filter(item => item.type === "raised-bed").length, 1);
    const materials = calculateGardenMaterials(layout, options);
    const lumber = materials.materials.find(item => item.id === "raised-bed-lumber");
    assert.equal(lumber.quantity, 4);
    assert.deepEqual(materials.lumberCutList.stockBoards.map(board => board.cutsIn), [[60], [60], [60], [60]]);
    assert.deepEqual(describeCutBoards(materials.lumberCutList), ["4 boards: 60 in"]);
});

test("kerf prevents two 48 in pieces from one 96 in board and allows shorter pieces to share one", () => {
    const cutList = planRaisedBedCuts([{ width: 4, length: 3 }], 1);
    assert.equal(cutList.stockBoards.length, 2);
    assert.ok(cutList.stockBoards.every(board => board.remainingIn === 11.75));
    const square = planRaisedBedCuts([{ width: 4, length: 4 }], 1);
    assert.equal(square.stockBoards.length, 4);
});

test("exact 8 ft cuts fit and overlong cuts are reported without inflating stock counts", () => {
    const cutList = planRaisedBedCuts([{ width: 8, length: 9 }], 1);
    assert.equal(cutList.stockBoards.length, 2);
    assert.deepEqual(cutList.stockBoards.map(board => board.remainingIn), [0, 0]);
    assert.deepEqual(cutList.overlengthIn, [108, 108]);
    assert.match(getCutWarning(cutList), /2 pieces need stock longer than 8 ft/);
});

test("very large cut lists don't lock the planner", () => {
    assert.equal(planRaisedBedCuts([{ width: 4, length: 4 }], 1e10).tooManyCuts, true);
});

test("bag counts round up with unrounded product volume and don't count total fill twice", () => {
    const layout = { items: [{ type: "raised-bed", width: 4, length: 8 }] };
    const materials = calculateGardenMaterials(layout, { bedHeight: 12 }).materials;
    assert.equal(materials.find(item => item.id === "total-bed-fill").quantity, 32);
    const soil = materials.find(item => item.id === "garden-soil");
    assert.equal(getBagCount(soil.volumeCuFt, 1), 20);
    assert.equal(getBagCount(soil.volumeCuFt, 2), 10);
    assert.equal(getBagCount(0.3, 0.1), 3);
    assert.equal(getBagCount(2.03, 2), 2);
    assert.equal(getBagCount(2, 0), null);
});


test("print preview includes material and bag quantities, layout keep-clear areas, and instructions", () => {
    const makeElement = tag => ({
        tag, children: [], attrs: {}, textContent: "",
        append(element) { this.children.push(element); },
        addEventListener() {},
        setAttribute(key, value) { this.attrs[key] = value; }
    });
    const document = {
        documentElement: makeElement("html"), body: makeElement("body"),
        head: makeElement("head"), createElement: makeElement,
        createElementNS: (_, tag) => makeElement(tag)
    };
    let printCalls = 0;
    const popup = { document, focus() {}, print() { printCalls++; } };
    const oldWindow = globalThis.window;
    globalThis.window = { open: () => popup };
    try {
        const soil = { id: "garden-soil", name: "Garden soil", quantity: 9, unit: "cu ft" };
        const layout = {
            spaceWidth: 12, spaceLength: 12,
            items: [{ name: "Raised bed", x: 1, y: 1, width: 4, length: 5 }],
            obstacles: [{ name: "Shed", x: 7, y: 4, width: 3, length: 2 }]
        };
        assert.equal(openPrintableGardenPlan({
            layout, materialPlan: { materials: [soil], lumberCutList: planRaisedBedCuts([{ width: 4, length: 5 }], 1) },
            bagRows: [{ material: soil, size: 2, count: 5 }],
            buildPlan: { stages: [{ number: 1, title: "Build bed", steps: ["Check the corners."] }] }
        }), true);
        const allElements = item => [item, ...item.children.flatMap(allElements)];
        const elements = allElements(document.body);
        const contents = elements.map(element => element.textContent).join(" ");
        assert.match(contents, /5 bags of 2 cu ft/);
        assert.match(contents, /O1 · Shed/);
        assert.match(contents, /Check the corners/);
        assert.match(contents, /Raised-bed cut list/);
        assert.ok(elements.some(element => element.attrs["stroke-dasharray"] === "5 3"));
        assert.equal(printCalls, 1);
        globalThis.window = { open: () => null };
        assert.equal(openPrintableGardenPlan({ layout, materialPlan: { materials: [] }, bagRows: [] }), false);
    } finally {
        if (oldWindow === undefined) delete globalThis.window;
        else globalThis.window = oldWindow;
    }
});
