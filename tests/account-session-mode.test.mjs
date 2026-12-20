import assert from "node:assert/strict";
import test from "node:test";
import { accountSessionChoiceUrl, accountSessionOptions, isTemporaryAccountSession } from "../src/services/accountSessionMode.js";

test("normal sign-in retains built-in Supabase persistence; temporary sign-in is memory only", () => {
    assert.equal(accountSessionOptions().persistSession,true);
    assert.deepEqual(accountSessionOptions("?account=signin&session=temporary"), {
        persistSession:false,autoRefreshToken:true,detectSessionInUrl:true,
    });
    assert.equal(isTemporaryAccountSession("?session=Temporary"),false);
});
test("mode switches preserve the app location and reopen account settings", () => {
    assert.equal(accountSessionChoiceUrl({pathname:"/feed",search:"?view=following",hash:"#main"},true),
        "/feed?view=following&account=signin&session=temporary#main");
    assert.equal(accountSessionChoiceUrl({pathname:"/feed",search:"?view=following&account=signin&session=temporary"},false),
        "/feed?view=following&account=signin");
});

test("actual Supabase SDK persists only when requested and restores on a new page", async () => {
    const { AuthClient } = await import("@supabase/supabase-js");
    const persisted = new Map();
    const storage = {
        getItem: key => persisted.get(key) ?? null,
        setItem: (key,value) => persisted.set(key,value),
        removeItem: key => persisted.delete(key),
    };
    const user = {id:"t1",email:"test@example.invalid"};
    const make = search => new AuthClient({
        url:"https://auth.example.invalid/auth/v1", storage, storageKey:"test-auth-session",
        ...accountSessionOptions(search),autoRefreshToken:false,detectSessionInUrl:false,
        fetch: async (url,options) => {
            assert.match(url,/grant_type=password/);
            assert.equal(JSON.parse(options.body).email,user.email);
            return Response.json({access_token:"test-only-token",refresh_token:"test-only-refresh",expires_in:3600,user});
        },
    });
    const temporary = make("?session=temporary");
    const credentials = {email:user.email,password:"not-an-actual-password"};
    assert.equal((await temporary.signInWithPassword(credentials)).error,null);
    assert.equal((await temporary.getSession()).data.session?.user?.id,user.id);
    assert.equal(persisted.size,0);
    assert.equal((await make("?session=temporary").getSession()).data.session,null);
    assert.equal((await make("").signInWithPassword(credentials)).error,null);
    assert.ok(persisted.has("test-auth-session"));
    assert.ok(!persisted.get("test-auth-session").includes(credentials.password));
    assert.equal((await make("").getSession()).data.session?.user?.id,user.id);
    assert.equal((await make("?session=temporary").getSession()).data.session,null);
});
