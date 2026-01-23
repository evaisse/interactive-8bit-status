
import fs from 'fs';
import path from 'path';

// 1. Read input files
const EMOJI_FILE = 'packages/core/src/shapes/emojis.js';
const content = fs.readFileSync(EMOJI_FILE, 'utf8');

// 2. Extract Hex Codes using Regex
const hexRegex = /"c":\s*"#(?:[0-9a-fA-F]{3}){1,2}"/g;
const matches = content.match(hexRegex) || [];
const uniqueColors = new Set();

matches.forEach(m => {
    const color = m.split('"')[3]; // "c": "#....." -> split gives ["c": ", #..., "]
    // Actually safer regex capture
    const c = /"#(?:[0-9a-fA-F]{3}){1,2}"/.exec(m)[0].replace(/"/g, '');
    uniqueColors.add(c.toLowerCase());
});

// Add Design System Colors to be sure they are at the start (indices 0-10)
const DESIGN_COLORS = [
    "#173318", // 0: bg-main
    "#f0f5f0", // 1: bg-card
    "#0f2210", // 2: bg-dark
    "#8a4fd1", // 3: violet
    "#6bcfe0", // 4: cyan
    "#f08cae", // 5: pink
    "#e6b800", // 6: yellow
    "#000000", // 7: black
    "#ffffff", // 8: white
    "#ff4444", // 9: red
];

// Merge into master palette
const palette = [...DESIGN_COLORS];
for (const c of uniqueColors) {
    if (!palette.includes(c)) {
        palette.push(c);
    }
}

// 3. Generate palette.js
const paletteContent = `/**
 * Interactive 8-bit Status Color Palette
 * Autos generated from design system and shape assets.
 */

export const PALETTE = [
${palette.map((c, i) => `    "${c}", // ${i}`).join('\n')}
];

export const Colors = {
    BG_MAIN: 0,
    BG_CARD: 1,
    BG_DARK: 2,
    VIOLET: 3,
    CYAN: 4,
    PINK: 5,
    YELLOW: 6,
    BLACK: 7,
    WHITE: 8,
    RED: 9
};
`;

fs.writeFileSync('packages/core/src/palette.js', paletteContent);
console.log(`Generated palette.js with ${palette.length} colors.`);

// 4. Rewrite emojis.js
let newContent = content;

// Replace all hex codes with index
// We need to be careful to replace longest strings or just exact matches.
// Since we have the list, unicity is key. 
// A naive string replace might fail if simple regex. Use replace with function.

newContent = newContent.replace(/"c":\s*"#(?:[0-9a-fA-F]{3}){1,2}"/g, (match) => {
    const hex = /"#(?:[0-9a-fA-F]{3}){1,2}"/.exec(match)[0].replace(/"/g, '').toLowerCase();
    const index = palette.indexOf(hex);
    if (index === -1) {
        console.warn(`Color not found in palette: ${hex}`);
        return match;
    }
    return `"c": ${index}`;
});

fs.writeFileSync(EMOJI_FILE, newContent);
console.log(`Rewrote ${EMOJI_FILE} with indices.`);
