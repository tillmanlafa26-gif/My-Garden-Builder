export function clampPercent(value) {
    const n = Number(value);

    if (!Number.isFinite(n)) {
        return 0;
    }

    return Math.min(100, Math.max(0, n));
}


export function makePhotoPoint(xPercent, yPercent) {
    return {
        xPercent: Number(clampPercent(xPercent).toFixed(2)),
        yPercent: Number(clampPercent(yPercent).toFixed(2))
    };
}


export function getOrderedAreaPoints(points) {
    if (!Array.isArray(points) || points.length !== 4) {
        return null;
    }

    const p = points.map((point) =>
        makePhotoPoint(point.xPercent, point.yPercent)
    );

    const sum = (point) => point.xPercent + point.yPercent;
    const diff = (point) => point.xPercent - point.yPercent;

    const topLeft = p.reduce((a, b) => sum(a) < sum(b) ? a : b);
    const bottomRight = p.reduce((a, b) => sum(a) > sum(b) ? a : b);
    const topRight = p.reduce((a, b) => diff(a) > diff(b) ? a : b);
    const bottomLeft = p.reduce((a, b) => diff(a) < diff(b) ? a : b);

    const ordered = [
        topLeft,
        topRight,
        bottomRight,
        bottomLeft
    ];

    if (new Set(ordered).size !== 4) {
        return p;
    }

    return ordered;
}


export function boxToAreaPoints(box) {
    if (!box) {
        return null;
    }

    const x = clampPercent(box.x);
    const y = clampPercent(box.y);
    const width = Math.min(
        100 - x,
        Math.max(0, Number(box.width || 0))
    );
    const height = Math.min(
        100 - y,
        Math.max(0, Number(box.height || 0))
    );

    if (width <= 0 || height <= 0) {
        return null;
    }

    return [
        makePhotoPoint(x, y),
        makePhotoPoint(x + width, y),
        makePhotoPoint(x + width, y + height),
        makePhotoPoint(x, y + height)
    ];
}


export function photoPointDistancePixels(
    first,
    second,
    photoWidth,
    photoHeight
) {
    if (!first || !second) {
        return 0;
    }

    const width = Number(photoWidth);
    const height = Number(photoHeight);

    if (
        !Number.isFinite(width) ||
        width <= 0 ||
        !Number.isFinite(height) ||
        height <= 0
    ) {
        return 0;
    }

    const dx =
        ((Number(second.xPercent) - Number(first.xPercent)) / 100) *
        width;

    const dy =
        ((Number(second.yPercent) - Number(first.yPercent)) / 100) *
        height;

    return Math.sqrt((dx * dx) + (dy * dy));
}


export function buildPhotoCalibration({
    points,
    distance,
    unit,
    photoWidth,
    photoHeight
}) {
    if (!Array.isArray(points) || points.length !== 2) {
        return null;
    }

    const realDistance = Number(distance);

    if (!Number.isFinite(realDistance) || realDistance <= 0) {
        return null;
    }

    const pixelDistance = photoPointDistancePixels(
        points[0],
        points[1],
        photoWidth,
        photoHeight
    );

    if (pixelDistance <= 0) {
        return null;
    }

    return {
        points: points.map((point) =>
            makePhotoPoint(point.xPercent, point.yPercent)
        ),
        distance: realDistance,
        unit: unit === "m" ? "m" : "ft",
        pixelDistance: Number(pixelDistance.toFixed(2)),
        pixelsPerUnit: Number((pixelDistance / realDistance).toFixed(3)),
        savedAt: new Date().toISOString()
    };
}


export function mapUnitPointToQuad(
    u,
    v,
    areaPoints
) {
    const ordered = getOrderedAreaPoints(areaPoints);

    if (!ordered) {
        return null;
    }

    const [
        topLeft,
        topRight,
        bottomRight,
        bottomLeft
    ] = ordered;

    const cu = Math.min(1, Math.max(0, Number(u)));
    const cv = Math.min(1, Math.max(0, Number(v)));

    const top = {
        x:
            topLeft.xPercent +
            ((topRight.xPercent - topLeft.xPercent) * cu),
        y:
            topLeft.yPercent +
            ((topRight.yPercent - topLeft.yPercent) * cu)
    };

    const bottom = {
        x:
            bottomLeft.xPercent +
            ((bottomRight.xPercent - bottomLeft.xPercent) * cu),
        y:
            bottomLeft.yPercent +
            ((bottomRight.yPercent - bottomLeft.yPercent) * cu)
    };

    return {
        xPercent: top.x + ((bottom.x - top.x) * cv),
        yPercent: top.y + ((bottom.y - top.y) * cv)
    };
}


