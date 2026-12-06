import test from "node:test";
import assert from "node:assert/strict";
import { focusGardenStep } from "../src/utils/focusGardenStep.js";

test("the next heading is resolved after commit, focused before scrolling, and respects reduced motion", (t) => {
    let nextFrame;
    const actions = [];
    const target = {
        focus(options) { actions.push(["focus", options]); },
        scrollIntoView(options) { actions.push(["scroll", options]); }
    };

    const prev = globalThis.window;
    t.after(() => { if (prev === undefined) delete globalThis.window; else globalThis.window = prev; });
    globalThis.window = {
        requestAnimationFrame(callback) { nextFrame = callback; },
        matchMedia(query) { return { matches: query === "(prefers-reduced-motion: reduce)" }; }
    };

    let current = null;
    focusGardenStep(() => current);
    assert.deepEqual(actions, []);
    current = target;
    nextFrame();
    assert.deepEqual(actions, [
        ["focus", { preventScroll: true }],
        ["scroll", { block: "start", behavior: "instant" }]
    ]);

    actions.length = 0;
    focusGardenStep(() => null);
    nextFrame();
    assert.deepEqual(actions, []);
});
