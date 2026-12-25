import gsap from "gsap";
import { onTide } from "../lib/tide";

export class HtHero extends HTMLElement {
    private unsub?: () => void;
    private onReveal?: () => void;

    connectedCallback() {
        this.innerHTML = `
            <section class="hero">
                <div class="hero-meta mono">
                    <img class="company-logo" src="/logos/ht-logo.webp" alt="HighTide logo" width="60" height="60" />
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
        this.unsub = onTide((t) => {
            hudVal.textContent = `${t.depthM.toFixed(2)} m`;
        });

        const targets = this.querySelectorAll(
            ".hero-title, .hero-meta, .hero-bottom",
        );
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        const play = () => {
            if (reducedMotion) {
                gsap.set(targets, { autoAlpha: 1, y: 0 });
                return;
            }
            gsap.to(targets, {
                y: 0,
                autoAlpha: 1,
                duration: 1.2,
                stagger: 0.12,
                ease: "power3.out",
            });
        };

        if (reducedMotion) {
            play();
            return;
        }

        // hidden immediately so nothing flashes before the preloader clears
        gsap.set(targets, { y: 40, autoAlpha: 0 });

        this.onReveal = play;
        window.addEventListener("ht:reveal", play, { once: true });
    }

    disconnectedCallback() {
        this.unsub?.();

        if (this.onReveal) {
            window.removeEventListener("ht:reveal", this.onReveal);
        }
    }
}

customElements.define("ht-hero", HtHero);
