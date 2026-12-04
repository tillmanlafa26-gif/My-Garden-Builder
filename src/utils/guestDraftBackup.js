import { readJson, removeStorageKey, writeJson } from "./safeStorage.js";

export const GUEST_DRAFT_BACKUP_KEY = "gardenGuestDraftBackup";

export function backUpGuestDraft(snapshot, gardenProfile) {
    if (!snapshot || !gardenProfile?.designSpace) {
        return false;
    }

    // The cloud snapshot omits local photo data. Keep it only in this
    // browser's recovery copy so the original guest plan is intact.
    return writeJson(GUEST_DRAFT_BACKUP_KEY, {
        ...snapshot,
        gardenProfile
    });
}

export function readGuestDraftBackup() {
    return readJson(GUEST_DRAFT_BACKUP_KEY, null, (draft) =>
        Boolean(draft?.gardenProfile?.designSpace)
    );
}

export function clearGuestDraftBackup() {
    return removeStorageKey(GUEST_DRAFT_BACKUP_KEY);
}
