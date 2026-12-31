import assert from "node:assert/strict";
import test from "node:test";
import { apiUrl } from "../src/lib/apiUrl.js";

test("web builds keep same-origin API paths", () => {
    assert.equal(apiUrl("/api/plants"), "/api/plants");
});
