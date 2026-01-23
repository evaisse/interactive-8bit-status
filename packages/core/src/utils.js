/**
 * Utility to convert array of strings or tuples to coordinate objects.
 * Used by shapes if they want to export processed data, or by consumers.
 */

export function buildShapeFromAscii(lines) {
    const coords = [];
    const GRID_SIZE = 16;
    for (let y = 0; y < GRID_SIZE; y += 1) {
        const line = lines[y] || "";
        for (let x = 0; x < GRID_SIZE; x += 1) {
            if (line[x] === "#") {
                coords.push({ x, y });
            }
        }
    }
    return coords;
}
