import { Capacitor } from "@capacitor/core";
import { STORE_WEB_ORIGIN } from "../data/storeContact.js";

export function apiUrl(path) {
    const configured = import.meta.env?.VITE_API_BASE_URL?.trim();

    if (configured) {
        return `${configured.replace(/\/$/, "")}${path}`;
    }

    if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
        return `${STORE_WEB_ORIGIN}${path}`;
    }

    return path;
}

export function isNativeApp() {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
}
