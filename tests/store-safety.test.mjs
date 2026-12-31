import assert from "node:assert/strict";
import test from "node:test";
import { profileNeedsTerms } from "../src/utils/termsAcceptance.js";
import { TERMS_VERSION } from "../src/data/storeContact.js";
import { applyCors, withCors } from "../backend/lib/cors.js";

test("legacy profiles without a terms column are not blocked", () => {
    assert.equal(profileNeedsTerms({ id: "1", date_of_birth: "1990-01-01" }), false);
});

test("signed-in members must accept the current terms version", () => {
    assert.equal(profileNeedsTerms({
        id: "1",
        terms_accepted_at: null,
        terms_version: null
    }), true);
    assert.equal(profileNeedsTerms({
        id: "1",
        terms_accepted_at: "2026-12-31T00:00:00Z",
        terms_version: TERMS_VERSION
    }), false);
});

test("native Capacitor origins receive CORS headers", () => {
    const headers = {};
    const response = {
        setHeader(name, value) {
            headers[name] = value;
        }
    };

    assert.equal(applyCors({ headers: { origin: "https://localhost" } }, response), true);
    assert.equal(headers["Access-Control-Allow-Origin"], "https://localhost");
    assert.equal(applyCors({ headers: { origin: "https://evil.example" } }, response), false);
});

test("CORS wrapper answers preflight without calling the API handler", async () => {
    let called = false;
    const handler = withCors(async () => {
        called = true;
    });
    const headers = {};
    const response = {
        statusCode: 0,
        setHeader(name, value) {
            headers[name] = value;
        },
        end() {}
    };

    await handler({
        method: "OPTIONS",
        headers: { origin: "https://localhost" }
    }, response);

    assert.equal(called, false);
    assert.equal(response.statusCode, 204);
});
