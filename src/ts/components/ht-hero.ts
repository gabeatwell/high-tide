import gsap from "gsap";
import { onTide } from "../lib/tide";

export class HtHero extends HTMLElement {
    private unsub?: () => void;
    private onReveal?: () => void;

    connectedCallback() {
        this.innerHTML = `
            <section class="hero">
                <div class="hero-meta mono">
                    <img class="company-logo" src="/logos/ht-logo.webp" alt="HighTide logo" width="60" height="60" decoding="async" />
                    <div class="mobile-grouping">
                        <span>HT—01 / HALFTIDE</span>
                        <span>51°59′N 004°07′E</span>
                    </div>
                </div>
                <h1 class="hero-title"><span>HIGH</span><br>TIDE</h1>
                <div class="hero-bottom">
                    <p>Tidal kinetic diver. Wound by the sea,<br>not by your wrist.</p>
                    <div class="hero-hud mono">
                        <span class="hud-label">TIDAL INPUT</span>
                        <strong class="js-tide-val">0.00 m</strong>
                    </div>
                </div>
            </section>`;

        const hudVal = this.querySelector(".js-tide-val")!;
        let last = "";
        this.unsub = onTide((t) => {
            const next = `${t.depthM.toFixed(2)} m`;
            if (next === last) return;
            last = next;
            hudVal.textContent = next;
        });

        const targets = this.querySelectorAll(
            ".hero-title, .hero-meta, .hero-bottom",
        );
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        if (reducedMotion) return;

        // transform-only entrance: the h1 stays visible so it can be the LCP element
        gsap.set(targets, { y: 40 });
        this.onReveal = () => {
            gsap.to(targets, {
                y: 0,
                duration: 1.2,
                stagger: 0.12,
                ease: "power3.out",
            });
        };
        window.addEventListener("ht:reveal", this.onReveal, { once: true });
    }

    disconnectedCallback() {
        this.unsub?.();

        if (this.onReveal) {
            window.removeEventListener("ht:reveal", this.onReveal);
        }
    }
}

customElements.define("ht-hero", HtHero);
