import test from "node:test";
import assert from "node:assert/strict";
import { memberBannerUrl, normalizeMemberPage, readSpotifyLink, spotifyLink } from "../src/utils/memberPage.js";

test("only Spotify tracks and playlists can be turned into embeds", () => {
    const id = "7makk4oTQel546B0PZlDM5";
    assert.equal(spotifyLink(readSpotifyLink(`https://open.spotify.com/playlist/${id}?si=abcd`),true), `https://open.spotify.com/embed/playlist/${id}`);
    for (const bad of [`https://open.spotify.com.evil.test/track/${id}`,`https://open.spotify.com@evil.test/track/${id}`,`https://guest@open.spotify.com/track/${id}`,`https://open.spotify.com/album/${id}`,`https://open.spotify.com/embed/track/${id}`,"javascript:alert(1)"]) assert.throws(() => readSpotifyLink(bad));
    assert.equal(readSpotifyLink(" "),null);
});
test("profile settings drop unknown sections, themes and executable markup", () => {
    const settings = normalizeMemberPage({theme:"constructor",sections:["posts","about","about","<script>"],spotify:{type:"iframe",id:"x"},featuredId:"<script>",customHtml:"<script>"});
    assert.equal(settings.theme,"garden");
    assert.equal(settings.spotify,null);
    assert.deepEqual(settings.sections,["posts","about"]);
    assert.equal(settings.featuredId,null);
    assert.equal("customHtml" in settings,false);
});
test("banner render accepts only bounded JPEG data", () => {
    assert.equal(memberBannerUrl("https://example.com/banner.jpg"),"");
    assert.equal(memberBannerUrl("data:image/svg+xml,hello"),"");
    assert.equal(memberBannerUrl("/9j/".padEnd(400001,"a")),"");
    assert.equal(memberBannerUrl("/9j/AAAA"),"data:image/jpeg;base64,/9j/AAAA");
});
