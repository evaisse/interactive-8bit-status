import { MorphStrategy } from "./MorphStrategy.js";

/**
 * The standard greedy nearest-neighbor morphing strategy.
 * Minimizes total travel distance.
 */
export class NearestNeighborMorph extends MorphStrategy {
    /**
     * @param {import("./MorphStrategy").Pixel[]} currentPixels
     * @param {import("./MorphStrategy").Coord[]} targetCoords
     * @param {import("./MorphStrategy").EngineInterface} engine
     */
    computeTasks(currentPixels, targetCoords, engine) {
        const tasks = [];
        const usedPixelIds = new Set();
        const assignedTargets = new Set(); // indices of targetCoords

        // Helper to quick lookup
        const pixelMap = new Map(currentPixels.map(p => [engine.keyFromCoord(p.x, p.y), p]));

        // 1. Assign Keepers (Optimization: overlaps stay)
        for (let i = 0; i < targetCoords.length; i++) {
            const t = targetCoords[i];
            const key = engine.keyFromCoord(t.x, t.y);
            const p = pixelMap.get(key);
            if (p && !usedPixelIds.has(p.id)) {
                usedPixelIds.add(p.id);
                assignedTargets.add(i);
                // Update color in place (or via task?)
                // Strategy should normally return tasks. If no task, pixel stays.
                // But we might want to update color.
                if (t.c !== undefined && p.c !== t.c) {
                    p.c = t.c; // Direct mutation, allowed since p is ref to engine object?
                    // Ideally we should return a "stay and change color" task?
                    // The engine logic didn't use tasks for updates, just mutations.
                    // We'll stick to that or return a 0-length path task with onDone?
                }
            }
        }

        // 2. Move remaining pixels to remaining targets (Greedy)
        const remainingTargets = targetCoords.filter((_, i) => !assignedTargets.has(i));
        // Reset available pixels
        const availablePixels = currentPixels.filter(p => !usedPixelIds.has(p.id));

        for (const t of remainingTargets) {
            if (availablePixels.length === 0) {
                break;
            }

            // Find closest available pixel
            let bestIdx = -1;
            let bestDist = Infinity;

            for (let i = 0; i < availablePixels.length; i++) {
                const p = availablePixels[i];
                const d = engine.manhattan(p, t);
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }

            const p = availablePixels.splice(bestIdx, 1)[0];
            usedPixelIds.add(p.id);

            const path = engine.buildPath(p, t);
            if (t.c !== undefined && p.c !== t.c) p.c = t.c;

            if (path.length > 0) {
                tasks.push({ pixel: p, path });
            }
        }

        // 3. Excess Pixels -> Flee to Edge
        for (const p of availablePixels) { // These are the leftovers
            const exit = engine.findNearestEdge(p, null);
            const path = engine.buildPath(p, exit);

            tasks.push({
                pixel: p,
                path,
                onDone: () => {
                    engine.removePixel(p.id);
                }
            });
        }

        // 4. Missing Targets -> Spawn at Edge
        // We need to identify targets that were NOT filled in step 2.
        // We iterated `remainingTargets`. If we ran out of availablePixels, the loop stopped early?
        // No, the simplified loop in previous logic was:
        // iterate remainingTargets. If availablePixels has items, match. Else, add to spawn list.

        // Let's re-run the logic correctly here.
        // Re-calculate exactly which targets were satisfied in step 2 is hard if we use the break logic.
        // Better: Iterate ALL remaining targets. If we have pixel, assign. Else, spawn.

        // So let's redo step 2 with accurate tracking.
        const targetsToSpawn = [];
        const bindablePixels = currentPixels.filter(p => !usedPixelIds.has(p.id)); // Fresh list

        for (const t of remainingTargets) {
            if (bindablePixels.length > 0) {
                // Find closest
                let bestIdx = -1;
                let bestDist = Infinity;
                for (let i = 0; i < bindablePixels.length; i++) {
                    const p = bindablePixels[i];
                    const d = engine.manhattan(p, t);
                    if (d < bestDist) { bestDist = d; bestIdx = i; }
                }
                const p = bindablePixels.splice(bestIdx, 1)[0];
                const path = engine.buildPath(p, t);
                if (t.c !== undefined && p.c !== t.c) p.c = t.c;
                if (path.length > 0) tasks.push({ pixel: p, path });
            } else {
                targetsToSpawn.push(t);
            }
        }

        // Note: The loop 3 (Excess) also needs to run on `bindablePixels` after step 2.
        // Since `bindablePixels` was spliced, it now contains only unused ones.
        for (const p of bindablePixels) {
            const exit = engine.findNearestEdge(p, null);
            const path = engine.buildPath(p, exit);
            tasks.push({
                pixel: p,
                path,
                onDone: () => engine.removePixel(p.id)
            });
        }

        // Spawn logic
        for (const t of targetsToSpawn) {
            const entry = engine.findNearestEdge(t, null);
            // We need to create pixel now
            const pixel = engine.createPixel(entry.x, entry.y, 0, t.c);
            pixel.opacity = 1;

            const path = engine.buildPath(entry, t);
            if (path.length > 0) {
                tasks.push({ pixel, path });
            } else {
                // Already there, just make sure position is correct (it is)
            }
        }

        return tasks;
    }
}
