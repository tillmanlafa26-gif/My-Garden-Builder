import assert from "node:assert/strict";
import test from "node:test";
import {
    backUpGuestDraft,
    clearGuestDraftBackup,
    readGuestDraftBackup
} from "../src/utils/guestDraftBackup.js";

test("guest recovery preserves both the design and its local photo", () => {
    const values = new Map();
    const previousWindow = globalThis.window;
    globalThis.window = {
        localStorage: {
            getItem: (key) => values.get(key) ?? null,
            setItem: (key, value) => values.set(key, value),
            removeItem: (key) => values.delete(key)
        }
    };

    try {
        assert.equal(readGuestDraftBackup(), null);
        assert.equal(backUpGuestDraft({}, null), false);
        const draft = {
            name: "Guest garden",
            designSpace: {
                length: 8,
                width: 4,
                spacePhoto: { dataUrl: "data:image/webp;base64,test-photo" }
            }
        };
        assert.equal(backUpGuestDraft({ gardenPlants: [{ id: "carrot" }] }, draft), true);
        assert.deepEqual(readGuestDraftBackup(), {
            gardenPlants: [{ id: "carrot" }],
            gardenProfile: draft
        });
        clearGuestDraftBackup();
        assert.equal(readGuestDraftBackup(), null);
    } finally {
        if (previousWindow === undefined) delete globalThis.window;
        else globalThis.window = previousWindow;
    }
});
