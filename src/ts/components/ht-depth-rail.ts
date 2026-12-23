import { onTide } from "../lib/tide";

export class HtDepthRail extends HTMLElement {
    private unsub?: () => void;

    connectedCallback() {
        // generate fixed depth ticks from 0m down to -8m (every 0.5m)
        const ticks = Array.from({ length: 17 }, (_, i) => {
            const depth = (i * 0.5).toFixed(1);
            const major = i % 2 === 0;
            return `<li class="tick ${major ? "is-major" : ""}" style="top:${(i / 16) * 100}%">
                <span class="tick-line"></span>
                ${major ? `<span class="tick-label">-${depth}m</span>` : ""}
            </li>`;
        }).join("");

        this.innerHTML = `
            <aside class="depth-rail" aria-label="Live depth gauge">
                <div class="depth-header">DATUM<br>MSL</div>
                <ol class="depth-ticks">${ticks}</ol>
                <div class="depth-cursor">
                    <span class="depth-readout">0.0m</span>
                </div>
                <div class="depth-coords">51°59′N<br>004°07′E</div>
            </aside>`;

        const cursor = this.querySelector<HTMLElement>(".depth-cursor")!;
        const readout = this.querySelector<HTMLElement>(".depth-readout")!;

        this.unsub = onTide((t) => {
            cursor.style.top = `${t.level * 100}%`;
            readout.textContent = `-${t.depthM.toFixed(2)}m`;
        });
    }

    disconnectedCallback() {
        this.unsub?.();
    }
}

customElements.define("ht-depth-rail", HtDepthRail);
