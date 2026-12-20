import test from "node:test";
import assert from "node:assert/strict";
import { AuthClient } from "@supabase/supabase-js";
import { changeAccountPassword, validatePasswordChange } from "../src/services/accountPassword.js";

const user = { id: "current-user", email: "account@example.invalid" };
const fields = {
    accountId: user.id, current: "old-test-password", password: "new-test-password",
    confirm: "new-test-password"
};
const accountAuth = { getUser: async () => ({ data: { user }, error: null }) };

test("password change validates and preserves whitespace", () => {
    assert.equal(validatePasswordChange("", "a long password", "a long password"), "Enter your current password.");
    assert.match(validatePasswordChange("same-pass", "same-pass", "same-pass"), /different/);
    assert.match(validatePasswordChange("old", "a long password", "different"), /match/);
    assert.equal(validatePasswordChange(" old ", "  new-pass ", "  new-pass "), "");
});

test("a stale or signed-out account cannot start password verification", async () => {
    await assert.rejects(changeAccountPassword({
        ...fields, accountId: "different-account", accountAuth,
        createPasswordAuth: () => assert.fail("started verification for the wrong account")
    }), /Sign in again/);
});

test("incorrect credentials cannot call password update", async () => {
    await assert.rejects(changeAccountPassword({
        ...fields, accountAuth,
        createPasswordAuth: () => ({
            signInWithPassword: async () => ({ error: { code: "invalid_credentials" } }),
            updateUser: async () => assert.fail("could update after a rejected password")
        })
    }), /current password is incorrect/);
});

test("account switched during verification cannot change the password", async () => {
    let gets = 0;
    let signedOut = false;
    await assert.rejects(changeAccountPassword({
        ...fields,
        accountAuth: { getUser: async () => ({ data: { user: ++gets === 1 ? user : { id: "other" } } }) },
        createPasswordAuth: () => ({
            signInWithPassword: async () => ({ data: { user, session: {} } }),
            updateUser: async () => assert.fail("updated after switching accounts"),
            signOut: async ({scope}) => { signedOut = scope === "local"; }
        })
    }), /account changed/);
    assert.equal(signedOut, true);
});

test("Supabase SDK verifies the current password, updates, then signs out only the temporary session", async () => {
    const seen = [];
    const client = new AuthClient({
        url: "https://auth.example.invalid/auth/v1", storageKey: "isolated-change-password",
        persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
        fetch: async (url, options) => {
            const path = new URL(url);
            seen.push([options.method, path.pathname]);
            if (path.pathname.endsWith("/token")) {
                assert.deepEqual(JSON.parse(options.body), { email: user.email, password: fields.current, gotrue_meta_security: {} });
                return Response.json({ access_token: "test-token", refresh_token: "test-refresh", expires_in: 3600, user });
            }
            if (path.pathname.endsWith("/user")) {
                assert.deepEqual(JSON.parse(options.body), { password: fields.password, current_password: fields.current, code_challenge: null, code_challenge_method: null });
                return Response.json(user);
            }
            if (path.pathname.endsWith("/logout")) {
                assert.equal(path.searchParams.get("scope"), "local");
                return new Response(null, { status: 204 });
            }
            assert.fail(`unexpected SDK call: ${url}`);
        }
    });
    await changeAccountPassword({ ...fields, accountAuth, createPasswordAuth: () => client });
    assert.deepEqual(seen, [["POST","/auth/v1/token"], ["PUT","/auth/v1/user"], ["POST","/auth/v1/logout"]]);
    assert.equal((await client.getSession()).data.session, null);
});
