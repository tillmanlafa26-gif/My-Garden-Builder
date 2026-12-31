import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { readText, writeText } from "../utils/safeStorage";

const ENABLED_KEY = "wateringNotificationsEnabled";
const CHANNEL_ID = "watering-reminders";

function notificationId(plantKey, dateString) {
    const text = `${plantKey}:${dateString}`;
    let hash = 0;

    for (let index = 0; index < text.length; index += 1) {
        hash = ((hash << 5) - hash) + text.charCodeAt(index);
        hash |= 0;
    }

    return Math.abs(hash % 2147483646) + 1;
}

export function wateringNotificationsSupported() {
    return Capacitor.isNativePlatform();
}

export function wateringNotificationsEnabled() {
    return readText(ENABLED_KEY, "false") === "true";
}

export function setWateringNotificationsEnabled(enabled) {
    writeText(ENABLED_KEY, enabled ? "true" : "false");
}

async function ensureChannel() {
    if (Capacitor.getPlatform() !== "android") {
        return;
    }

    await LocalNotifications.createChannel({
        id: CHANNEL_ID,
        name: "Watering reminders",
        description: "Reminders to water or check tracked garden plants.",
        importance: 4,
        visibility: 1
    });
}

export async function requestWateringNotificationPermission() {
    if (!Capacitor.isNativePlatform()) {
        return false;
    }

    const current = await LocalNotifications.checkPermissions();

    if (current.display === "granted") {
        return true;
    }

    const requested = await LocalNotifications.requestPermissions();
    return requested.display === "granted";
}

export async function clearWateringNotifications() {
    if (!Capacitor.isNativePlatform()) {
        return;
    }

    const pending = await LocalNotifications.getPending();
    const ids = (pending.notifications || [])
        .filter((item) => item.extra?.kind === "watering")
        .map((item) => ({ id: item.id }));

    if (ids.length) {
        await LocalNotifications.cancel({ notifications: ids });
    }
}

export async function syncWateringNotifications({
    gardenPlants = [],
    wateringRecords = []
} = {}) {
    if (!Capacitor.isNativePlatform()) {
        return { scheduled: 0, enabled: false };
    }

    await clearWateringNotifications();

    if (!wateringNotificationsEnabled()) {
        return { scheduled: 0, enabled: false };
    }

    const allowed = await requestWateringNotificationPermission();

    if (!allowed) {
        return { scheduled: 0, enabled: true, denied: true };
    }

    await ensureChannel();

    const plantsByKey = new Map(
        gardenPlants.map((plant) => [plant.plantKey, plant])
    );
    const now = Date.now();
    const notifications = [];

    for (const record of wateringRecords) {
        if (!record?.nextWatering || !record.plantKey) {
            continue;
        }

        const plant = plantsByKey.get(record.plantKey);

        if (
            !plant ||
            plant.growthStageOverride === "harvested" ||
            plant.currentStage === "harvested"
        ) {
            continue;
        }

        const when = new Date(`${record.nextWatering}T09:00:00`);

        if (Number.isNaN(when.getTime()) || when.getTime() <= now) {
            continue;
        }

        const plantName = plant.name || plant.common_name || "a plant";

        notifications.push({
            id: notificationId(record.plantKey, record.nextWatering),
            title: "Garden watering reminder",
            body: plant.source === "indoor"
                ? `Check moisture for ${plantName}.`
                : `Time to water ${plantName}.`,
            schedule: { at: when, allowWhileIdle: true },
            isExactNotification: false,
            channelId: CHANNEL_ID,
            extra: {
                kind: "watering",
                plantKey: record.plantKey
            }
        });
    }

    if (notifications.length) {
        await LocalNotifications.schedule({
            notifications: notifications.slice(0, 60)
        });
    }

    return {
        scheduled: Math.min(notifications.length, 60),
        enabled: true
    };
}
