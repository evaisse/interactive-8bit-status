import { MorphStrategy } from "./MorphStrategy.js";

/**
 * A morph that processes the grid row by row (Scanline effect).
 * Pixels generally stay within their row or disappear/spawn.
 * Adds a delay based on the Y coordinate to create a wipe effect.
 */
export class LineByLineMorph extends MorphStrategy {
    /**
     * @param {import("./MorphStrategy").Pixel[]} currentPixels
     * @param {import("./MorphStrategy").Coord[]} targetCoords
     * @param {import("./MorphStrategy").EngineInterface} engine
     */
    computeTasks(currentPixels, targetCoords, engine) {
        const tasks = [];
        const gridSize = engine.gridSize;

        // Group by Row
        const targetsByRow = Array.from({ length: gridSize }, () => []);
        const pixelsByRow = Array.from({ length: gridSize }, () => []);

        for (const t of targetCoords) {
            if (t.y >= 0 && t.y < gridSize) targetsByRow[t.y].push(t);
        }

        for (const p of currentPixels) {
            if (p.y >= 0 && p.y < gridSize) pixelsByRow[p.y].push(p);
        }

        // Process each row
        // To create a "wipe" effect, we add delay steps.
        // Assuming speed is handled by engine tick, we just add path length padding.

        for (let y = 0; y < gridSize; y++) {
            const rowTargets = targetsByRow[y].sort((a, b) => a.x - b.x);
            const rowPixels = pixelsByRow[y].sort((a, b) => a.x - b.x);

            const delaySteps = y * 2; // 2 ticks per row delay

            // Simple greedy matching within the row
            // Since both are sorted by X, we can match indices or just greedy closest?
            // Sorted X matching is good for preserving order (leftmost pixel goes to leftmost target)

            const usedPixelIds = new Set();
            const flowTasks = []; // tasks for this row

            // We iterate targets and try to grab the best pixel
            // But since we want to handle "excess" and "missing", let's use a similar strategy to NearestNeighbor but restricted to 1D (X axis)

            // 1. Assign Keepers (Overlap)
            // 2. Move remaining

            const rowAssignedTargets = new Set(); // indices

            // Optimization: Overlaps
            // (Skipped for brevity/style, let's just do sorted matching to look smooth)

            // Matching Logic:
            // We have N pixels and M targets.
            // If N > M: M pixels match M targets. N-M pixels flee.
            // If N < M: N pixels match N targets. M-N targets spawn.
            // Matching should be "stable" (left-to-left).

            const commonCount = Math.min(rowPixels.length, rowTargets.length);

            // Match first 'commonCount' pixels to 'commonCount' targets? 
            // Or try to minimize total distance? 
            // Left-to-left is usually best for "sorted" arrays.

            for (let i = 0; i < commonCount; i++) {
                const p = rowPixels[i];
                const t = rowTargets[i];
                usedPixelIds.add(p.id);
                rowAssignedTargets.add(i);

                const path = engine.buildPath(p, t);
                if (t.c !== undefined && p.c !== t.c) p.c = t.c;

                flowTasks.push({ pixel: p, path });
            }

            // Excess pixels (flee)
            for (let i = commonCount; i < rowPixels.length; i++) {
                const p = rowPixels[i];
                // Flee to nearest horizontal edge
                const distLeft = p.x;
                const distRight = (gridSize - 1) - p.x;
                const exitX = distLeft < distRight ? 0 : (gridSize - 1);

                const exit = { x: exitX, y: p.y };
                const path = engine.buildPath(p, exit);

                flowTasks.push({
                    pixel: p,
                    path,
                    onDone: () => engine.removePixel(p.id)
                });
            }

            // Missing targets (spawn)
            for (let i = commonCount; i < rowTargets.length; i++) {
                const t = rowTargets[i];
                // Spawn from nearest horizontal edge
                const distLeft = t.x;
                const distRight = (gridSize - 1) - t.x;
                const startX = distLeft < distRight ? 0 : (gridSize - 1);

                const pixel = engine.createPixel(startX, t.y, 0, t.c);
                pixel.opacity = 1;

                const path = engine.buildPath({ x: startX, y: t.y }, t);
                // If start == target, path is empty? buildPath handles it?
                // engines buildPath might return empty if same.

                if (path.length === 0) {
                    // Just appear there
                } else {
                    flowTasks.push({ pixel, path });
                }
            }

            // Add delay
            for (const task of flowTasks) {
                // Prepend current pos (or start pos) for delay
                // task.pixel matches start pos usually.
                // But for spawned pixels, start pos is the spawn point.
                // Wait, if I create pixel NOW, it exists.
                // It stays at startX, startY for `delaySteps`.
                const startPos = { x: task.pixel.x, y: task.pixel.y };
                const waitPath = Array(delaySteps).fill(startPos);

                // task.path might be empty if already at target (e.g. overlap)
                // If path is empty but we want delay? 
                // If path is empty, task finishes immediately. 
                // But we want it to "wait" before being "done"?
                // Actually if it's already there (overlap), it just sits there. 
                // The delay is for MOVEMENT. Static pixels don't need delay (they just exist).
                // But if we want a "wave", maybe we SHOULD move them? No.

                if (task.path && task.path.length > 0) {
                    task.path = [...waitPath, ...task.path];
                }
                tasks.push(task);
            }
        }

        return tasks;
    }
}
