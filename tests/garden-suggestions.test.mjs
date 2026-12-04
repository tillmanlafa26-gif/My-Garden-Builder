import assert from "node:assert/strict";
import test from "node:test";
import { submitGardenSuggestion, validateSuggestion } from "../src/utils/gardenSuggestions.js";

test("suggestions must have a valid category and a meaningful message", () => {
    assert.match(validateSuggestion("public-post", "This is a useful test."), /type/);
    assert.match(validateSuggestion("idea", "  \nshort  "), /10 and 2,000/);
    assert.match(validateSuggestion("idea", "a".repeat(2001)), /10 and 2,000/);
    assert.equal(validateSuggestion("problem", "   The planner froze.  "), "");
    assert.equal(validateSuggestion("other", "🌱".repeat(2000)), "");
});

test("submissions send only category, text and the retry key", async () => {
    const request = { category: "idea", message: "  Please add a narrow bed. ", requestId: "id-1", email: "not transmitted" };
    await submitGardenSuggestion({ rpc(procedure, args) {
        assert.equal(procedure, "submit_garden_suggestion");
        assert.deepEqual(args, {
            p_category: "idea",
            p_message: "Please add a narrow bed.",
            p_request_id: "id-1"
        });
        return { data: true, error: null };
    } }, request);
});

test("permission, rate-limit, and lack of confirmation produce actionable failures", async () => {
    const request = { category: "problem", message: "The planner stopped working.", requestId: "test" };
    const client = (code) => ({ rpc: async () => ({ data: null, error: code ? { code } : null }) });
    await assert.rejects(submitGardenSuggestion(client("P0001"), request), /three suggestions/);
    await assert.rejects(submitGardenSuggestion(client("42501"), request), /Sign in/);
    await assert.rejects(submitGardenSuggestion(client("PGRST202"), request), /isn’t available/);
    await assert.rejects(submitGardenSuggestion(client(), request), /couldn’t be confirmed/);
});