export function mapNormalizedRectToQuad({
    x,
    y,
    width,
    height,
    areaPoints
}) {
    const left = Number(x);
    const top = Number(y);
    const right = left + Number(width);
    const bottom = top + Number(height);

    const points = [
        mapUnitPointToQuad(left, top, areaPoints),
        mapUnitPointToQuad(right, top, areaPoints),
        mapUnitPointToQuad(right, bottom, areaPoints),
        mapUnitPointToQuad(left, bottom, areaPoints)
    ].filter(Boolean);

    return points.length === 4
        ? points
        : null;
}


export function photoPointsToSvg(points) {
    return Array.isArray(points)
        ? points
            .map((point) =>
                `${Number(point.xPercent).toFixed(2)},${Number(point.yPercent).toFixed(2)}`
            )
            .join(" ")
        : "";
}

// Ordered corners define the entire measured footprint. Invert the same
// bilinear mapping the overlay uses, so markings and ground plan agree.
export function getValidLayoutQuad(points) {
    if (!Array.isArray(points) || points.length !== 4 ||
        points.some((p) => !p ||
            !Number.isFinite(p.xPercent) || !Number.isFinite(p.yPercent) ||
            p.xPercent < 0 || p.xPercent > 100 ||
            p.yPercent < 0 || p.yPercent > 100)) return null;
    const quad = getOrderedAreaPoints(points);
    const turns = quad.map((a, i) => {
        const b = quad[(i + 1) % 4];
        const c = quad[(i + 2) % 4];
        return (b.xPercent - a.xPercent) * (c.yPercent - b.yPercent) -
            (b.yPercent - a.yPercent) * (c.xPercent - b.xPercent);
    });
    return turns.every((turn) => turn > 0.5) ? quad : null;
}

export function photoPointToMeasuredUnit(point, quad) {
    if (!quad || !point ||
        !Number.isFinite(point.xPercent) || !Number.isFinite(point.yPercent)) return null;
    const [a, b, c, d] = quad;
    const bx = b.xPercent - a.xPercent, by = b.yPercent - a.yPercent;
    const dx = d.xPercent - a.xPercent, dy = d.yPercent - a.yPercent;
    const ex = c.xPercent - b.xPercent - d.xPercent + a.xPercent;
    const ey = c.yPercent - b.yPercent - d.yPercent + a.yPercent;
    let u = 0.5, v = 0.5;

    for (let i = 0; i < 24; i += 1) {
        const rx = a.xPercent + bx * u + dx * v + ex * u * v - point.xPercent;
        const ry = a.yPercent + by * u + dy * v + ey * u * v - point.yPercent;
        if (Math.hypot(rx, ry) < 0.0001) {
            if (u < -1e-5 || v < -1e-5 || u > 1.00001 || v > 1.00001) return null;
            return { u: Math.max(0, Math.min(1, u)), v: Math.max(0, Math.min(1, v)) };
        }
        const ux = bx + ex * v, uy = by + ey * v;
        const vx = dx + ex * u, vy = dy + ey * u;
        const det = ux * vy - uy * vx;
        if (Math.abs(det) < 1e-8) return null;
        u -= (rx * vy - ry * vx) / det;
        v -= (ux * ry - uy * rx) / det;
    }
    return null;
}

export function getPhotoLayoutObstacles(photo, widthFeet, lengthFeet) {
    const quad = getValidLayoutQuad(photo?.markup?.areaPoints);
    if (!quad || widthFeet <= 0 || lengthFeet <= 0) return [];
    const markers = Array.isArray(photo?.markup?.obstacles) ? photo.markup.obstacles : [];

    return markers.flatMap((marker, index) => {
        const point = photoPointToMeasuredUnit(marker, quad);
        if (!point) return [];
        const centerX = point.u * widthFeet, centerY = point.v * lengthFeet;
        const halfWidth = Number(marker.keepClearWidthFeet) > 0 &&
            Number.isFinite(Number(marker.keepClearWidthFeet)) ? Number(marker.keepClearWidthFeet) / 2 : 1.5;
        const halfLength = Number(marker.keepClearLengthFeet) > 0 &&
            Number.isFinite(Number(marker.keepClearLengthFeet)) ? Number(marker.keepClearLengthFeet) / 2 : 1.5;
        const x = Math.max(0, centerX - halfWidth), y = Math.max(0, centerY - halfLength);
        return [{
            id: `photo-keep-clear-${index}`,
            type: "keep-clear",
            name: "Marked obstacle (approximate)",
            x, y,
            width: Math.min(widthFeet, centerX + halfWidth) - x,
            length: Math.min(lengthFeet, centerY + halfLength) - y
        }];
    });
}
