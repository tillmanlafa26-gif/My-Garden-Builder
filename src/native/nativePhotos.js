import { Capacitor } from "@capacitor/core";
import { Camera, MediaTypeSelection } from "@capacitor/camera";

function extensionForType(type) {
    if (type === "image/png") {
        return "png";
    }

    if (type === "image/webp") {
        return "webp";
    }

    return "jpg";
}

async function fileFromWebPath(webPath, mimeType = "image/jpeg") {
    const response = await fetch(webPath);
    const blob = await response.blob();
    const type = blob.type || mimeType;

    return new File(
        [blob],
        `garden-photo.${extensionForType(type)}`,
        { type }
    );
}

export function canUseNativePhotos() {
    return Capacitor.isNativePlatform();
}

export async function pickNativePhoto({ source = "prompt" } = {}) {
    if (!Capacitor.isNativePlatform()) {
        return null;
    }

    if (source === "camera") {
        const photo = await Camera.takePhoto({
            quality: 85,
            targetWidth: 1920,
            targetHeight: 1920,
            correctOrientation: true
        });
        const path = photo.webPath || photo.uri;

        if (!path) {
            throw new Error("The camera did not return a photo.");
        }

        return fileFromWebPath(path);
    }

    const gallery = await Camera.chooseFromGallery({
        mediaType: MediaTypeSelection.Photo,
        allowMultipleSelection: false,
        quality: 85,
        targetWidth: 1920,
        targetHeight: 1920,
        correctOrientation: true
    });
    const first = gallery.results?.[0];
    const path = first?.webPath || first?.uri;

    if (!path) {
        throw new Error("No photo was selected.");
    }

    return fileFromWebPath(path);
}

export async function pickNativePhotoOrFallback(source, fallback) {
    if (!canUseNativePhotos()) {
        fallback?.();
        return null;
    }

    try {
        return await pickNativePhoto({ source });
    } catch (error) {
        const message = String(error?.message || error || "");

        if (/cancel/i.test(message) || error?.code === "OS-PLUG-CAMR-0006") {
            return null;
        }

        throw error;
    }
}
