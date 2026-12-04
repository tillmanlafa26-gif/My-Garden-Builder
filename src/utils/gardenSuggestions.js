export const SUGGESTION_MIN = 10;
export const SUGGESTION_MAX = 2000;
export const SUGGESTION_CATEGORIES = [
    { value: "idea", label: "Feature idea" },
    { value: "problem", label: "Something isn't working" },
    { value: "other", label: "Other feedback" }
];

export function validateSuggestion(category, message) {
    if (!SUGGESTION_CATEGORIES.some(option => option.value === category)) {
        return "Choose a suggestion type.";
    }
    const length = [...message.trim()].length;
    if (length < SUGGESTION_MIN || length > SUGGESTION_MAX) {
        return "Write between 10 and 2,000 characters.";
    }
    return "";
}

export async function submitGardenSuggestion(client, { category, message, requestId }) {
    const validation = validateSuggestion(category, message);
    if (validation) throw new Error(validation);
    if (!client) throw new Error("The suggestion box isn’t available on this version of the app.");
    let response;
    try {
        response = await client.rpc("submit_garden_suggestion", {
            p_category: category,
            p_message: message.trim(),
            p_request_id: requestId
        });
    } catch {
        throw new Error("Sending couldn’t be confirmed. Your draft is still here; try again.");
    }

    if (response?.error?.code === "P0001") {
        throw new Error("You’ve sent three suggestions in the last 24 hours. Try again later.");
    }
    if (response?.error?.code === "42501" || response?.status === 401) {
        throw new Error("Sign in with an eligible account to send your suggestion.");
    }
    if (response?.error?.code === "22023") {
        throw new Error("Check the suggestion type and keep the message between 10 and 2,000 characters.");
    }
    if (response?.error?.code === "PGRST202" || response?.status === 404) {
        throw new Error("The suggestion box isn’t available on this version of the app.");
    }
    if (response?.error || response?.data !== true) {
        throw new Error("Sending couldn’t be confirmed. Your draft is still here; try again.");
    }
}
