export interface ModelLoadState {
    /** 0..1 while bytes arrive, null when total is unknown */
    ratio: number | null;
    done: boolean;
    error: Error | null;
}

const state: ModelLoadState = { ratio: null, done: false, error: null };
const listeners = new Set<(s: ModelLoadState) => void>();

export function setModelLoad(patch: Partial<ModelLoadState>) {
    Object.assign(state, patch);
    listeners.forEach((fn) => fn({ ...state }));
}

export function onModelLoad(fn: (s: ModelLoadState) => void) {
    listeners.add(fn);
    fn({ ...state }); // replay: late components still see current state
    return () => listeners.delete(fn);
}
