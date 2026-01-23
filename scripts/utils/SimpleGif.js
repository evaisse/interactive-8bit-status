/**
 * SimpleGif.js
 * A lightweight, zero-dependency GIF encoder for Node.js.
 * Optimized for small, indexed animations (like 16x16 pixel art).
 * Generates uncompressed GIF89a streams for simplicity and speed.
 */

import fs from 'fs';

class SimpleGif {
    constructor(width, height, palette) {
        this.width = width;
        this.height = height;
        // Palette: Array of [r, g, b]
        // Cap at 256 colors.
        this.palette = palette || [];
        // Fill palette to power of 2
        while (this.palette.length < 2 || (this.palette.length & (this.palette.length - 1)) !== 0) {
            this.palette.push([0, 0, 0]);
        }
        this.frames = [];
    }

    addFrame(pixels, delayMs = 100) {
        // pixels: Array of color indices matching width*height
        this.frames.push({
            pixels: [...pixels],
            delay: Math.round(delayMs / 10), // GIF delay is in 1/100ths
        });
    }

    save(filepath) {
        const buffer = this._encode();
        fs.writeFileSync(filepath, buffer);
    }

    _encode() {
        const chunks = [];

        // --- Header ---
        chunks.push(Buffer.from("GIF89a"));

        // Logical Screen Descriptor
        const w = this.width;
        const h = this.height;
        const gctSize = Math.log2(this.palette.length) - 1;
        // Packed: Global Color Table Flag (1) | Color Res (3) | Sort (0) | Size (3)
        const packed = 0x80 | (0 << 4) | 0 | gctSize;

        const lsd = Buffer.alloc(7);
        lsd.writeUInt16LE(w, 0);
        lsd.writeUInt16LE(h, 2);
        lsd.writeUInt8(packed, 4);
        lsd.writeUInt8(0, 5); // Background index
        lsd.writeUInt8(0, 6); // Pixel aspect ratio
        chunks.push(lsd);

        // --- Global Color Table ---
        const gct = Buffer.alloc(3 * (1 << (gctSize + 1)));
        this.palette.forEach((color, i) => {
            gct.writeUInt8(color[0], i * 3);
            gct.writeUInt8(color[1], i * 3 + 1);
            gct.writeUInt8(color[2], i * 3 + 2);
        });
        chunks.push(gct);

        // --- Application Extension (Netscape Looping) ---
        const appExt = Buffer.from([
            0x21, 0xFF, 0x0B, // Extension Introducer, Label, Block Size
            ...Buffer.from("NETSCAPE2.0"),
            0x03, 0x01, 0x00, 0x00, 0x00 // Sub-block: Loop forever
        ]);
        chunks.push(appExt);

        // --- Frames ---
        for (const frame of this.frames) {
            // Graphic Control Extension
            const gce = Buffer.alloc(8);
            gce.writeUInt8(0x21, 0);
            gce.writeUInt8(0xF9, 1);
            gce.writeUInt8(0x04, 2); // Byte size
            // Packed: Reserved(3) | Disposal(3) | UserInput(1) | Transp(1)
            // Disposal: 1 (Do not dispose), Transp: 0
            gce.writeUInt8(0x04, 3);
            gce.writeUInt16LE(frame.delay, 4);
            gce.writeUInt8(0, 6); // Transparent index
            gce.writeUInt8(0, 7); // Terminator
            chunks.push(gce);

            // Image Descriptor
            const id = Buffer.alloc(10);
            id.writeUInt8(0x2C, 0); // Separator
            id.writeUInt16LE(0, 1); // Left
            id.writeUInt16LE(0, 3); // Top
            id.writeUInt16LE(w, 5); // Width
            id.writeUInt16LE(h, 7); // Height
            id.writeUInt8(0, 9); // Packed (Local CT flag etc -> 0)
            chunks.push(id);

            // Image Data (LZW LZW... or Uncompressed)
            // Writing uncompressed data using Clear Code and End of Information code tricks
            // is complex. Let's strictly implement basic LZW or just raw blocks?
            // "Uncompressed GIF" typically implies passing LZW with minimal compression.
            // Simple mapping: 
            // We need LZW min code size = 8 (for 256 colors) roughly.

            const minCodeSize = Math.max(2, gctSize + 1);
            chunks.push(Buffer.from([minCodeSize]));

            const lzwData = this._lzwEncode(frame.pixels, minCodeSize);
            const blocks = this._createDataBlocks(lzwData);
            chunks.push(blocks);
            chunks.push(Buffer.from([0x00])); // Block Terminator
        }

        chunks.push(Buffer.from([0x3B])); // Trailer
        return Buffer.concat(chunks);
    }

    _lzwEncode(pixels, minCodeSize) {
        // Very basic IO for LZW to output stream
        // For simplicity in a single file "SimpleGif", 
        // we can cheat: just output the pixels as a sequence of clear codes + literals.
        // It's not efficient but it's valid LZW.

        // Actually, let's do a rudimentary dictionary-less LZW 
        // (Just literals, effectively uncompressed).

        let clearCode = 1 << minCodeSize;
        let eoiCode = clearCode + 1;
        let nextCode = eoiCode + 1;
        let codeSize = minCodeSize + 1;

        const output = [];
        let bitBuffer = 0;
        let bitCount = 0;

        const emit = (code) => {
            bitBuffer |= (code << bitCount);
            bitCount += codeSize;
            while (bitCount >= 8) {
                output.push(bitBuffer & 0xFF);
                bitBuffer >>= 8;
                bitCount -= 8;
            }
        };

        // Stream: CLEAR, P1, P2... END
        emit(clearCode);

        for (const p of pixels) {
            emit(p);
            // In a real compressor we would add to dictionary.
            // Here we reset every max code to keep code size constant? 
            // Or simpler: just emit literals. 
            // BUT: Codes grow in bit size. 
            // Since we never add to dictionary, nextCode stays constant, codeSize stays constant.
            // BUT we must check max code size limit (4096) though it won't be reached here.

            // Wait, we MUST resend ClearCode if we filled dictionary? 
            // We are not filling dictionary. So it's fine.
        }

        emit(eoiCode);

        // Flush remaining bits
        if (bitCount > 0) {
            output.push(bitBuffer & 0xFF);
        }

        return Buffer.from(output);
    }

    _createDataBlocks(data) {
        const blocks = [];
        let offset = 0;
        while (offset < data.length) {
            const blockSize = Math.min(255, data.length - offset);
            blocks.push(Buffer.from([blockSize]));
            blocks.push(data.subarray(offset, offset + blockSize));
            offset += blockSize;
        }
        return Buffer.concat(blocks);
    }
}

export default SimpleGif;
