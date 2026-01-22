import React, { useEffect, useRef, useState } from 'react';
import { PixelSwarmEngine, GRID_SIZE } from '@interactive-8bit/core';

export const PixelSpinner = ({
    shape = 'loading',
    speed = 40,
    pixelColor = '#000',
    backgroundColor = '#fff',
    fade = true, // Control fade effects
    style,
    className,
    'aria-label': ariaLabel,
    ...props
}) => {
    const containerRef = useRef(null);
    const engineRef = useRef(null);
    const rafRef = useRef(null);
    // Keep track of fade pref for the sync loop
    const fadeRef = useRef(fade);

    // Cache DOM nodes for pixels to avoid React reconciliation overhead 
    // for high-frequency position updates.
    // Map<id, HTMLElement>
    const domPixels = useRef(new Map());

    // Initialize Engine once
    if (!engineRef.current) {
        engineRef.current = new PixelSwarmEngine();
    }
    const engine = engineRef.current;

    // Configuration Effects
    useEffect(() => {
        engine.speed = speed;
    }, [speed]);

    // Update ref when prop changes so syncDom sees it
    useEffect(() => {
        fadeRef.current = fade;
        // If fade setting changes, we might want to update existing pixels' transition style immediately
        if (domPixels.current) {
            for (const el of domPixels.current.values()) {
                el.style.transition = fade ? 'opacity 200ms linear' : 'none';
            }
        }
    }, [fade]);

    useEffect(() => {
        // Check if shape matches engine status to avoid re-triggering
        // Pass noFade option derived from fade prop
        engine.setShape(shape, { noFade: !fade });
        // Restart loop if needed
        startLoop();
    }, [shape, fade]); // Re-run if shape or fade preference changes (to re-apply shape with correct settings)

    // Animation Loop
    const startLoop = () => {
        if (rafRef.current) return;

        const loop = (timestamp) => {
            if (!engine) return;

            const changed = engine.tick(timestamp);

            // Update DOM if logic changed or idle mode
            // Engine currently handles idle internally via setInterval, but we need to reflect those changes.
            // engine.tick() returns true if MOVEMENT happened.
            // Idle add/remove happens outside tick return value usually (in onIdleTick).
            // So checking status is best.
            const hasTasks = engine._tasks.length > 0;
            const isIdle = engine._shape === 'loading';

            // Ideally optimization: only sync if 'changed' is true OR if we have tasks.
            // But idle updates are async.
            // We rely on polling here for simplicity like in existing Web Component.
            // Or we can rely on engine.onStateChange which we will hook below.

            if (changed || hasTasks || isIdle) {
                syncDom();
            }

            if (hasTasks || isIdle) {
                rafRef.current = requestAnimationFrame(loop);
            } else {
                rafRef.current = null;
                syncDom(); // Final sync
            }
        };
        rafRef.current = requestAnimationFrame(loop);
    };

    useEffect(() => {
        // Hook state change from engine (for idle mostly)
        engine.onStateChange = () => {
            syncDom();
            startLoop();
        };

        // Initial sync
        engine.setShape(shape, { noFade: !fade }); // Ensure initial shape
        startLoop();

        return () => {
            engine._stopIdle();
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
            engine.onStateChange = null;
        };
    }, []);

    // DOM Sync (The "Renderer")
    const syncDom = () => {
        if (!containerRef.current) return;

        const pixels = engine.pixels;
        const engineIds = new Set();
        const pixelMap = domPixels.current;
        const useFade = fadeRef.current; // access current ref value

        // 1. Update/Create
        for (const p of pixels) {
            engineIds.add(p.id);
            let el = pixelMap.get(p.id);

            if (!el) {
                el = document.createElement('span');
                el.className = 'pixel-spinner-dot'; // distinct class name
                // Apply base styles only once
                el.style.position = 'absolute';
                el.style.width = 'var(--pixel-size, 8px)';
                el.style.height = 'var(--pixel-size, 8px)';
                el.style.backgroundColor = 'var(--pixel-color, #000)';
                // Initial transition state
                el.style.transition = useFade ? 'opacity 200ms linear' : 'none';
                el.style.willChange = 'transform, opacity';

                containerRef.current.appendChild(el);
                pixelMap.set(p.id, el);
                // Set initial state
                el.style.opacity = p.opacity;
            }

            // Apply dynamic updates
            // Opacity
            if (el.style.opacity !== String(p.opacity)) {
                el.style.opacity = p.opacity;
            }

            // Transform
            // We use dataset to cache to avoid reading layout (though strict comparison might be cheaper than read?)
            const lastX = el.dataset.x;
            const lastY = el.dataset.y;

            if (lastX !== String(p.x) || lastY !== String(p.y)) {
                el.dataset.x = p.x;
                el.dataset.y = p.y;
                // Calculate pixel position
                // We replicate the CSS calc logic here for direct performance
                // calc(var(--x) * (var(--pixel-size) + var(--pixel-gap)))
                // Defaults: size 8, gap 1
                // We can read these from somewhere or standardise them.
                // For now, let's use CSS variables on the container to drive it, but set local transform
                // Actually, best to use CSS vars on the element like 'main.js' did: --x, --y
                // and let CSS handle the calc.
                el.style.setProperty('--x', p.x);
                el.style.setProperty('--y', p.y);
            }
        }

        // 2. Cleanup
        for (const [id, el] of pixelMap.entries()) {
            if (!engineIds.has(id)) {
                if (el.parentNode) el.parentNode.removeChild(el);
                pixelMap.delete(id);
            }
        }
    };

    // Base Styles
    const gridSize = GRID_SIZE;
    const containerStyle = {
        '--grid-size': gridSize,
        '--pixel-size': '8px',
        '--pixel-gap': '1px',
        '--pixel-color': pixelColor,
        '--pixel-bg': backgroundColor,
        display: 'inline-block',
        overflow: 'hidden',
        position: 'relative',
        width: `calc(var(--grid-size) * (var(--pixel-size) + var(--pixel-gap)) - var(--pixel-gap))`,
        height: `calc(var(--grid-size) * (var(--pixel-size) + var(--pixel-gap)) - var(--pixel-gap))`,
        background: 'var(--pixel-bg)',
        ...style
    };

    // Inject internal stylesheet for pixel logic calculation
    // Or just inline it?
    // We need the .pixel-spinner-dot transform logic.
    // We can inject a <style> tag or use inline style for transform.
    // Inline style for transform: `transform: translate(...)`
    // But we used CSS vars --x --y in logic above.
    // Let's add the transformation CSS to the container via a style element inside it (ShadowDOM style emulation)
    // OR just assume user imports css? NO, standalone component.
    // Let's put a <style> tag at root of component.

    return (
        <div
            ref={containerRef}
            className={className}
            style={containerStyle}
            role="img"
            aria-label={ariaLabel || shape}
            {...props}
        >
            <style>{`
        .pixel-spinner-dot {
           transform: translate(
             calc(var(--x) * (var(--pixel-size) + var(--pixel-gap))),
             calc(var(--y) * (var(--pixel-size) + var(--pixel-gap)))
           );
        }
      `}</style>
            {/* Pixels will be mounted here by logic */}
        </div>
    );
};
