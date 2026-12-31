import { TERMS_VERSION } from "../data/storeContact.js";

export function profileNeedsTerms(profile) {
    if (!profile) {
        return false;
    }

    if (!Object.prototype.hasOwnProperty.call(profile, "terms_accepted_at")) {
        return false;
    }

    return !profile.terms_accepted_at || profile.terms_version !== TERMS_VERSION;
}
