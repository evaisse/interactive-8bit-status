import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Animated, Easing, StyleSheet } from 'react-native';
import { PixelSwarmEngine, GRID_SIZE } from '@interactive-8bit/core';

// Helper component for individual pixel to keep main component clean
const Pixel = React.memo(({ x, y, opacity, size, gap, color }) => {
    // We bind the animated values directly to style to avoid re-renders
    // logic is handled by parent via setValue on these specific Animated.Values
    // BUT: passing Animated.Value as props works.

    return (
        <Animated.View
            style={{
                position: 'absolute',
                width: size,
                height: size,
                backgroundColor: color,
                opacity: opacity,
                transform: [
                    {
                        translateX: x.interpolate({
                            inputRange: [0, 100],
                            outputRange: [0, 100 * (size + gap)] // Simple multiplication mapping not possible directly with setValue(int) unless using interpolate
                            // Wait, setValue(3) means input is 3. 
                            // We need output to be 3 * (size + gap).
                            // input: 0 -> 0
                            // input: 1 -> size + gap
                            // We can just set value to the calculated pixel position in pixels?
                            // Yes, Engine gives grid coordinate.
                            // We can do calculation in JS loop and setValue(screenPixels).
                            // Then we don't need interpolate.
                        })
                    },
                    { translateY: y } // Same here
                ]
            }}
        />
    );
});

export const PixelSpinner = ({
    shape = 'loading',
    speed = 40,
    size = 8,
    gap = 1,
    color = '#000',
    backgroundColor = 'transparent',
    style,
    ...props
}) => {
    const engineRef = useRef(null);
    const rafRef = useRef(null);

    // State to manage list of active pixels.
    // We only re-render this when pixels are added or removed (low frequency).
    // Position updates happen via Animated.Value (high frequency).
    const [pixelIds, setPixelIds] = useState([]);

    // Store Animated Values: Map<id, { x: Animated.Value, y: Animated.Value, opacity: Animated.Value }>
    const animValues = useRef(new Map());

    // Initialize Engine
    if (!engineRef.current) {
        engineRef.current = new PixelSwarmEngine();
    }
    const engine = engineRef.current;

    // Config Effects
    useEffect(() => {
        engine.speed = speed;
    }, [speed]);

    useEffect(() => {
        engine.setShape(shape);
        startLoop();
    }, [shape]);

    useEffect(() => {
        engine.onStateChange = () => {
            sync();
            startLoop();
        };
        // Initial sync
        engine.setShape(shape);
        startLoop();

        return () => {
            engine._stopIdle();
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
            engine.onStateChange = null;
        };
    }, []);

    const startLoop = () => {
        if (rafRef.current) return;

        const loop = (timestamp) => {
            if (!engine) return;

            // Native requestAnimationFrame provides a number, not high-res timestamp in some RN versions, 
            // but logic handles 'now' mostly or delta. 
            // Engine expects 'timestamp' for delta calc.
            // We can use Date.now() to be safe.
            const now = Date.now();
            const changed = engine.tick(now);

            const hasTasks = engine._tasks.length > 0;
            const isIdle = engine._shape === 'loading';

            if (changed || hasTasks || isIdle) {
                sync();
            }

            if (hasTasks || isIdle) {
                rafRef.current = requestAnimationFrame(loop);
            } else {
                rafRef.current = null;
                sync();
            }
        };
        rafRef.current = requestAnimationFrame(loop);
    };

    const sync = () => {
        const pixels = engine.pixels;
        const currentIds = new Set(animValues.current.keys());
        const newIds = new Set();
        let structureChanged = false;

        // 1. Update / Create
        for (const p of pixels) {
            newIds.add(p.id);

            let anim = animValues.current.get(p.id);
            if (!anim) {
                // New Pixel
                anim = {
                    x: new Animated.Value(p.x * (size + gap)),
                    y: new Animated.Value(p.y * (size + gap)),
                    opacity: new Animated.Value(p.opacity),
                };
                animValues.current.set(p.id, anim);
                structureChanged = true;
            }

            // Update values (Fast, no react render)
            // We calculate exact screen position here to avoid sending size/gap into large interpolate configs
            // although prop change would require re-calc.
            // For simplicity we assume size/gap dynamic changes are rare, but we handle them by using them in calculation.

            // Position
            anim.x.setValue(p.x * (size + gap));
            anim.y.setValue(p.y * (size + gap));

            // Opacity
            // Check previous value to avoid bridge traffic? 
            // Animated.Value doesn't expose _value publically always.
            // Just styling it is fine.
            anim.opacity.setValue(p.opacity);
        }

        // 2. Remove Dead
        for (const id of currentIds) {
            if (!newIds.has(id)) {
                animValues.current.delete(id);
                structureChanged = true;
            }
        }

        // 3. Trigger React Render ONLY if structure changed (add/remove)
        if (structureChanged) {
            setPixelIds(Array.from(animValues.current.keys()));
        }
    };

    const containerSize = GRID_SIZE * (size + gap) - gap;

    return (
        <View
            style={[{
                width: containerSize,
                height: containerSize,
                backgroundColor: backgroundColor,
                overflow: 'hidden', // Clip
                position: 'relative'
            }, style]}
            {...props}
        >
            {pixelIds.map(id => {
                const anim = animValues.current.get(id);
                if (!anim) return null;
                return (
                    <Animated.View
                        key={id}
                        style={{
                            position: 'absolute',
                            width: size,
                            height: size,
                            backgroundColor: color,
                            opacity: anim.opacity,
                            transform: [
                                { translateX: anim.x },
                                { translateY: anim.y }
                            ]
                        }}
                    />
                );
            })}
        </View>
    );
};
