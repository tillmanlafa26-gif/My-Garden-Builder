import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { Network } from "@capacitor/network";
import { isNativeApp } from "../lib/apiUrl";

const ONLINE_ONLY_PREFIXES = ["/feed", "/people/", "/suggestions"];

function routeNeedsNetwork(pathname) {
    return ONLINE_ONLY_PREFIXES.some((prefix) =>
        prefix.endsWith("/")
            ? pathname.startsWith(prefix)
            : pathname === prefix
    );
}

function OfflineScreen() {
    const location = useLocation();
    const [offline, setOffline] = useState(
        () => typeof navigator !== "undefined" && navigator.onLine === false
    );

    useEffect(() => {
        function handleOffline() {
            setOffline(true);
        }

        function handleOnline() {
            setOffline(false);
        }

        window.addEventListener("offline", handleOffline);
        window.addEventListener("online", handleOnline);

        let removeNative = () => {};

        if (isNativeApp()) {
            Network.getStatus()
                .then((status) => setOffline(!status.connected))
                .catch(() => {});

            const listener = Network.addListener("networkStatusChange", (status) => {
                setOffline(!status.connected);
            });

            removeNative = () => {
                listener.then((handle) => handle.remove()).catch(() => {});
            };
        }

        return () => {
            window.removeEventListener("offline", handleOffline);
            window.removeEventListener("online", handleOnline);
            removeNative();
        };
    }, []);

    if (!offline || !routeNeedsNetwork(location.pathname)) {
        return null;
    }

    return (
        <div className="offline-screen" role="alertdialog" aria-labelledby="offline-screen-title">
            <div className="offline-screen-card">
                <h2 id="offline-screen-title">No connection</h2>
                <p>
                    The garden planner still works on this device. The feed, member pages, and live plant search need the internet. Reconnect, then open this page again.
                </p>
            </div>
        </div>
    );
}

export default OfflineScreen;
