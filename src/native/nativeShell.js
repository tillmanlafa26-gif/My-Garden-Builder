import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Keyboard } from "@capacitor/keyboard";

export async function startNativeShell() {
    if (!Capacitor.isNativePlatform()) {
        return;
    }

    document.documentElement.classList.add("native-app");

    try {
        await StatusBar.setStyle({
            style: document.documentElement.classList.contains("dark-mode")
                ? Style.Dark
                : Style.Light
        });
    } catch {
        // Status bar styling is optional on some devices.
    }

    try {
        await Keyboard.setAccessoryBarVisible({ isVisible: true });
    } catch {
        // Keyboard accessory is iOS-only.
    }

    App.addListener("backButton", ({ canGoBack }) => {
        const openDialog = document.querySelector('[aria-modal="true"]');

        if (openDialog) {
            window.dispatchEvent(new CustomEvent("garden-close-settings"));
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
            return;
        }

        if (canGoBack || window.location.hash !== "#/" && window.location.hash !== "") {
            window.history.back();
            return;
        }

        App.exitApp();
    });

    try {
        await SplashScreen.hide();
    } catch {
        // Splash hide is best-effort after the web view is ready.
    }
}
