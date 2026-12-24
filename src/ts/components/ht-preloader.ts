import { onModelLoad } from "../lib/model";

const SHOW_AFTER = 150;
const MIN_SHOW = 400;
const reveal = () => window.dispatchEvent(new CustomEvent("ht:reveal"));

export class HtPreloader extends HTMLElement {
    private unsub?: () => void;

    connectedCallback() {
        this.innerHTML = `
            <div class="preloader" role="status" aria-live="polite">
                <span class="mono">TIDAL SYNC</span>
                <strong class="js-pct mono" aria-hidden="true">00%</strong>
            </div>`;
        const root = this.querySelector<HTMLElement>(".preloader")!;
        const pct = this.querySelector<HTMLElement>(".js-pct")!;
        let shownAt = 0;

        const showTimer = window.setTimeout(() => {
            root.classList.add("is-visible");
            shownAt = performance.now();
        }, SHOW_AFTER);

        this.unsub = onModelLoad((s) => {
            if (!s.done) {
                pct.textContent =
                    s.ratio === null ? "···" : `${Math.round(s.ratio * 100)}%`;
                return;
            }
            window.clearTimeout(showTimer);
            if (!shownAt) {
                reveal();
                this.remove();
                return;
            }
            const wait = Math.max(0, MIN_SHOW - (performance.now() - shownAt));
            window.setTimeout(() => {
                reveal();
                root.classList.remove("is-visible");
                root.addEventListener("transitionend", () => this.remove(), {
                    once: true,
                });
            }, wait);
        });
    }

    disconnectedCallback() {
        this.unsub?.();
    }
}
customElements.define("ht-preloader", HtPreloader);
