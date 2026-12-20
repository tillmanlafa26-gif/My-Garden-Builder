import test from "node:test";
import assert from "node:assert/strict";
import { matchIndoorPlants, placeIndoorSpot } from "../src/utils/indoorWindowFit.js";
test("pet filters exclude toxic and unverifiable species",()=> {
    const results=matchIndoorPlants({ scope:{light:"unknown"},pets:{dog:true,cat:true} });
    assert.ok(results.some(x=>x.id==="prayer-plant"));
    assert.ok(results.every(x=>x.petStatus.dog==="non-toxic" && x.petStatus.cat==="non-toxic"));
});
test("light and mature measurements constrain recommendations",()=> {
    assert.equal(matchIndoorPlants({scope:{light:"direct",hours:1}}).length,0);
    const results=matchIndoorPlants({scope:{light:"bright",width:20,depth:20,height:20}});
    assert.ok(results.length>0);
    assert.ok(results.every(x=>x.footprint<=20 && x.matureHeightInches<=20));
    assert.ok(matchIndoorPlants({scope:{light:"low",growLight:true}}).some(x=>x.lighting==="Needs a suitable grow light"));
});
test("moving a point preserves its identity and measurements",()=> {
    const results=placeIndoorSpot([{id:"a",width:12,x:.2,y:.4}],{x:1.2,y:.3},"a");
    assert.deepEqual(results,[{id:"a",width:12,x:1,y:.3}]);
});
