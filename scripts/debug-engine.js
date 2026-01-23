import { PixelSwarmEngine, GRID_SIZE } from '../packages/core/src/index.js';

const engine = new PixelSwarmEngine();

// Helper to render grid
function renderGrid() {
    const grid = Array(GRID_SIZE).fill().map(() => Array(GRID_SIZE).fill('.'));
    for (const p of engine.pixels) {
        if (p.x >= 0 && p.x < GRID_SIZE && p.y >= 0 && p.y < GRID_SIZE) {
            grid[p.y][p.x] = '#';
        }
    }
    return grid.map(row => row.join('')).join('\n');
}

async function runScenario() {
    console.log("--- Initial State (Loading) ---");
    // Simulate some ticks to let loading populate
    for (let i = 0; i < 20; i++) {
        engine._onIdleTick();
        engine.tick(i * 50);
    }
    console.log(renderGrid());
    console.log(`Pixels: ${engine.pixels.length}`);

    console.log("\n--- Switch to Exclamation (Force Transition) ---");
    engine.setShape("exclamation");

    // Run animation
    let time = 1000;
    const step = 50;
    for (let i = 0; i < 50; i++) {
        time += step;
        engine.tick(time);
        if (engine._tasks.length === 0) break;
    }
    console.log(renderGrid());
    console.log(`Pixels: ${engine.pixels.length}`);
    verifyShapeCoverage(engine, "exclamation");

    console.log("\n--- Switch to Arrow (Force Force) ---");
    engine.setShape("arrow", { force: true });

    for (let i = 0; i < 50; i++) {
        time += step;
        engine.tick(time);
        if (engine._tasks.length === 0) break;
    }
    console.log(renderGrid());
    console.log(`Pixels: ${engine.pixels.length}`);
    verifyShapeCoverage(engine, "arrow");

    console.log("\n--- Switch back to Loading ---");
    engine.setShape("loading");

    // Simulate idle for a bit
    for (let i = 0; i < 10; i++) {
        time += 200; // Idle interval
        engine._onIdleTick();
        engine.tick(time);
    }
    console.log(renderGrid());
    console.log(`Pixels: ${engine.pixels.length}`);

    console.log("\n--- Switch Strategy to Scanline ---");
    engine.setMorphStrategy("scanline");

    console.log("\n--- Switch to Heart (Scanline) ---");
    engine.setShape("heart");
    time = 2000;
    // Scanline might take longer due to delay
    for (let i = 0; i < 80; i++) {
        time += step;
        engine.tick(time);
        if (engine._tasks.length === 0) break;
    }
    console.log(renderGrid());
    console.log(`Pixels: ${engine.pixels.length}`);
    verifyShapeCoverage(engine, "heart");

    console.log("\n--- Switch Strategy back to Nearest ---");
    engine.setMorphStrategy("nearest");

    console.log("\n--- Clear ---");
    engine.clear();
    for (let i = 0; i < 50; i++) {
        time += step;
        engine.tick(time);
    }
    console.log(renderGrid());
    console.log(`Pixels: ${engine.pixels.length}`);
    // Verify coverage
    verifyShapeCoverage(engine, "empty");
}

function verifyShapeCoverage(engine, shapeName) {
    const target = engine.constructor.SHAPES[shapeName] || [];
    const pixelSet = new Set(engine.pixels.map(p => `${p.x},${p.y}`));

    let missing = 0;
    for (const t of target) {
        if (!pixelSet.has(`${t.x},${t.y}`)) {
            missing++;
        }
    }

    console.log(`[Verify] Shape: ${shapeName}, Pixels: ${engine.pixels.length}, TargetSize: ${target.length}, Missing: ${missing}`);

    // Also check for zombies (pixels not in target)?
    // In strict match, pixels.length should equal target.length (unless transition anim is weird)
    // But verify missing is key.
}

runScenario();
