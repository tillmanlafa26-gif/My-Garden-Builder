export const STOCK_LENGTH_IN = 96;
export const SAW_KERF_IN = 0.125;
const EPSILON = 1e-7;

/**
 * Pack continuous side pieces into stock lengths. Cut dimensions are nominal;
 * verify corner joinery and measured stock before making cuts.
 */
export function planRaisedBedCuts(beds, courses) {
    const requested = [];
    if (!Number.isFinite(courses) || courses * beds.length * 4 > 4096) {
        return { stockLengthIn: STOCK_LENGTH_IN, sawKerfIn: SAW_KERF_IN, stockBoards: [], overlengthIn: [], tooManyCuts: true };
    }
    for (const bed of beds) {
        for (const side of [bed.width, bed.length]) {
            const lengthIn = Number(side) * 12;
            if (!Number.isFinite(lengthIn) || lengthIn <= 0) continue;
            for (let count = 0; count < 2 * courses; count++) requested.push(lengthIn);
        }
    }

    const stockBoards = [];
    const overlengthIn = [];
    for (const lengthIn of requested.sort((a, b) => b - a)) {
        if (lengthIn > STOCK_LENGTH_IN + EPSILON) {
            overlengthIn.push(lengthIn);
            continue;
        }
        // An exact remaining length can be used without another cut.
        const fits = ({ remainingIn }) => remainingIn >= lengthIn - EPSILON;
        let best = stockBoards.filter(fits).reduce(
            (winner, board) => !winner || board.remainingIn < winner.remainingIn ? board : winner,
            null
        );
        if (!best) {
            best = { cutsIn: [], remainingIn: STOCK_LENGTH_IN };
            stockBoards.push(best);
        }
        best.cutsIn.push(lengthIn);
        best.remainingIn = Math.abs(best.remainingIn - lengthIn) <= EPSILON
            ? 0
            : Math.max(0, best.remainingIn - lengthIn - SAW_KERF_IN);
    }

    return { stockLengthIn: STOCK_LENGTH_IN, sawKerfIn: SAW_KERF_IN, stockBoards, overlengthIn };
}

export function getBagCount(volumeCuFt, bagSizeCuFt) {
    const volume = Number(volumeCuFt);
    const size = Number(bagSizeCuFt);
    if (!Number.isFinite(volume) || volume < 0 || !Number.isFinite(size) || size <= 0) return null;
    // Avoid phantom extra bags from floating-point noise around exact multiples.
    const quotient = volume / size;
    if (!Number.isFinite(quotient)) return null;
    const nearest = Math.round(quotient);
    return nearest > 0 && Math.abs(quotient - nearest) <= EPSILON ? nearest : Math.ceil(quotient);
}
