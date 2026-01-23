const GRID_SIZE = 16;
const DEFAULT_STEP_MS = 40;
const FADE_MS = 200; // Used for logical duration of fade out in engine if needed, or just status

import { NearestNeighborMorph } from './morphs/NearestNeighborMorph.js';
import { LineByLineMorph } from './morphs/LineByLineMorph.js';
import { StrictElectionMorph } from './morphs/StrictElectionMorph.js';

// --- Geometry Helpers ---

function keyFromCoord(x, y) {
    return `${x},${y}`;
}

function parseKey(key) {
    const parts = key.split(",");
    return {
        x: Number(parts[0]),
        y: Number(parts[1]),
    };
}

function manhattan(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function buildPath(start, end) {
    const path = [];
    let x = start.x;
    let y = start.y;
    while (x !== end.x) {
        x += x < end.x ? 1 : -1;
        path.push({ x, y });
    }
    while (y !== end.y) {
        y += y < end.y ? 1 : -1;
        path.push({ x, y });
    }
    return path;
}

// --- Shapes Data ---

const SHAPE_PATTERNS = {
    exclamation: [
        "................",
        "................",
        ".......##.......",
        ".......##.......",
        ".......##.......",
        ".......##.......",
        ".......##.......",
        ".......##.......",
        ".......##.......",
        ".......##.......",
        ".......##.......",
        "................",
        ".......##.......",
        ".......##.......",
        "................",
        "................",
    ],
    question: [
        "................",
        ".....######.....",
        "....##....##....",
        "........##......",
        ".......##.......",
        "......##........",
        "......##........",
        "................",
        "......##........",
        "......##........",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
    ],
    arrow: [
        "................",
        "................",
        "................",
        "................",
        "............##..",
        "...........###..",
        "..###########...",
        "..###########...",
        "...........###..",
        "............##..",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
    ],
    coffee: [
        "................",
        "................",
        "................",
        "................",
        "................",
        "....######......",
        "...##....##.....",
        "...##....##..##.",
        "...##....##..##.",
        "...##....##.....",
        "....######......",
        ".....####.......",
        "................",
        "................",
        "................",
        "................",
    ],
    skull: [
        "................",
        ".....######.....",
        "....########....",
        "...##########...",
        "...##..##..##...",
        "...##########...",
        "....##.##.##....",
        "....########....",
        ".....######.....",
        ".....######.....",
        "......####......",
        "......####......",
        "................",
        "................",
        "................",
        "................",
    ],
    bomb: [
        "......##........",
        ".......#........",
        "....#######.....",
        "...#########....",
        "..###########...",
        "..###########...",
        "..###########...",
        "..###########...",
        "...#########....",
        "....#######.....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
    ],
    heart: [
        "................",
        "................",
        "...##.....##....",
        "..####...####...",
        ".#####...#####..",
        ".#############..",
        ".#############..",
        "..###########...",
        "...#########....",
        "....#######.....",
        ".....#####......",
        "......###.......",
        ".......#........",
        "................",
        "................",
        "................",
    ],
    // Digits
    "0": [".....####.......", "....##..##......", "....##..##......", "....##..##......", "....##..##......", ".....####.......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "1": ["......##........", ".....###........", "......##........", "......##........", "......##........", ".....####.......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "2": [".....####.......", "....##..##......", ".......##.......", "......##........", ".....##.........", "....######......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "3": [".....####.......", "....##..##......", ".......##.......", "....##..##......", ".....####.......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "4": ["......##........", ".....###........", "....##.##.......", "...#######......", ".......##.......", ".......##.......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "5": ["....######......", "....##..........", "....#####.......", "........##......", "....##..##......", ".....####.......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "6": [".....####.......", "....##..........", "....#####.......", "....##..##......", "....##..##......", ".....####.......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "7": ["....######......", "........##......", ".......##.......", "......##........", ".....##.........", "....##..........", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "8": [".....####.......", "....##..##......", ".....####.......", "....##..##......", "....##..##......", ".....####.......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    "9": [".....####.......", "....##..##......", "....######......", "........##......", ".......##.......", ".....####.......", "................", "................", "................", "................", "................", "................", "................", "................", "................", "................"],
    empty: [],
};

function buildShapeFromAscii(lines) {
    const coords = [];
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

const SHAPES = Object.fromEntries(
    Object.entries(SHAPE_PATTERNS).map(([name, lines]) => [
        name,
        buildShapeFromAscii(lines),
    ])
);

const SHAPE_ALIASES = {
    loading: "loading",
    idle: "loading",
    "!": "exclamation",
    exclamation: "exclamation",
    "?": "question",
    question: "question",
    arrow: "arrow",
    right: "arrow",
    coffee: "coffee",
    cup: "coffee",
    skull: "skull",
    death: "skull",
    bomb: "bomb",
    boom: "bomb",
    heart: "heart",
    love: "heart",
    "0": "0", "1": "1", "2": "2", "3": "3", "4": "4",
    "5": "5", "6": "6", "7": "7", "8": "8", "9": "9",
    empty: "empty",
    clear: "empty",
    none: "empty"
};

// --- Engine Class ---

class PixelSwarmEngine {
    constructor() {
        this._pixels = new Map(); // map<id, pixelData>
        this._pixelByKey = new Map(); // map<"x,y", pixelData> (cache for spatial lookup)
        this._nextId = 1;
        this._tasks = [];
        this._stepMs = DEFAULT_STEP_MS;
        this._lastStepTime = 0;
        this._shape = "loading";
        this._density = 0.18; // Default density
        this._idleTimer = null;
        this._onIdleTick = this._onIdleTick.bind(this);



        this._morphStrategy = new StrictElectionMorph();
        this._strategies = {
            "nearest": new NearestNeighborMorph(),
            "scanline": new LineByLineMorph(),
            "strict": new StrictElectionMorph(),
        };

        // Status callbacks (optional, can be polled too)
        this.onStateChange = null;
    }

    static get SHAPES() { return SHAPES; }
    static get ALIASES() { return SHAPE_ALIASES; }

    /**
     * @param {string} name 
     * @param {string[] | Array<{x:number, y:number, c?:number}> | Array<[number, number, number?]>} source 
     */
    static addShape(name, source) {
        const key = String(name).trim().toLowerCase();
        let coords;

        if (Array.isArray(source) && source.length > 0) {
            const first = source[0];

            if (typeof first === 'string') {
                // ASCII art format ["####", "....", ...]
                coords = buildShapeFromAscii(source);
            } else if (Array.isArray(first)) {
                // Compact tuple format [[x, y, c?], ...]
                coords = source.map(p => ({ x: Number(p[0]), y: Number(p[1]), c: p[2] }));
            } else if (typeof first === 'object') {
                // Object format [{x, y, c?}, ...]
                coords = source.map(p => ({ x: Number(p.x), y: Number(p.y), c: p.c }));
            } else {
                coords = [];
            }
        } else {
            coords = [];
        }

        SHAPES[key] = coords;
        SHAPE_ALIASES[key] = key;
    }

    static normalizeShapeName(value) {
        const raw = String(value || "loading").trim().toLowerCase();
        return SHAPE_ALIASES[raw] || "loading";
    }

    get pixels() {
        return Array.from(this._pixels.values());
    }

    set speed(ms) {
        const newVal = ms > 0 ? ms : DEFAULT_STEP_MS;
        if (this._stepMs !== newVal) {
            this._stepMs = newVal;
            // If idle is running, restart it to pick up new speed
            if (this._idleTimer) {
                this._stopIdle();
                this._startIdle();
            }
        }
    }

    get density() {
        return this._density;
    }

    set density(val) {
        this._density = Math.max(0, Math.min(1, Number(val) || 0.18));
    }

    // --- Public API ---

    tick(timestamp) {
        let changed = false;

        // Standard Movement Logic
        if (this._tasks.length > 0) {
            if (this._lastStepTime === 0) {
                this._lastStepTime = timestamp;
            }

            if (timestamp - this._lastStepTime >= this._stepMs) {
                const remaining = [];
                for (const task of this._tasks) {
                    if (task.path.length === 0) {
                        if (task.onDone) task.onDone();
                        continue;
                    }

                    const next = task.path.shift();
                    this._movePixel(task.pixel, next.x, next.y);
                    changed = true;

                    if (task.path.length === 0) {
                        if (task.onDone) task.onDone();
                    } else {
                        remaining.push(task);
                    }
                }
                this._tasks = remaining;
                this._lastStepTime = timestamp;
            }
        } else {
            this._lastStepTime = 0;
        }

        return changed;
    }

    clear() {
        this.setShape("empty", { force: true });
    }

    setMorphStrategy(name) {
        if (this._strategies[name]) {
            this._morphStrategy = this._strategies[name];
        } else {
            console.warn(`Unknown strategy: ${name}`);
        }
    }

    setMorphStrategy(name) {
        if (this._strategies[name]) {
            this._morphStrategy = this._strategies[name];
        } else {
            console.warn(`Unknown strategy: ${name}`);
        }
    }

    setShape(shapeName, options = {}) {
        const name = PixelSwarmEngine.normalizeShapeName(shapeName);

        // Handle backward compatibility: if options is boolean, treat as reduceMotion
        let reduceMotion = false;
        let noFade = false;
        let force = false;

        if (typeof options === 'boolean') {
            reduceMotion = options;
        } else if (typeof options === 'object') {
            reduceMotion = !!options.reduceMotion;
            noFade = !!options.noFade;
            force = !!options.force;
        }

        if (!force && name === this._shape && this._tasks.length === 0) {
            if (name !== 'loading') return; // Already there
            // If loading, we continue idle pattern, but ensure timer is running
            this._startIdle();
            return;
        }

        this._shape = name;
        this._tasks = []; // Cancel current tasks
        this._lastStepTime = 0;

        // Handle "empty" shape specifically (clear)
        if (name === 'empty') {
            this._stopIdle();
            this._startTransition('empty', noFade); // Will target empty coords
            return;
        }

        if (name === 'loading') {
            this._startIdle();
            // Transition potential existing pixels to random spread or keep them?
            // "Loading" just means "Start Idle Behavior".
            // existing pixels become the seed for idle.
            return;
        }

        this._stopIdle();

        if (reduceMotion) {
            this._applyShapeInstant(name);
        } else {
            this._startTransition(name, noFade);
        }
    }

    // --- Internals ---

    _startIdle() {
        if (this._idleTimer) return;
        // We assume 6 steps worth of time for idle interval
        const interval = Math.max(120, Math.round(this._stepMs * 6));
        this._idleTimer = setInterval(this._onIdleTick, interval);
        // Force an immediate tick if we are just starting and empty? 
        // No, let interval handle it.
    }

    _stopIdle() {
        if (this._idleTimer) {
            clearInterval(this._idleTimer);
            this._idleTimer = null;
        }
    }

    _onIdleTick() {
        // Idle logic replicate
        const total = GRID_SIZE * GRID_SIZE;
        const currentFill = this._pixels.size / total;
        const targetFill = this._density;
        const shouldAdd = currentFill < targetFill ? true : (currentFill > targetFill ? false : Math.random() > 0.5);

        const changes = 4;
        for (let i = 0; i < changes; i++) {
            if (shouldAdd) this._addRandomPixel();
            else this._removeRandomPixel();
        }

        if (this.onStateChange) this.onStateChange();
    }

    _addRandomPixel() {
        if (this._pixels.size >= GRID_SIZE * GRID_SIZE) return;
        for (let attempts = 0; attempts < 10; attempts++) {
            const x = Math.floor(Math.random() * GRID_SIZE);
            const y = Math.floor(Math.random() * GRID_SIZE);
            const key = keyFromCoord(x, y);
            if (!this._pixelByKey.has(key)) {
                this._createPixel(x, y, 0); // Start Opacity 0
                // In engine, we can just say opacity becomes 1 instantly or via flags
                // But original used transition CSS.
                // To notify renderer:
                const p = this._pixelByKey.get(key);
                p.opacity = 1; // Logic says it's visible. Renderer should handle fade in if new.
                return;
            }
        }
    }

    _removeRandomPixel() {
        if (this._pixels.size === 0) return;
        const pixels = Array.from(this._pixels.values());
        const p = pixels[Math.floor(Math.random() * pixels.length)];

        // Flee to nearest edge instead of vanishing? 
        // For idle "sparkle", vanishing (fading) is fine.
        // But user asked for "fleeing" in general. 
        // Let's keep idle sparkle simple (fade out) for now, as it's "ambient".
        // Or should strictly follow "flee"? 
        // Idle is adding/removing locally. "Fleeing" looks better for shape transitions.

        // Let's remove instantly from logic (renderer fades)
        p.opacity = 0;
        this._removePixel(p.id);
    }

    _applyShapeInstant(shapeName) {
        const target = SHAPES[shapeName] || [];
        const targetKeys = new Set(target.map(c => keyFromCoord(c.x, c.y)));

        // Remove unrelated
        for (const [key, pixel] of this._pixelByKey.entries()) {
            if (!targetKeys.has(key)) {
                this._removePixel(pixel.id);
            }
        }

        // Add missing
        for (const coord of target) {
            const key = keyFromCoord(coord.x, coord.y);
            if (!this._pixelByKey.has(key)) {
                this._createPixel(coord.x, coord.y, 1, coord.c);
            } else {
                // Update Color if present
                const p = this._pixelByKey.get(key);
                if (coord.c !== undefined && p.c !== coord.c) p.c = coord.c;
            }
        }
    }

    _startTransition(shapeName, noFade = false) {
        const target = shapeName === 'empty' ? [] : (SHAPES[shapeName] || []);

        // Prepare Engine Interface for Strategy
        const engineInterface = {
            gridSize: GRID_SIZE,
            keyFromCoord: keyFromCoord,
            manhattan: manhattan,
            buildPath: buildPath,
            findNearestEdge: this._findNearestEdge.bind(this),
            createPixel: this._createPixel.bind(this),
            removePixel: this._removePixel.bind(this),
        };

        const currentPixels = Array.from(this._pixels.values());

        // Delegate to strategy
        const tasks = this._morphStrategy.computeTasks(currentPixels, target, engineInterface);

        this._tasks = tasks;
    }

    _startTransitionLegacy(shapeName, noFade = false) {
        const target = shapeName === 'empty' ? [] : (SHAPES[shapeName] || []);

        const currentPixels = Array.from(this._pixels.values());
        const targetCoords = [...target]; // Copy so we can splice

        // We want to match current pixels to target coords to minimize movement distance
        // This is a matching problem. Greedy approach:
        // 1. For each target coord, find closest available pixel.
        // 2. Assign path.
        // 3. Leftover pixels -> flee to edge.
        // 4. Leftover target coords -> spawn at edge.

        const tasks = [];
        const usedPixelIds = new Set();
        const assignedTargets = new Set(); // indices of targetCoords

        // 1. Assign Keepers
        // Optimization: First pass, direct matches (overlap) stay put
        for (let i = 0; i < targetCoords.length; i++) {
            const t = targetCoords[i];
            const key = keyFromCoord(t.x, t.y);
            const p = this._pixelByKey.get(key);
            if (p && !usedPixelIds.has(p.id)) {
                usedPixelIds.add(p.id);
                assignedTargets.add(i);
                // Update color
                if (t.c !== undefined && p.c !== t.c) p.c = t.c;
            }
        }

        // 2. Move remaining pixels to remaining targets (Greedy)
        // Sort remaining targets? No, just iterate.
        const remainingTargets = targetCoords.filter((_, i) => !assignedTargets.has(i));
        const availablePixels = currentPixels.filter(p => !usedPixelIds.has(p.id));

        for (const t of remainingTargets) {
            if (availablePixels.length === 0) {
                // No more pixels, need to spawn later
                break;
            }

            // Find closest available pixel
            let bestIdx = -1;
            let bestDist = Infinity;

            for (let i = 0; i < availablePixels.length; i++) {
                const p = availablePixels[i];
                const d = manhattan(p, t);
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }

            const p = availablePixels.splice(bestIdx, 1)[0];
            usedPixelIds.add(p.id);

            // Plan path
            const path = buildPath(p, t);
            if (t.c !== undefined && p.c !== t.c) p.c = t.c;

            if (path.length > 0) {
                tasks.push({ pixel: p, path });
            }
        }

        // 3. Excess Pixels -> Flee to Edge
        // availablePixels now contains the leftovers
        for (const p of availablePixels) {
            const exit = this._findNearestEdge(p, null); // null blocked = flee anywhere
            const path = buildPath(p, exit);

            // Task will remove pixel at end
            tasks.push({
                pixel: p,
                path,
                onDone: () => {
                    this._removePixel(p.id);
                }
            });
        }

        // 4. Missing Targets -> Spawn at Edge
        // Filter targets that were not satisfied in step 2
        // We can just recount: remainingTargets was the list of targets NOT satisfied by overlap.
        // We iterated them. If we ran out of pixels, the rest of the loop didn't run.
        // We need to know which ones were skipped.

        // Actually, simpler logic:
        // We have `remainingTargets`.
        // We used `min(remainingTargets.length, initialAvailablePixels.length)` of them.
        // The rest are missing.
        const satisfiedCount = Math.min(remainingTargets.length, (currentPixels.length - usedPixelIds.size) + availablePixels.length /*wait no math error here*/);
        // availablePixels was mutated (spliced). 
        // So satisfied count is just (initial_available - final_available). 
        // Easier: Just iterate the remaining items in the array if we loop by index?
        // Let's re-do loop 2 to capture missing ones.

        const pixelsNeededCount = remainingTargets.length;
        const pixelsAvailableCount = currentPixels.length - [...assignedTargets].length; // or just initial availablePixels length

        // Actually, just compare counts.
        // If we had more targets than pixels, we need to create (targets.length - (assignedByOverlap + assignedByMove)).
        // Since we iterated `remainingTargets` and sliced `availablePixels`,
        // any target not reached (because loop broke) needs creation.

        const unsatisfiedTargets = remainingTargets.slice(currentPixels.length - assignedTargets.size);
        // Wait, logic:
        // availablePixels has N items. remainingTargets has M items.
        // If N >= M: we used M pixels. 0 targets unsatisfied. N-M pixels flee.
        // If M > N: we used N pixels. M-N targets unsatisfied. 0 pixels flee.

        // Because of splice, `availablePixels` holds the leftovers (correct).
        // Unsatisfied targets are those we didn't visit in the loop if we break?
        // Or if we iterate targets, we check if availablePixels is empty.

        let startSpawnIdx = 0;
        if (currentPixels.length - assignedTargets.size > 0) {
            // We had pixels. We used some. 
            startSpawnIdx = currentPixels.length - assignedTargets.size;
            // If we had 5 pixels, 10 targets. 
            // We used 5. startSpawnIdx = 5. Targets 5..9 need spawn.
        }

        // Safe bet: re-calculate based on what we matched
        // But actually, we need the exact coordinates that were not matched.
        // Let's refactor the loop 2 slightly to be robust.

        const targetsToSpawn = [];

        // Iterate ALL remaining Targets
        // Reset availablePixels for clarity
        const bindablePixels = currentPixels.filter(p => !usedPixelIds.has(p.id));

        for (const t of remainingTargets) {
            if (bindablePixels.length > 0) {
                // ... logic to find best pixel ...
                let bestIdx = -1;
                let bestDist = Infinity;
                for (let i = 0; i < bindablePixels.length; i++) {
                    const p = bindablePixels[i];
                    const d = manhattan(p, t);
                    if (d < bestDist) { bestDist = d; bestIdx = i; }
                }
                const p = bindablePixels.splice(bestIdx, 1)[0];
                const path = buildPath(p, t);
                if (t.c !== undefined && p.c !== t.c) p.c = t.c;
                if (path.length > 0) tasks.push({ pixel: p, path });
            } else {
                targetsToSpawn.push(t);
            }
        }

        for (const p of bindablePixels) {
            // Flee
            const exit = this._findNearestEdge(p, null);
            const path = buildPath(p, exit);
            tasks.push({
                pixel: p,
                path,
                onDone: () => this._removePixel(p.id)
            });
        }

        for (const t of targetsToSpawn) {
            const entry = this._findNearestEdge(t, null); // Spawn closest
            // blocked param is mostly for overlap. Null is fine.
            const startOpacity = noFade ? 1 : 0;
            const pixel = this._createPixel(entry.x, entry.y, startOpacity, t.c);
            pixel.opacity = 1; // Renderer will animate 0->1

            const path = buildPath(entry, t);
            if (path.length > 0) {
                tasks.push({ pixel, path });
            } else {
                this._movePixel(pixel, t.x, t.y);
            }
        }

        this._tasks = tasks;
    }

    _findNearestIndex(target, candidates) {
        let bestIndex = 0;
        let bestDist = Infinity;
        for (let i = 0; i < candidates.length; i++) {
            const d = manhattan(target, candidates[i]);
            if (d < bestDist) { bestDist = d; bestIndex = i; }
        }
        return bestIndex;
    }

    _findNearestEdge(coord, blocked) {
        const max = GRID_SIZE - 1;
        const candidates = [
            { x: coord.x, y: 0 },
            { x: 0, y: coord.y },
            { x: max, y: coord.y },
            { x: coord.x, y: max },
        ];

        // Also corners?
        candidates.push({ x: 0, y: 0 }, { x: max, y: 0 }, { x: 0, y: max }, { x: max, y: max });

        // Simple closest
        const best = this._pickClosestEdge(coord, candidates, blocked);
        return best || candidates[0];
    }

    // ... rest same ...

    _pickClosestEdge(coord, candidates, blocked) {
        let best = null;
        let bestDist = Infinity;
        for (const cand of candidates) {
            const key = keyFromCoord(cand.x, cand.y);
            if (blocked && blocked.has(key)) continue;

            const d = manhattan(coord, cand);
            if (d < bestDist) { bestDist = d; best = cand; }
        }
        return best;
    }

    _createPixel(x, y, opacity = 1, c = undefined) {
        const id = this._nextId++;
        const pixel = { id, x, y, opacity, c };
        this._pixels.set(id, pixel);
        this._pixelByKey.set(keyFromCoord(x, y), pixel);
        return pixel;
    }

    _removePixel(id) {
        const pixel = this._pixels.get(id);
        if (!pixel) return;

        this._pixels.delete(id);

        const key = keyFromCoord(pixel.x, pixel.y);
        if (this._pixelByKey.get(key) === pixel) {
            this._pixelByKey.delete(key);
        }
    }

    _movePixel(pixel, x, y) {
        const oldKey = keyFromCoord(pixel.x, pixel.y);
        if (this._pixelByKey.get(oldKey) === pixel) {
            this._pixelByKey.delete(oldKey);
        }

        pixel.x = x;
        pixel.y = y;

        const newKey = keyFromCoord(x, y);
        this._pixelByKey.set(newKey, pixel);
    }
}

export { PixelSwarmEngine, GRID_SIZE };
export * from './palette.js';
