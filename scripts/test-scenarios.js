
import fs from 'fs';
import path from 'path';
import SimpleGif from './utils/SimpleGif.js';
import { PixelSwarmEngine } from '../packages/core/src/index.js';

const SCENARIO_DIR = path.resolve('scenarios');
const OUTPUT_DIR = path.resolve('tests/output');

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Color Palette (Neo-Retro v4 from doc)
// In engine, pixel.c is the color index or value?
// Engine uses `pixel.c` which often is passed directly. 
// If tests use indices, we need a map. 
// Let's define a fixed palette for the visual output.
const PALETTE = [
    [23, 51, 24],    // 0: #173318 (Background)
    [138, 79, 209],  // 1: #8a4fd1 (Violet)
    [114, 198, 237], // 2: #72c6ed (Cyan)
    [240, 140, 174], // 3: #f08cae (Pink)
    [230, 184, 0],   // 4: #e6b800 (Yellow)
    [15, 34, 16],    // 5: Darker Green
    [255, 255, 255], // 6: White
];

// Parser
function parseScenario(content) {
    const lines = content.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const commands = [];
    let currentShapeLines = null;
    let currentShapeName = null;

    for (const line of lines) {
        const parts = line.split(/\s+/);
        const verb = parts[0].toUpperCase();

        if (currentShapeLines !== null) {
            // We are reading shape data
            if (line.includes('.') || line.includes('#')) {
                currentShapeLines.push(line);
                continue;
            } else {
                // Done reading shape
                commands.push({ type: 'DEFINE_SHAPE', name: currentShapeName, data: currentShapeLines });
                currentShapeLines = null;
                // Fallthrough to process this line as command
            }
        }

        if (verb === 'SHAPE_DEF') {
            currentShapeName = parts[1];
            currentShapeLines = [];
        } else if (verb === 'SHAPE') { // Set Shape
            commands.push({ type: 'SET_SHAPE', name: parts[1] });
        } else if (verb === 'MORPH') {
            commands.push({ type: 'MORPH', name: parts[1] });
        } else if (verb === 'WAIT') {
            commands.push({ type: 'WAIT', ticks: parseInt(parts[1] || 10) });
        } else if (verb === 'RENDER') {
            commands.push({ type: 'RENDER', frames: parseInt(parts[1] || 10) });
        }
    }

    // Catch pending shape
    if (currentShapeLines !== null) {
        commands.push({ type: 'DEFINE_SHAPE', name: currentShapeName, data: currentShapeLines });
    }

    return commands;
}

async function runScenario(scenarioFile) {
    console.log(`Running scenario: ${scenarioFile}`);
    const content = fs.readFileSync(scenarioFile, 'utf8');
    const commands = parseScenario(content);
    const name = path.basename(scenarioFile, path.extname(scenarioFile));

    const engine = new PixelSwarmEngine();
    // Default color 1 (Violet)
    // Engine defaults: grid 16x16.

    const gif = new SimpleGif(16, 16, PALETTE);

    const captureFrame = () => {
        // Build frame buffer (index array)
        const frame = new Array(16 * 16).fill(0); // 0 = Background
        for (const p of engine.pixels) {
            if (p.x >= 0 && p.x < 16 && p.y >= 0 && p.y < 16) {
                const idx = p.y * 16 + p.x;
                // Use pixel color or default 1
                const c = p.c !== undefined ? p.c : 1;
                frame[idx] = c;
            }
        }
        gif.addFrame(frame, 50); // 50ms per frame
    };

    // Initialize defaults
    // Fix engine time step?
    engine.speed = 50;

    // Time simulation
    let virtualTime = 0;

    for (const cmd of commands) {
        console.log(`CMD: ${cmd.type} ${cmd.name || ''} ${cmd.ticks || cmd.frames || ''}`);

        if (cmd.type === 'DEFINE_SHAPE') {
            PixelSwarmEngine.addShape(cmd.name, cmd.data);
        } else if (cmd.type === 'SET_SHAPE') {
            engine.setShape(cmd.name, { force: true, reduceMotion: true });
            captureFrame();
        } else if (cmd.type === 'MORPH') {
            engine.setShape(cmd.name);
            // Don't capture immediately, wait for render loop
        } else if (cmd.type === 'WAIT' || cmd.type === 'RENDER') {
            const frames = cmd.ticks || cmd.frames || 1;
            for (let i = 0; i < frames; i++) {
                virtualTime += 50;
                engine.tick(virtualTime);
                captureFrame(); // Capture every simulation step

                // If engine idle, do we stop? 
                // Scenario defines explicit wait.
            }
        }
    }

    const outFile = path.join(OUTPUT_DIR, `${name}.gif`);
    gif.save(outFile);
    console.log(`Saved GIF: ${outFile}`);
}

// Main
(async () => {
    if (!fs.existsSync(SCENARIO_DIR)) {
        console.error("No scenarios directory found.");
        process.exit(0);
    }

    const files = fs.readdirSync(SCENARIO_DIR).filter(f => f.endsWith('.txt'));
    for (const f of files) {
        await runScenario(path.join(SCENARIO_DIR, f));
    }
})();
