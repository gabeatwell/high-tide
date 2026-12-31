import type { TideStage } from "../three/stage";

function firstPaint(): Promise<void> {
    return new Promise((resolve) => {
        requestAnimationFrame(() => {
            const idle = (
                window as Window & {
                    requestIdleCallback?: (
                        cb: () => void,
                        opts?: { timeout: number },
                    ) => number;
                }
            ).requestIdleCallback;
            if (idle) idle(() => resolve(), { timeout: 600 });
            else setTimeout(resolve, 32);
        });
    });
}

export class HtStage extends HTMLElement {
    private stage?: TideStage;
    private booting?: Promise<TideStage>;

    /** Resolves once the (dynamically imported) stage exists. */
    getStage(): Promise<TideStage> {
        if (!this.booting) {
            this.booting = (async () => {
                await firstPaint(); // let the hero text paint before WebGL starts
                const { TideStage } = await import("../three/stage");
                if (!this.stage) this.stage = new TideStage(this);
                return this.stage;
            })();
        }
        return this.booting;
    }
}

customElements.define("ht-stage", HtStage);
