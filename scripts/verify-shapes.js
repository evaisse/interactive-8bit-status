/**
 * Verification Script for Shapes
 * Run with: node scripts/verify-shapes.js
 */
import { Catalog } from '../packages/core/src/catalog.js';

console.log("Verifying Shapes Catalog...");

let errors = 0;
let count = 0;

for (const [name, pattern] of Object.entries(Catalog)) {
    count++;
    if (!Array.isArray(pattern)) {
        console.error(`ERROR: Shape ${name} is not an array`);
        errors++;
        continue;
    }

    // Check coverage
    if (pattern.length === 0 && name !== 'empty') {
        console.warn(`WARNING: Shape ${name} is empty`);
    }

    if (pattern.length > 0) {
        const first = pattern[0];
        if (typeof first === 'string') {
            // ASCII Mode
            if (pattern.length !== 16) {
                console.error(`ERROR: Shape ${name} has ${pattern.length} lines, expected 16`);
                errors++;
            }
            for (const line of pattern) {
                if (line.length !== 16) {
                    console.error(`ERROR: Shape ${name} has line length ${line.length}, expected 16`);
                    errors++;
                }
            }
        } else {
            // Object Mode
            for (const p of pattern) {
                if (typeof p.x !== 'number' || typeof p.y !== 'number') {
                    console.error(`ERROR: Shape ${name} has invalid pixel:`, p);
                    errors++;
                }
            }
        }
    }
}

console.log(`Verified ${count} shapes.`);

if (errors === 0) {
    console.log("SUCCESS: All shapes valid.");
    process.exit(0);
} else {
    console.error(`FAILED: Found ${errors} errors.`);
    process.exit(1);
}
