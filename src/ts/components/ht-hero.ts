import gsap from "gsap";
import { onTide } from "../lib/tide";

export class HtHero extends HTMLElement {
    private unsub?: () => void;

    connectedCallback() {
        this.innerHTML = `
            <section class="hero">
                <div class="hero-meta mono">
                    <img src="/logos/logo.svg" alt="HighTide logo" width="60" height="60" />
                    <span>HT—01 / HALFTIDE</span>
                    <span>51°59′N 004°07′E</span>
                </div>
                <h1 class="hero-title">HIGH<br>TIDE</h1>
                <div class="hero-bottom">
                    <p>Tidal kinetic diver. Wound by the sea,<br>not by your wrist.</p>
                    <div class="hero-hud mono">
                        <span class="hud-label">TIDAL INPUT</span>
                        <strong class="js-tide-val">0.00 m</strong>
                    </div>
                </div>
            </section>`;

        const hudVal = this.querySelector(".js-tide-val")!;
        this.unsub = onTide((t) => {
            hudVal.textContent = `${t.depthM.toFixed(2)} m`;
        });

        gsap.from(
            this.querySelectorAll(".hero-title, .hero-meta, .hero-bottom"),
            {
                y: 40,
                autoAlpha: 0,
                duration: 1.2,
                stagger: 0.12,
                ease: "power3.out",
            },
        );
    }

    disconnectedCallback() {
        this.unsub?.();
    }
}

customElements.define("ht-hero", HtHero);
