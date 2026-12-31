import { onTide } from "../lib/tide";

const MAX_DEPTH_M = 8;
const TICK_STEP_M = 0.5;

export class HtDepthRail extends HTMLElement {
    private unsub?: () => void;

    connectedCallback() {
        const count = Math.round(MAX_DEPTH_M / TICK_STEP_M);
        const ticks = Array.from({ length: count + 1 }, (_, i) => {
            const depth = i * TICK_STEP_M;
            const major = depth % 2 === 0;
            return `<li class="tick ${major ? "is-major" : ""}" style="top:${((i / count) * 100).toFixed(2)}%">
                <span class="tick-line"></span>
                ${major ? `<span class="tick-label">${depth === 0 ? "0" : `-${depth.toFixed(0)}m`}</span>` : ""}
            </li>`;
        }).join("");

        this.innerHTML = `
            <aside class="depth-rail" aria-hidden="true">
                <div class="depth-header">DATUM<br>MSL</div>
                <ol class="depth-ticks">${ticks}</ol>
                <div class="depth-cursor">
                    <span class="depth-readout">0.0m</span>
                </div>
                <div class="depth-coords">51°59′N<br>004°07′E</div>
            </aside>`;

        const cursor = this.querySelector<HTMLElement>(".depth-cursor")!;
        const readout = this.querySelector<HTMLElement>(".depth-readout")!;

        let last = "";
        this.unsub = onTide((t) => {
            const text = `-${t.depthM.toFixed(2)}m`;
            if (text === last) return;
            last = text;
            const pct = Math.min(Math.max(t.depthM / MAX_DEPTH_M, 0), 1) * 100;
            cursor.style.top = `${pct.toFixed(2)}%`;
            readout.textContent = text;
        });
    }

    disconnectedCallback() {
        this.unsub?.();
    }
}

customElements.define("ht-depth-rail", HtDepthRail);
