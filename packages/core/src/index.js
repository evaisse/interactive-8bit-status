const GRID_SIZE = 16;
const DEFAULT_STEP_MS = 40;
const FADE_MS = 200; // Used for logical duration of fade out in engine if needed, or just status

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
    "5": "5", "6": "6", "7": "7", "8": "8", "9": "9"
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

        // Status callbacks (optional, can be polled too)
        this.onStateChange = null;
    }

    static get SHAPES() { return SHAPES; }
    static get ALIASES() { return SHAPE_ALIASES; }

    /**
     * @param {string} name 
     * @param {string[] | Array<{x:number, y:number, c?:number}>} source 
     */
    static addShape(name, source) {
        const key = String(name).trim().toLowerCase();
        let coords;

        if (Array.isArray(source) && typeof source[0] === 'string') {
            coords = buildShapeFromAscii(source);
        } else {
            // Assume coordinate list
            // Ensure we clone and keep only safe props
            coords = source.map(p => ({ x: Number(p.x), y: Number(p.y), c: p.c }));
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
        this._stepMs = ms > 0 ? ms : DEFAULT_STEP_MS;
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

        // Handle Idle State (if loading) - we need to run this logic externally 
        // or simulate it here. In original main.js, it uses setInterval.
        // For a pure engine, we can check a timer, or rely on caller to drive 'idle'.
        // Let's stick to the 'external driver' pattern for animation frames, 
        // but maybe we can keep the simple setInterval for idle logic if environment supports it?
        // Yes, setInterval is standard JS.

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
            // If loading, we continue idle pattern
        }

        this._shape = name;
        this._tasks = []; // Cancel current tasks
        this._lastStepTime = 0;

        if (name === 'loading') {
            this._startIdle();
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
        // Mark for removal
        p.opacity = 0;
        // In logical engine, we can remove it immediately or delayed?
        // Main.js did: set opacity 0, wait FADE_MS, then remove.
        // We should replicate this for consistency if we want the engine to handle lifecycle.
        // OR let the renderer handle the "fading out" visual.
        // Ideally Engine says "Destroying this pixel", Renderer plays death anim.
        // BUT for simplicity and 1:1 port:
        this._removePixel(p.id); // For idle, instant remove from logical grid seems safer for now
    }

    _applyShapeInstant(shapeName) {
        const target = SHAPES[shapeName];
        if (!target) return;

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
        const target = SHAPES[shapeName];
        if (!target) return;

        const currentKeys = new Set(this._pixelByKey.keys());
        const targetKeys = new Set(target.map(c => keyFromCoord(c.x, c.y)));

        const available = [];
        for (const [key, pixel] of this._pixelByKey.entries()) {
            if (!targetKeys.has(key)) {
                available.push({ pixel, x: pixel.x, y: pixel.y });
            }
        }

        const missing = [];
        for (const coord of target) {
            const key = keyFromCoord(coord.x, coord.y);
            if (!currentKeys.has(key)) {
                missing.push(coord);
            } else {
                // Pixel exists at goal, update its color
                const p = this._pixelByKey.get(key);
                if (coord.c !== undefined && p.c !== coord.c) p.c = coord.c;
            }
        }

        const tasks = [];
        const remainingMissing = [];

        // 1. Move available to missing
        for (const targetCoord of missing) {
            if (available.length === 0) {
                remainingMissing.push(targetCoord);
                continue;
            }
            const nearestIndex = this._findNearestIndex(targetCoord, available);
            const chosen = available.splice(nearestIndex, 1)[0];
            const path = buildPath(chosen, targetCoord);

            // Allow pixel to adopt target color
            if (targetCoord.c !== undefined && chosen.pixel.c !== targetCoord.c) {
                chosen.pixel.c = targetCoord.c;
            }

            if (path.length > 0) {
                tasks.push({ pixel: chosen.pixel, path });
            }
        }

        const blockedEntries = new Set(currentKeys);
        // 2. Spawn new pixels for remaining missing
        for (const targetCoord of remainingMissing) {
            const entry = this._findNearestEdge(targetCoord, blockedEntries);
            blockedEntries.add(keyFromCoord(entry.x, entry.y));

            // Create at edge with opacity 0 (if fade allowed), else 1
            const startOpacity = noFade ? 1 : 0;
            const pixel = this._createPixel(entry.x, entry.y, startOpacity, targetCoord.c);

            // Animate opacity up (handled by renderer observing state change 0->1)
            // If noFade is true, opacity is already 1, nothing changes visually except position updates
            pixel.opacity = 1;

            const path = buildPath(entry, targetCoord);
            if (path.length > 0) {
                tasks.push({ pixel, path });
            } else {
                // Already at target (edge case)
                this._movePixel(pixel, targetCoord.x, targetCoord.y);
            }
        }

        const blockedExits = new Set(blockedEntries);
        // 3. Remove excess pixels
        for (const extra of available) {
            const exit = this._findNearestEdge(extra, blockedExits);
            blockedExits.add(keyFromCoord(exit.x, exit.y));

            const performRemoval = () => {
                const p = extra.pixel;
                if (noFade) {
                    this._removePixel(p.id);
                } else {
                    p.opacity = 0; // Trigger fade out
                    setTimeout(() => this._removePixel(p.id), FADE_MS);
                }
            };

            const path = buildPath(extra, exit);
            if (path.length > 0) {
                tasks.push({
                    pixel: extra.pixel,
                    path,
                    onDone: performRemoval
                });
            } else {
                performRemoval();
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

        const edges = [];
        for (let x = 0; x <= max; x += 1) {
            edges.push({ x, y: 0 });
            edges.push({ x, y: max });
        }
        for (let y = 1; y < max; y += 1) {
            edges.push({ x: 0, y });
            edges.push({ x: max, y });
        }

        const primary = this._pickClosestEdge(coord, candidates, blocked);
        if (primary) return primary;

        const fallback = this._pickClosestEdge(coord, edges, blocked);
        return fallback || candidates[0];
    }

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
