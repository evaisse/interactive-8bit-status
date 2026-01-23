import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
    base: '/interactive-8bit-status/', // Fix for GitHub Pages
    root: 'examples', // Serve examples by default
    server: {
        port: 3000
    },
    resolve: {
        alias: {
            // Alias to source for dev - Specific paths MUST come before the general package alias
            '@interactive-8bit/core/catalog': resolve(__dirname, '../core/src/catalog.js'),
            '@interactive-8bit/core/palette': resolve(__dirname, '../core/src/palette.js'),
            '@interactive-8bit/core': resolve(__dirname, '../core/src/index.js'),
            // Alias local web package source for demo usage
            '../src/index.js': resolve(__dirname, 'src/index.js'),
            '/packages/web/src/index.js': resolve(__dirname, 'src/index.js') // For absolute import in demo if any
        }
    }
});
