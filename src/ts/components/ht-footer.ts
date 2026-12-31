import { lenis } from "../lib/scroll";

export class HtFooter extends HTMLElement {
    connectedCallback() {
        this.innerHTML = `
            <footer class="footer">
                <p class="mono">HIGH TIDE INSTRUMENTS · NORTH SEA</p>
                <h2>Powered by<br>the waterline.</h2>
                <button type="button" class="back-top mono" aria-label="Return to low water">RETURN TO LOW WATER <span aria-hidden="true">↑</span></button>
            </footer>`;

        this.querySelector(".back-top")?.addEventListener("click", () => {
            lenis.scrollTo(0);
        });
    }
}

customElements.define("ht-footer", HtFooter);
