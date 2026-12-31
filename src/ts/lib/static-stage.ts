import type { StageLike } from "./stage-contract";

export function createStaticStage(): StageLike {
    return {
        watchGroup: {
            scale: { x: 1, y: 1, z: 1 },
            rotation: { x: 0, y: 0, z: 0 },
            position: { x: 0, y: 0, z: 0 },
            children: [],
        },
        extraRotY: 0,
        setScrollProgress() {},
        start() {},
    };
}
