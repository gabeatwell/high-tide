import { onModelLoad } from "../lib/model";

const SHOW_AFTER = 150;
const MIN_SHOW = 400;
const MAX_SHOW = 1200; // hard cap: never wait on the 3D model
const reveal = () => window.dispatchEvent(new CustomEvent("ht:reveal"));

export class HtPreloader extends HTMLElement {
    private unsub?: () => void;
    private finished = false;
    private shownAt = 0;
    private timers: number[] = [];

    connectedCallback() {
        this.innerHTML = `
            <div class="preloader" role="status" aria-live="polite">
                <span class="mono">TIDAL SYNC</span>
                <strong class="js-pct mono" aria-hidden="true">00%</strong>
            </div>`;
        const root = this.querySelector<HTMLElement>(".preloader")!;
        const pct = this.querySelector<HTMLElement>(".js-pct")!;

        const finish = () => {
            if (this.finished) return;
            this.finished = true;
            reveal();
            root.classList.remove("is-visible");
            root.addEventListener("transitionend", () => this.remove(), {
                once: true,
            });
            this.timers.push(window.setTimeout(() => this.remove(), 600));
        };

        this.timers.push(window.setTimeout(finish, MAX_SHOW));

        this.timers.push(
            window.setTimeout(() => {
                if (this.finished) return;
                root.classList.add("is-visible");
                this.shownAt = performance.now();
            }, SHOW_AFTER),
        );

        this.unsub = onModelLoad((s) => {
            if (!s.done) {
                pct.textContent =
                    s.ratio === null ? "···" : `${Math.round(s.ratio * 100)}%`;
                return;
            }
            if (!this.shownAt) {
                finish();
                return;
            }
            const wait = Math.max(
                0,
                MIN_SHOW - (performance.now() - this.shownAt),
            );
            this.timers.push(window.setTimeout(finish, wait));
        });
    }

    disconnectedCallback() {
        this.unsub?.();
        this.timers.forEach((id) => window.clearTimeout(id));
    }
}
customElements.define("ht-preloader", HtPreloader);
