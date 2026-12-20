import test from "node:test";
import assert from "node:assert/strict";
import {
    MEMBER_DESIGN_LIMIT, MEMBER_DESIGN_PRESETS, memberDesignClasses,
    memberDesignCode, normalizeMemberPage, readMemberDesignCode
} from "../src/utils/memberPage.js";

test("a design code imports just supported visual choices, preserving links and the featured post", () => {
    const current = normalizeMemberPage({
        spotify: { type: "playlist", id: "7makk4oTQel546B0PZlDM5" },
        featuredId: "753e7c7b-040b-447f-b2ea-801555f444cc"
    });
    const draft = { ...current, ...readMemberDesignCode('{"version":1,"accent":"clay","heading":"classic","sections":["posts","about"]}') };
    assert.equal(draft.accent, "clay");
    assert.equal(draft.heading, "classic");
    assert.deepEqual(draft.sections, ["posts", "about"]);
    assert.deepEqual(draft.spotify, current.spotify);
    assert.equal(draft.featuredId, current.featuredId);
});

test("visual code round trips, supports a fenced AI response, and omits account data", () => {
    for (const { code } of MEMBER_DESIGN_PRESETS) {
        const saved = normalizeMemberPage(readMemberDesignCode(JSON.stringify(code)));
        const exported = memberDesignCode(saved);
        const parsed = readMemberDesignCode("```json\n" + exported + "\n```");
        assert.deepEqual(parsed, Object.fromEntries(Object.entries(saved).filter(([key]) => key !== "spotify" && key !== "featuredId")));
        assert.match(memberDesignClasses(saved), new RegExp("accent-" + saved.accent));
    }
});

test("invalid code cannot include executable styling, links, arbitrary markup, or special object keys", () => {
    for (const bad of [
        "https://example.invalid", "[]", "null", "{}", '{"version":2,"accent":"fern"}',
        '{"version":1}', '{"version":1,"__proto__":{"accent":"fern"}}',
        '{"version":1,"customCss":"body{color:red}"}', '{"version":1,"html":"<main>example</main>"}',
        '{"version":1,"spotify":{"type":"playlist","id":"7makk4oTQel546B0PZlDM5"}}',
        '{"version":1,"accent":"fern theme-other"}', '{"version":1,"accent":"url(example.invalid)"}',
        '{"version":1,"cards":"constructor"}', '{"version":1,"spacing":null}',
        '{"version":1,"sections":["posts","posts"]}', '{"version":1,"sections":["news"]}',
        '{"version":1,"sections":["posts",{}]}', "x".repeat(MEMBER_DESIGN_LIMIT + 1)
    ]) assert.throws(() => readMemberDesignCode(bad), bad.slice(0, 100));
    assert.doesNotMatch(memberDesignClasses({ accent: "fern inject", cards: "<b>", theme: "__proto__" }), /inject|<b>|__proto__/);
});
