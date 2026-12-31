import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { onTide } from "../lib/tide";

gsap.registerPlugin(ScrollTrigger);

export class HtMechanism extends HTMLElement {
    private unsub?: () => void;

    connectedCallback() {
        this.innerHTML = `
            <section class="mechanism">
                <article class="panel" data-phase="0">
                    <span class="mono phase-tag">01 / FLOOD</span>
                    <h2>Incoming water turns the rotor.</h2>
                    <p>As tidal height climbs, hydrokinetic blades spin the micro-rotor and wind the mainspring.</p>
                    <p class="mono live">PRESSURE <span class="js-pressure">0.08</span> BAR</p>
                </article>
                <article class="panel panel--right" data-phase="0.5">
                    <span class="mono phase-tag">02 / SLACK WATER</span>
                    <h2>Peak tide. Still rotor.</h2>
                    <p>At high water the current momentarily stops. The watch holds full reserve — 72 hours of power.</p>
                    <p class="mono live">STATE <span class="js-state">FLOODING</span></p>
                </article>
                <article class="panel" data-phase="1">
                    <span class="mono phase-tag">03 / EBB</span>
                    <h2>It gives back what the sea gave it.</h2>
                    <p>Water recedes to datum. The movement runs silently on stored tidal energy.</p>
                    <p class="mono live">RESERVE <span class="js-reserve">08</span>%</p>
                </article>
            </section>`;

        const pressure = this.querySelector(".js-pressure")!;
        const reserve = this.querySelector(".js-reserve")!;
        const stateEl = this.querySelector(".js-state")!;

        let lastP = "",
            lastR = "",
            lastS = "";
        this.unsub = onTide((t) => {
            const pv = (0.08 + t.level * 0.54).toFixed(2);
            if (pv !== lastP) {
                lastP = pv;
                pressure.textContent = pv;
            }

            const rv = String(Math.round(20 + t.progress * 80)).padStart(
                2,
                "0",
            );
            if (rv !== lastR) {
                lastR = rv;
                reserve.textContent = rv;
            }

            const sv =
                t.progress < 0.46
                    ? "FLOODING"
                    : t.progress < 0.54
                      ? "HIGH WATER"
                      : "EBBING";
            if (sv !== lastS) {
                lastS = sv;
                stateEl.textContent = sv;
            }
        });

        this.querySelectorAll<HTMLElement>(".panel").forEach((panel) => {
            gsap.from(panel, {
                y: 50,
                autoAlpha: 0,
                duration: 1,
                ease: "power3.out",
                scrollTrigger: { trigger: panel, start: "top 80%" },
            });
        });
    }

    disconnectedCallback() {
        this.unsub?.();
    }
}

customElements.define("ht-mechanism", HtMechanism);
