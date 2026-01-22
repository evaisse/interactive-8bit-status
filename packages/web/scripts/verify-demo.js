import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

// If built from examples root, sometimes it might be in examples/dist depending on config
// We'll check standard locations
const possibleDistDirs = [
    distDir,
    path.resolve(__dirname, '../examples/dist')
];

function findDistDir() {
    for (const d of possibleDistDirs) {
        if (fs.existsSync(d)) return d;
    }
    return null;
}

function findJsFiles(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.resolve(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(findJsFiles(file));
        } else {
            if (file.endsWith('.js')) {
                results.push(file);
            }
        }
    });
    return results;
}

const targetDist = findDistDir();

if (!targetDist) {
    console.error('Build directory not found. Did you run `vite build`?');
    process.exit(1);
}

console.log(`Checking build in: ${targetDist}`);
const jsFiles = findJsFiles(targetDist);

if (jsFiles.length === 0) {
    console.error('No JS files found in build output.');
    process.exit(1);
}

let foundComponent = false;
let foundEngine = false;

// We look for unique strings that prove the code was bundled
// "pixel-spinner" string from customElements.define
// "SHAPE_PATTERNS" or specific shape keys might be mangled, but string literals usually survive
// "Pixel spinner" (default label)

const CHECKS = [
    'pixel-spinner', // The custom element tag name
    'loading',       // Shape name
    'exclamation'    // Shape name
];

jsFiles.forEach(file => {
    const content = fs.readFileSync(file, 'utf-8');

    // Check if checks pass
    const hasTag = content.includes('pixel-spinner');
    if (hasTag) foundComponent = true;
});

if (foundComponent) {
    console.log('✅ Verification Passed: "pixel-spinner" definitions found in bundle.');
    process.exit(0);
} else {
    console.error('❌ Verification Failed: Code signatures not found in bundle.');
    console.error('Checked files:', jsFiles);
    process.exit(1);
}
