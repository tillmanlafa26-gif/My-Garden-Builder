import { useEffect, useState } from "react";
import {
    requestWateringNotificationPermission,
    setWateringNotificationsEnabled,
    syncWateringNotifications,
    wateringNotificationsEnabled,
    wateringNotificationsSupported
} from "../native/wateringNotifications";

function WateringNotificationSettings({ gardenPlants, wateringRecords }) {
    const supported = wateringNotificationsSupported();
    const [enabled, setEnabled] = useState(() => wateringNotificationsEnabled());
    const [message, setMessage] = useState("");

    useEffect(() => {
        if (!supported) {
            return undefined;
        }

        syncWateringNotifications({ gardenPlants, wateringRecords }).catch(() => {});
        return undefined;
    }, [supported, gardenPlants, wateringRecords, enabled]);

    if (!supported) {
        return null;
    }

    async function toggle() {
        const next = !enabled;

        if (next) {
            const allowed = await requestWateringNotificationPermission();

            if (!allowed) {
                setMessage("Notifications are blocked. Allow them in system settings to get watering reminders.");
                return;
            }
        }

        setWateringNotificationsEnabled(next);
        setEnabled(next);
        const result = await syncWateringNotifications({ gardenPlants, wateringRecords });
        setMessage(
            next
                ? `Watering reminders are on. ${result.scheduled} upcoming reminder${result.scheduled === 1 ? "" : "s"} scheduled.`
                : "Watering reminders are off."
        );
    }

    return (
        <section className="app-settings-section">
            <div className="app-settings-section-heading">
                <div>
                    <strong>Watering reminders</strong>
                    <small>
                        Get a morning notice on this phone when a tracked plant is due for water.
                    </small>
                </div>
            </div>
            <button type="button" className="app-settings-action" onClick={toggle}>
                <div>
                    <strong>{enabled ? "Reminders on" : "Reminders off"}</strong>
                    <small>
                        {enabled
                            ? "Tap to turn phone reminders off."
                            : "Tap to allow local watering reminders."}
                    </small>
                </div>
            </button>
            {message && <p className="app-settings-inline-message" role="status">{message}</p>}
        </section>
    );
}

export default WateringNotificationSettings;
