// Shrinks a chosen photo before it is uploaded to Supabase Storage.

export function prepareImageFile(file, maxEdge = 1600, quality = 0.82) {
    return new Promise((resolve, reject) => {
        if (!file) {
            reject(new Error("Choose a photo first."));
            return;
        }

        const image = new Image();
        const url = URL.createObjectURL(file);

        image.onload = () => {
            const scale = Math.min(
                1,
                maxEdge / Math.max(image.width, image.height)
            );
            const canvas = document.createElement("canvas");

            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));
            canvas.getContext("2d").drawImage(
                image,
                0,
                0,
                canvas.width,
                canvas.height
            );
            canvas.toBlob((blob) => {
                URL.revokeObjectURL(url);

                if (!blob) {
                    reject(new Error("Could not prepare that photo."));
                    return;
                }

                resolve(blob);
            }, "image/jpeg", quality);
        };

        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Could not read that photo."));
        };

        image.src = url;
    });
}
