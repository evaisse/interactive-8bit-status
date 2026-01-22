# Blueprint: Pixel Spinner Component

## Overview

This project is an 8-bit inspired interactive pixel spinner. It's a 16x16 grid of pixels that can display different states through dynamic animations. It's built as a reusable, high-fidelity Web Component.

## Features

- **16x16 Grid:** A virtual grid where animated pixels live.
- **Two-Color Palette:** Black and white for a retro 8-bit feel.
- **Loading State:** An idle state where pixels appear and disappear randomly.
- **Defined End Shapes:** The spinner can form several predefined shapes: Exclamation Mark (`!`), Question Mark (`?`), Arrow (`→`), and Coffee Cup (`☕`).
- **Intelligent & Dynamic Transitions:** When a shape is requested, the component calculates the most efficient way to form the new shape:
  - **Pixel Conservation:** Pixels that are part of both the current and the target shape remain in place.
  - **Grid-Based Movement:** Existing pixels that are not needed in their current spot travel **case by case** along the grid to fill a needed empty spot (no diagonal movement).
  - **Clipped Animate In/Out:** If the target shape requires more pixels, new pixels appear on the nearest edge cell inside the grid and move to their final position. If it requires fewer, surplus pixels move to the nearest edge cell and then disappear. The component has `overflow: hidden` to ensure no pixel is ever visible outside the boundaries.

## Component API

Attributes:

- `shape`: `loading`, `exclamation`, `question`, `arrow`, `coffee`
- `speed`: grid step interval in milliseconds (default: `40`)
- `pixel-color`: CSS color for pixels
- `background-color`: CSS color for the grid background

The color attributes map to the `--pixel-color` and `--pixel-bg` CSS variables.

## Implementation Plan

1.  **`blueprint.md`:** Document the project's goals and implementation strategy. (Updated for grid-based animation)
2.  **`index.html` & `style.css`:** No changes needed.
3.  **`main.js` - `PixelSpinner` Class:**
    - **Styling (`<style>` in Shadow DOM):**
      - Add `overflow: hidden;` to the `:host` element.
      - Change the `.pixel` transition to only apply to `opacity`, as `transform` will be updated manually via JavaScript.
    - **Animation Engine:**
      - Implement a central animation loop using `requestAnimationFrame` instead of CSS transitions for movement.
      - This loop will manage a list of "animation tasks" for pixels that need to move.
    - **Pathfinding:**
      - For each moving pixel, a simple path (horizontal then vertical) will be calculated.
    - **`drawShape(shapeName)` Method:**
      - The core logic of comparing current and target positions remains.
      - Instead of just updating the final `transform` style, this method will now create animation tasks for each pixel that needs to move, enter, or exit.
      - **Moving Pixels:** Create a task with a start and end grid coordinate.
      - **Exiting Pixels:** Create a task to move the pixel to the nearest edge coordinate. Upon arrival, the pixel is removed.
      - **Entering Pixels:** Create a pixel at the nearest edge coordinate, then create a task to move it to its final target coordinate.
    - **Animation Loop (`runAnimation()`):**
      - On each frame, iterate through the tasks.
      - Update the `transform: translate()` style for each pixel, moving it one step closer to its destination.
      - Remove tasks from the list once they are complete.
      - The loop stops when all tasks are finished.
