const noaa = 'https://www.ncei.noaa.gov/data/normals-annualseasonal/1991-2020/access/';
const stations = {
    '31313': ['Fort Stewart, GA', 'USC00093538', '03-05', '11-29'],
    '31314': ['Fort Stewart, GA', 'USC00093538', '03-05', '11-29'],
    '31408': ['Savannah International Airport, GA', 'USW00003822', '03-02', '11-30'],
    '23250': ['Richmond International Airport, VA', 'USW00013740', '04-03', '11-04']
};
export function lookupFrostEstimate(zip, year = new Date().getFullYear()) {
    const station = stations[String(zip).trim().match(/^(\d{5})(?:-\d{4})?$/)?.[1]];
    if (!station) return null;
    const [name, id, spring, fall] = station;
    return { springFrost: `${year}-${spring}`, fallFrost: `${year}-${fall}`,
        source: `NOAA 1991–2020 climate normals, ${name}`, url: `${noaa}${id}.csv` };
}

export function estimateFromFrostCatalog(catalog, zip, year = new Date().getFullYear()) {
    const area = String(zip).trim().match(/^(\d{5})(?:-\d{4})?$/)?.[1];
    const match = catalog?.zips?.[area];
    if (!match) return null;
    const [stationIndex, distanceMiles] = match;
    const station = catalog.stations?.[stationIndex];
    if (!station || !Number.isFinite(distanceMiles) || distanceMiles < 0 || distanceMiles > 40) return null;
    const [name, id, spring, fall] = station;
    if (!(spring < '07-01' && fall >= '07-01')) return null;
    return { springFrost: `${year}-${spring}`, fallFrost: `${year}-${fall}`, distanceMiles,
        source: `NOAA 1991–2020 climate normals, ${name}`, url: `${noaa}${id}.csv` };
}

let frostCatalogPromise;
export async function findFrostEstimate(zip) {
    if (!/^\d{5}(?:-\d{4})?$/.test(String(zip).trim())) return null;
    if (!frostCatalogPromise) {
        frostCatalogPromise = fetch('/data/frost-zcta-2024.json')
            .then(response => {
                if (!response.ok) throw new Error('Frost lookup unavailable');
                return response.json();
            })
            .catch(error => { frostCatalogPromise = null; throw error; });
    }
    try {
        return estimateFromFrostCatalog(await frostCatalogPromise, zip);
    } catch {
        const fallback = lookupFrostEstimate(zip);
        if (fallback) return fallback;
        throw new Error('Frost lookup unavailable');
    }
}

function numberOrNull(value, max = Infinity) {
    if (value == null || String(value).trim() === '') return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 && number <= max ? number : null;
}

export function outdoorSiteAdvice(value = {}) {
    const sun = numberOrNull(value.directSunHours, 24);
    const distance = numberOrNull(value.spigotDistanceFeet);
    return [
        sun === null ? null : sun < 4 ? 'Limited direct sun. Consider a brighter spot or crops that tolerate shade.' :
            sun < 6 ? 'Partial sun. Leafy greens may fit; many fruiting crops do better with at least 6 hours of direct sun.' :
            'At least 6 hours of direct sun can suit many common vegetables. Check the needs of each crop.',
        value.standingWater === 'yes' ? 'Water pools here after rain. Consider relocating or improving drainage before building.' : null,
        distance === null ? null : `Plan a supply route of about ${distance} ft from the spigot. Measure around obstacles, not just in a straight line.`
    ].filter(Boolean);
}
