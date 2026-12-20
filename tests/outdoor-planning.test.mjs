import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lookupFrostEstimate, outdoorSiteAdvice, estimateFromFrostCatalog, findFrostEstimate } from '../src/utils/outdoorPlanning.js';
test('ZIP estimates use NOAA station dates and do not invent coverage', () => {
    const sample = lookupFrostEstimate('31313-1234', 2027);
    assert.equal(sample.springFrost, '2027-03-05');
    assert.equal(sample.fallFrost, '2027-11-29');
    assert.match(sample.url, /USC00093538\.csv$/);
    assert.equal(lookupFrostEstimate('99999', 2027), null);
    assert.equal(lookupFrostEstimate('313130', 2027), null);
});
test('site advice distinguishes omitted inputs from zero sunlight or distance', () => {
    assert.deepEqual(outdoorSiteAdvice(), []);
    assert.match(outdoorSiteAdvice({directSunHours: 0})[0], /Limited/);
    assert.match(outdoorSiteAdvice({standingWater: 'yes'})[0], /drainage/);
    assert.match(outdoorSiteAdvice({spigotDistanceFeet: 32})[0], /32 ft/);
    assert.deepEqual(outdoorSiteAdvice({directSunHours: 50,spigotDistanceFeet: -1}), []);
});

test('national catalog uses nearby NOAA stations, preserves leading zero ZIPs, and falls back for missing or incompatible climates', () => {
    const catalog = JSON.parse(readFileSync(new URL('../public/data/frost-zcta-2024.json', import.meta.url), 'utf8'));
    assert.ok(Object.keys(catalog.zips).length > 30_000);
    const hinesville = estimateFromFrostCatalog(catalog, '31313', 2027);
    assert.equal(hinesville.springFrost, '2027-03-05');
    assert.equal(hinesville.fallFrost, '2027-11-29');
    assert.ok(hinesville.distanceMiles < 5);
    assert.match(estimateFromFrostCatalog(catalog, '02110', 2027).source, /BOSTON/);
    assert.match(estimateFromFrostCatalog(catalog, '99501', 2027).source, /ANCHORAGE/);
    assert.equal(estimateFromFrostCatalog(catalog, '33125', 2027), null);
    assert.equal(estimateFromFrostCatalog(catalog, '99999', 2027), null);
});

test('ZIP data is fetched lazily via a shared static asset without sending the entered ZIP', async () => {
    const original = globalThis.fetch;
    let requests = 0;
    globalThis.fetch = async (path) => {
        ++requests;
        assert.equal(path, '/data/frost-zcta-2024.json');
        return { ok: true, json: async () => ({ stations: [['TEST', 'TEST', '03-05', '11-29']], zips: { '31313': [0, 2] } }) };
    };
    try {
        assert.equal(await findFrostEstimate('invalid'), null);
        assert.equal(requests, 0);
        assert.equal((await findFrostEstimate('31313')).distanceMiles, 2);
        assert.equal(await findFrostEstimate('99999'), null);
        assert.equal(requests, 1);
    } finally { globalThis.fetch = original; }
});
