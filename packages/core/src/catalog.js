/**
 * Full Shape Catalog
 * Imports all independent shape modules.
 * Usage: import { Catalog } from '@interactive-8bit/core/catalog';
 */

import { Letters } from './shapes/letters.js';
import { Numbers } from './shapes/numbers.js';
import { Punctuation } from './shapes/punctuation.js';
import { Emojis } from './shapes/emojis.js';
import { PixelSwarmEngine } from './index.js';

// Get default shapes from Engine
const Defaults = PixelSwarmEngine.SHAPES || {};

export const Catalog = {
    ...Defaults,
    ...Letters,
    ...Numbers,
    ...Punctuation,
    ...Emojis
};

export { Letters, Numbers, Punctuation, Emojis };
