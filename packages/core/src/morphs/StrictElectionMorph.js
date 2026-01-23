import { MorphStrategy } from "./MorphStrategy.js";

/**
 * A strict election-based morph strategy.
 * Ensures consistent 1:1 mapping between source and target pixels.
 * 
 * Algorithm:
 * 1. Count needed vs available.
 * 2. Deterministically sort targets (e.g., top-left to bottom-right).
 * 3. Assign most suitable available pixel to each target (Strict Election).
 * 4. Handle population control (Create deficit, Destroy excess).
 */
export class StrictElectionMorph extends MorphStrategy {
    /**
     * @param {import("./MorphStrategy").Pixel[]} currentPixels
     * @param {import("./MorphStrategy").Coord[]} targetCoords
     * @param {import("./MorphStrategy").EngineInterface} engine
     */
    computeTasks(currentPixels, targetCoords, engine) {
        const tasks = [];

        // --- 1. Preparation ---

        // Clone lists to manage population pools
        // We use IDs to track used pixels securely
        const availablePixels = [...currentPixels];
        const targetsToFill = [...targetCoords];

        // Sort targets to ensure deterministic assignment order
        // Reading order: y then x
        targetsToFill.sort((a, b) => (a.y - b.y) || (a.x - b.x));

        const pixelPool = new Set(availablePixels); // For O(1) delete

        // --- 2. Overlap Optimization (Keepers) ---
        // Pixels that are already on a target position should stay there if possible.
        // This reduces visual noise (unnecessary movement).

        const unsatisfiedTargets = [];
        const assignedPixelIds = new Set();

        // Map for quick lookup of existing pixels by coord
        const pixelByCoord = new Map();
        for (const p of availablePixels) {
            pixelByCoord.set(engine.keyFromCoord(p.x, p.y), p);
        }

        for (const t of targetsToFill) {
            const key = engine.keyFromCoord(t.x, t.y);
            const p = pixelByCoord.get(key);

            if (p && !assignedPixelIds.has(p.id)) {
                // Determine match
                assignedPixelIds.add(p.id);
                pixelPool.delete(p);

                // Color update if needed
                if (t.c !== undefined && p.c !== t.c) {
                    p.c = t.c;
                }

                // No movement task needed, but we used this target
            } else {
                unsatisfiedTargets.push(t);
            }
        }

        // --- 3. Election (Assign remaining pixels to remaining targets) ---

        const pixelsToMove = Array.from(pixelPool);
        const targetsPending = []; // Will hold targets that couldn't be filled by existing pixels (Deficit)

        for (const t of unsatisfiedTargets) {
            if (pixelsToMove.length > 0) {
                // Find closest available pixel
                let bestIdx = -1;
                let bestDist = Infinity;

                for (let i = 0; i < pixelsToMove.length; i++) {
                    const p = pixelsToMove[i];
                    const dist = engine.manhattan(p, t);
                    if (dist < bestDist) {
                        bestDist = dist;
                        bestIdx = i;
                    }
                }

                // Election: Pixel at bestIdx wins this target
                const p = pixelsToMove.splice(bestIdx, 1)[0];

                // Color update
                if (t.c !== undefined && p.c !== t.c) {
                    p.c = t.c;
                }

                // Task
                const path = engine.buildPath(p, t);
                if (path.length > 0) {
                    tasks.push({ pixel: p, path });
                }
            } else {
                // Deficit: No more pixels available for this target
                targetsPending.push(t);
            }
        }

        // --- 4. Handle Excess (Destroy) ---
        // Any pixel remaining in pixelsToMove is excess
        for (const p of pixelsToMove) {
            // Flee to nearest edge
            const exit = engine.findNearestEdge(p, null);
            const path = engine.buildPath(p, exit);

            tasks.push({
                pixel: p,
                path,
                onDone: () => engine.removePixel(p.id)
            });
        }

        // --- 5. Handle Deficit (Create) ---
        for (const t of targetsPending) {
            // Create at nearest edge relative to target
            const entry = engine.findNearestEdge(t, null); // blocked=null is fine

            // Create pixel (initially hidden or 0 opacity if we supported fade, 
            // but engine usually handles 0->1 if we set opacity 1 immediately?)
            // Based on engine logic: _createPixel(x, y, opacity, c)
            const pixel = engine.createPixel(entry.x, entry.y, 0, t.c);
            pixel.opacity = 1; // Mark as target visible

            const path = engine.buildPath(entry, t);
            if (path.length > 0) {
                tasks.push({ pixel, path });
            } else {
                // Already on edge (rare but possible where target IS on edge)
                // Just ensuring it's at t (it is, entry==t)
            }
        }

        return tasks;
    }
}
