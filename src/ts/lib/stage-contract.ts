export interface StageWatchGroup {
    scale: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };
    position: { x: number; y: number; z: number };
    children: { scale: { x: number }; position: { y: number } }[];
}

export interface StageLike {
    watchGroup: StageWatchGroup;
    extraRotY: number;
    setScrollProgress(p: number): void;
    start(): void;
}
