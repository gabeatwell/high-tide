import type { StageLike } from "../lib/stage-contract";
import { detectQuality } from "../lib/quality";
import { createStaticStage } from "../lib/static-stage";
import { setModelLoad } from "../lib/model";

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
    private booting?: Promise<StageLike>;

    /** Resolves once the (dynamically imported) stage exists. */
    getStage(): Promise<StageLike> {
        if (!this.booting) {
            this.booting = (async () => {
                await firstPaint(); // let the hero text paint before anything heavy

                // Decide BEFORE importing three: software GL never downloads it
                if (detectQuality() === "static") {
                    this.classList.add("is-static");
                    setModelLoad({ ratio: 1, done: true });
                    return createStaticStage();
                }

                const { TideStage } = await import("../three/stage");
                return new TideStage(this);
            })();
        }
        return this.booting;
    }
}

customElements.define("ht-stage", HtStage);
