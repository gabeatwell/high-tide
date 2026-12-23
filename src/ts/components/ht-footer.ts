export class HtFooter extends HTMLElement {
    connectedCallback() {
        this.innerHTML = `
            <footer class="footer">
                <p class="mono">HIGH TIDE INSTRUMENTS · NORTH SEA</p>
                <h2>Powered by<br>the waterline.</h2>
                <button type="button" class="back-top mono">RETURN TO LOW WATER ↑</button>
            </footer>`;

        this.querySelector(".back-top")?.addEventListener("click", () => {
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }
}

customElements.define("ht-footer", HtFooter);
