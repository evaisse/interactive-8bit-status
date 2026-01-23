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

    console.log("\n--- Switch to Arrow ---");
    engine.setShape("arrow");

    for (let i = 0; i < 50; i++) {
        time += step;
        engine.tick(time);
        if (engine._tasks.length === 0) break;
    }
    console.log(renderGrid());
    console.log(`Pixels: ${engine.pixels.length}`);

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

    console.log("\n--- Clear ---");
    engine.clear();
    for (let i = 0; i < 50; i++) {
        time += step;
        engine.tick(time);
    }
    console.log(renderGrid());
    console.log(`Pixels: ${engine.pixels.length}`);
}

runScenario();
