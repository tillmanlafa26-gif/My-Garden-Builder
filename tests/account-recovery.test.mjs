import test from "node:test";
import assert from "node:assert/strict";
import { AuthClient } from "@supabase/supabase-js";
import {
    RESET_PATH, RESET_REQUEST_MESSAGE, createRecoveryStorage, getResetCallback,
    isRecoveryPage, requestPasswordReset, validateResetPassword, verifyRecoveryCode
} from "../src/services/accountRecovery.js";

const origin = "https://garden.test";

test("recovery routes match exactly and refuse errors or ambiguous callbacks", () => {
    assert.equal(isRecoveryPage("/account/recovery"), true);
    assert.equal(isRecoveryPage("/account/reset-password/"), true);
    assert.equal(isRecoveryPage("/account/reset-password/anything-else"), false);
    assert.deepEqual(getResetCallback(new URL(RESET_PATH + "?code=abc&sb_flow_id=flow", origin)),
        { code: "abc", flowId: "flow" });
    for (const tail of ["", "?code=one&code=two", "?error=expired&code=abc",
        "?code=abc&sb_flow_id=one&sb_flow_id=two", "#type=recovery&access_token=never-accepted"]) {
        assert.equal(getResetCallback(new URL(RESET_PATH + tail, origin)).code, null);
    }
});

test("password reset request never discloses whether an address has an account", async () => {
    for (const getResult of [() => ({}), () => ({ error: { code: "user_not_found" } }),
        () => { throw new Error("service unavailable"); }]) {
        const auth = { resetPasswordForEmail(email, { redirectTo }) {
            assert.equal(email, "nobody@example.test");
            assert.equal(redirectTo, origin + RESET_PATH);
            return getResult();
        } };
        assert.equal(await requestPasswordReset(auth, " nobody@example.test ", origin), RESET_REQUEST_MESSAGE);
    }
});

test("password updates require a verified recovery session, not normal sign-in", async () => {
    let called = 0;
    const auth = {
        exchangeCodeForSession: async () => ({ data: { session: {}, redirectType: null } }),
        signOut: async () => { called++; },
        updateUser: async () => assert.fail("must not update")
    };
    assert.equal(await verifyRecoveryCode(auth, {}), null);
    assert.equal(await verifyRecoveryCode(auth, { code: "not-a-recovery-code" }), null);
    assert.equal(called, 1);
});

test("validation preserves spaces and requires password confirmation", () => {
    assert.match(validateResetPassword("short", "short"), /at least 8/);
    assert.match(validateResetPassword("a secure password ", "a secure password"), /don't match/);
    assert.equal(validateResetPassword("a secure password ", "a secure password "), "");
});

test("Supabase SDK recovery round trip with mocked Auth server and separate tabs", async () => {
    const local = new Map();
    const storage = {
        getItem: (key) => local.get(key) ?? null,
        setItem: (key, value) => local.set(key, value),
        removeItem: (key) => local.delete(key)
    };
    const storageKey = "garden-recovery-test";
    const events = [];
    let challenge;
    const user = { id: "u", email: "nobody@example.test" };
    const payload = { access_token: "mock-only", refresh_token: "refresh-mock-only", expires_in: 3600, user };
    const makeAuth = () => new AuthClient({
        url: "https://auth.example.test/auth/v1",
        storageKey, storage: createRecoveryStorage(storage, storageKey),
        persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: "pkce",
        fetch: async (url, options) => {
            const path = new URL(url).pathname;
            const body = options.body ? JSON.parse(options.body) : null;
            events.push(path);
            if (path.endsWith("/recover")) {
                assert.equal(new URL(url).searchParams.get("redirect_to"), origin + RESET_PATH);
                assert.equal(body.code_challenge_method, "s256");
                challenge = body.code_challenge;
                return Response.json({});
            }
            if (path.endsWith("/token")) {
                const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.code_verifier));
                assert.equal(Buffer.from(hash).toString("base64url"), challenge);
                assert.equal(body.auth_code, "test-code");
                return Response.json(payload);
            }
            if (path.endsWith("/user")) {
                assert.equal(options.method, "PUT");
                assert.equal(body.password, "new-test-password");
                return Response.json(user);
            }
            if (path.endsWith("/logout")) return new Response(null, { status: 204 });
            assert.fail("Unexpected test request " + path);
        }
    });
    await requestPasswordReset(makeAuth(), user.email, origin);
    assert.ok([...local.keys()].length > 0);
    assert.ok([...local.keys()].every((key) => key.endsWith("-code-verifier")));
    const update = await verifyRecoveryCode(makeAuth(), { code: "test-code" });
    assert.equal(typeof update, "function");
    assert.ok(!local.has(storageKey));
    await update("new-test-password");
    assert.deepEqual(events, ["/auth/v1/recover", "/auth/v1/token", "/auth/v1/user", "/auth/v1/logout"]);
    assert.ok(!local.has(storageKey));
});
