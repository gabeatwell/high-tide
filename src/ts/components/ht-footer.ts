import { lenis } from "../lib/scroll";

export class HtFooter extends HTMLElement {
    connectedCallback() {
        this.innerHTML = `
            <footer class="footer">
                <p class="mono">HIGH TIDE INSTRUMENTS · NORTH SEA</p>
                <h2>Powered by<br>the waterline.</h2>
                <button type="button" class="back-top mono">RETURN TO LOW WATER ↑</button>
            </footer>`;

        this.querySelector(".back-top")?.addEventListener("click", () => {
            lenis.scrollTo(0);
        });
    }
}

customElements.define("ht-footer", HtFooter);
