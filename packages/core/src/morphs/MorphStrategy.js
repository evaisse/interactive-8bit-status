/**
 * @typedef {Object} Pixel
 * @property {number} id
 * @property {number} x
 * @property {number} y
 * @property {number} opacity
 * @property {number | undefined} c
 */

/**
 * @typedef {Object} Coord
 * @property {number} x
 * @property {number} y
 * @property {number | undefined} c
 */

/**
 * @typedef {Object} Task
 * @property {Pixel} pixel
 * @property {Array<{x: number, y: number}>} path
 * @property {Function} [onDone]
 */

/**
 * @typedef {Object} EngineInterface
 * @property {number} gridSize
 * @property {Function} createPixel (x, y, opacity, c) => Pixel
 * @property {Function} removePixel (id) => void
 * @property {Function} keyFromCoord (x, y) => string
 * @property {Function} manhattan (a, b) => number
 * @property {Function} buildPath (start, end) => Array<{x, y}>
 * @property {Function} findNearestEdge (coord, blocked) => Coord
 */

/**
 * Abstract class / Interface for Morphing Strategies
 */
export class MorphStrategy {
    /**
     * Computes the movement tasks to transition pixels to the target shape.
     * 
     * @param {Pixel[]} currentPixels - The current active pixels in the engine
     * @param {Coord[]} targetCoords - The target coordinates for the new shape
     * @param {EngineInterface} engine - Helper methods from the engine
     * @returns {Task[]} - List of tasks to execute
     */
    computeTasks(currentPixels, targetCoords, engine) {
        throw new Error("MorphStrategy.computeTasks must be implemented");
    }
}
