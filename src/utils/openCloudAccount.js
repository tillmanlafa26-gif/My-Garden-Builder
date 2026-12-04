// Use the same account form for feed access and explicit cloud-sync requests.
export function openCloudAccount() {
    window.dispatchEvent(new CustomEvent("garden-open-settings", {
        detail: { section: "cloud-account" }
    }));
}
