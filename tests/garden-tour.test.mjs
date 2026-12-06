import test from "node:test";
import assert from "node:assert/strict";
import {
    adjacentGardenTourStep,
    GARDEN_TOUR_OPEN_EVENT,
    GARDEN_TOUR_STATUS_KEY,
    gardenTourSteps,
    hasSeenGardenTour,
    rememberGardenTour,
    shouldOfferGardenTour
} from "../src/utils/gardenTour.js";

test("new visitors get a non-blocking invitation once on Home, not directly in the designer", () => {
    const values = new Map();
    const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
    const offer = (pathname, isOpen = false) => shouldOfferGardenTour({ pathname, hasSeen: hasSeenGardenTour(storage), isOpen });
    assert.equal(offer("/"), true);
    assert.equal(offer("/designer"), false);
    assert.equal(offer("/", true), false);

    // Shared dismissal path used for Not now, Escape, Skip tour, and finishing.
    rememberGardenTour(storage);
    assert.equal(storage.getItem(GARDEN_TOUR_STATUS_KEY), "seen");
    assert.equal(offer("/"), false);
});

test("blocked browser storage does not prevent the tour or skipping it", () => {
    const blockedStorage = {
        getItem() { throw new Error("Storage unavailable"); },
        setItem() { throw new Error("Storage unavailable"); }
    };
    assert.equal(hasSeenGardenTour(blockedStorage), false);
    assert.doesNotThrow(() => rememberGardenTour(blockedStorage));
    assert.equal(shouldOfferGardenTour({ pathname: "/", hasSeen: true, isOpen: false }), false);
});

test("menu replay uses the existing event and step navigation stays in range", () => {
    assert.equal(GARDEN_TOUR_OPEN_EVENT, "garden-open-onboarding");
    assert.equal(adjacentGardenTourStep(0, -1), 0);
    assert.equal(adjacentGardenTourStep(0, 1), 1);
    assert.equal(adjacentGardenTourStep(1, -1), 0);
    const last = gardenTourSteps.length - 1;
    assert.equal(adjacentGardenTourStep(last, 1), last);
});

test("the guide matches the current build-first workflow and optional account", () => {
    assert.deepEqual(gardenTourSteps.map((step) => step.id), ["measure", "photo", "preview", "materials", "account"]);
    const text = gardenTourSteps.flatMap(({ description, tip }) => [description, tip]).join(" ");
    for (const feature of [
        "Enter Dimensions", "Use Your Camera", "four corners", "keep-clear sizes",
        "Plant choices are optional", "Environment", "Features", "Continue to Build Instructions", "My Garden",
        "bag counts", "print your plan", "18 and older", "rolling 12-month period",
        "Suggestion Box", "How to Use"
    ]) assert.ok(text.includes(feature), feature);
});
