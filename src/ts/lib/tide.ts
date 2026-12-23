type Listener = (t: TideState) => void;

export interface TideState {
    progress: number; // 0..1 scroll progress through the tidal cycle
    level: number; // 0..1 normalized tide height (low -> high -> low)
    depthM: number; // water depth below datum, e.g. 0.8m -> 6.4m
    hour: number; // 0..24 tidal clock hours
}

const state: TideState = { progress: 0, level: 0.05, depthM: 0.8, hour: 0 };
const listeners = new Set<Listener>();

export function setTideProgress(p: number) {
    state.progress = p;
    state.level = 0.05 + 0.95 * (0.5 - 0.5 * Math.cos(2 * Math.PI * p));
    state.depthM = 0.8 + state.level * 5.6;
    state.hour = (p * 24) % 24;
    listeners.forEach((fn) => fn({ ...state }));
}

export function onTide(fn: Listener) {
    listeners.add(fn);
    fn({ ...state });
    return () => listeners.delete(fn);
}

export function tideCurveAt(hour: number): number {
    const m2 = Math.cos((2 * Math.PI * hour) / 12.42);
    const s2 = 0.31 * Math.cos((2 * Math.PI * hour) / 12.0);
    return (m2 + s2) / 1.31; // normalized roughly -1..1
}
