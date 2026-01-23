import { PixelSwarmEngine } from '../packages/core/src/index.js';

async function testMorph() {
    console.log("Validating StrictElectionMorph...");

    const engine = new PixelSwarmEngine();

    // 1. Check strategy
    if (engine._morphStrategy.constructor.name !== "StrictElectionMorph") {
        console.error("❌ Default strategy is not StrictElectionMorph");
        process.exit(1);
    }
    console.log("✅ Strategy is StrictElectionMorph");

    // 2. Setup shapes
    const shapeA = ["##", "##"]; // 4 pixels (0,0)(1,0)(0,1)(1,1)
    const shapeB = ["...", ".#.", "..."]; // 1 pixel (1,1)

    PixelSwarmEngine.addShape("box", shapeA);
    PixelSwarmEngine.addShape("dot", shapeB);

    // 3. Test Excess Destruction (4 -> 1)
    console.log("\nTest: Excess Destruction (4 -> 1)");
    engine.setShape("box", { force: true, reduceMotion: true });

    // Setup transition to dot
    engine.setShape("dot");

    // We expect 1 pixel to remain (overlap at 1,1) and 3 to flee.
    // Tasks generation:
    const tasks = engine._tasks;
    const fleeTasks = tasks.filter(t => !!t.onDone);

    if (fleeTasks.length !== 3) {
        console.error(`❌ Expected 3 flee tasks, got ${fleeTasks.length}`);
        process.exit(1);
    } else {
        console.log("✅ Excess handled (3 flee tasks)");
    }

    // 4. Test Deficit Creation (1 -> 4)
    console.log("\nTest: Deficit Creation (1 -> 4)");
    // Reset to dot (1 pixel at 1,1)
    engine.setShape("dot", { force: true, reduceMotion: true });
    // Transition to box (4 pixels)
    engine.setShape("box");

    // Expect: 
    // - 1 pixel at (1,1) should reuse existing.
    // - 3 pixels should spawn at (0,0), (1,0), (0,1).
    // strict strategy creates pixels immediately.

    if (engine.pixels.length !== 4) {
        console.error(`❌ Expected 4 pixels, got ${engine.pixels.length}`);
        process.exit(1);
    }

    // Validate Coordinates final positions
    const coords = engine.pixels.map(p => `${p.x},${p.y}`).sort();
    const expected = ["0,0", "0,1", "1,0", "1,1"].sort();

    const match = coords.length === expected.length && coords.every((val, index) => val === expected[index]);

    if (!match) {
        console.error("❌ Pixel coordinates mismatch");
        console.log("Got:     ", coords);
        console.log("Expected:", expected);
        process.exit(1);
    } else {
        console.log("✅ Pixel coordinates match target (1:1 mapping success)");
    }

    // 5. Test ID Stability (Reuse)
    console.log("\nTest: Stable Assignment (Reuse)");
    PixelSwarmEngine.addShape("h", ["##", ".."]); // (0,0), (1,0)
    PixelSwarmEngine.addShape("v", ["#.", "#."]); // (0,0), (0,1)

    engine.setShape("h", { force: true, reduceMotion: true });
    // IDs: [1, 2]
    const idsBefore = engine.pixels.map(p => p.id).sort();

    engine.setShape("v");
    // (0,0) overlaps -> reuse ID X
    // (1,0) excess? No, wait.
    // Target has 2 pixels: (0,0), (0,1).
    // Current has 2 pixels: (0,0), (1,0).
    // (0,0) matches (0,0).
    // (1,0) should move to (0,1).
    // So both IDs should be preserved. No create/destroy.

    const idsAfter = engine.pixels.map(p => p.id).sort();

    const idsMatch = idsBefore.length === idsAfter.length && idsBefore.every((val, index) => val === idsAfter[index]);

    if (!idsMatch) {
        console.error("❌ IDs changed! Reuse failed.");
        console.log("Before:", idsBefore);
        console.log("After: ", idsAfter);
        process.exit(1);
    } else {
        console.log("✅ IDs preserved (Reuse success)");
    }

    // --- Helper: Render Grid ---
    function render(engine, label) {
        console.log(`\n--- ${label} ---`);
        const grid = Array(16).fill().map(() => Array(16).fill('.'));
        for (const p of engine.pixels) {
            if (p.x >= 0 && p.x < 16 && p.y >= 0 && p.y < 16) {
                // Display color index if present, else #
                grid[p.y][p.x] = p.c !== undefined ? String(p.c) : '#';
            }
        }
        console.log(grid.map(row => row.join(' ')).join('\n'));
    }

    // 6. Test Color Preservation & Visual Check
    console.log("\nTest: Color Preservation & Visual");
    // Shape C1: 2 pixels, color 1.
    const shapeC1 = [
        { x: 5, y: 5, c: 1 },
        { x: 6, y: 5, c: 1 }
    ];
    // Shape C2: 2 pixels, color 2.
    const shapeC2 = [
        { x: 5, y: 5, c: 2 }, // Same pos, diff color
        { x: 6, y: 6, c: 2 }  // Moved, diff color
    ];

    PixelSwarmEngine.addShape("c1", shapeC1);
    PixelSwarmEngine.addShape("c2", shapeC2);

    engine.setShape("c1", { force: true, reduceMotion: true });
    render(engine, "Color 1 (c=1)");

    // Check initial colors
    if (!engine.pixels.every(p => p.c === 1)) {
        console.error("❌ Initial colors wrong");
        process.exit(1);
    }

    engine.setShape("c2");
    render(engine, "Color 2 (c=2)");

    // Check final colors
    if (!engine.pixels.every(p => p.c === 2)) {
        console.error("❌ Final colors wrong (expected all 2)");
        process.exit(1);
    } else {
        console.log("✅ Colors updated correctly");
    }

    console.log("\nALL TESTS PASSED");
}

testMorph().catch(e => {
    console.error(e);
    process.exit(1);
});
