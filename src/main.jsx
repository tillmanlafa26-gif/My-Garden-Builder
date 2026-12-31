import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";

import App from "./App.jsx";
import AccountRecovery from "./pages/AccountRecovery.jsx";
import { getResetCallback, isRecoveryPage, RESET_PATH } from "./services/accountRecovery.js";
import AppErrorBoundary from "./components/AppErrorBoundary.jsx";
import { WeatherProvider } from "./context/WeatherContext.jsx";
import { registerServiceWorker } from "./utils/registerServiceWorker.js";
import { startNativeShell } from "./native/nativeShell.js";
import AppRouter from "./native/AppRouter.jsx";
import "./index.css";
import "./reference-theme.css";
import "./native/native.css";

const entryUrl = new URL(window.location.href);
const recoveryEntry = isRecoveryPage(entryUrl.pathname);
const resetEntry = entryUrl.pathname.replace(/\/+$/, "") === RESET_PATH;
const resetCallback = resetEntry ? getResetCallback(entryUrl) : null;
if (resetEntry && (entryUrl.search || entryUrl.hash)) {
    // Keep callback data out of history and any later navigation.
    window.history.replaceState(window.history.state, "", RESET_PATH);
}

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <AppErrorBoundary>
            {recoveryEntry ? (
                <AccountRecovery callback={resetCallback}
                    emailHelp={entryUrl.searchParams.get("help") === "email"} />
            ) : (
                <AppRouter>
                    <WeatherProvider>
                        <App />
                    </WeatherProvider>
                </AppRouter>
            )}
        </AppErrorBoundary>
    </StrictMode>
);

if (!recoveryEntry && !Capacitor.isNativePlatform()) registerServiceWorker();
if (Capacitor.isNativePlatform()) startNativeShell();
