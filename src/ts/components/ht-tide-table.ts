import { onTide, tideCurveAt } from "../lib/tide";

export class HtTideTable extends HTMLElement {
    private unsub?: () => void;

    connectedCallback() {
        // build the SVG curve by sampling 24 tidal hours of M2 + S2 harmonics
        const W = 800;
        const H = 220;
        const points: string[] = [];
        for (let i = 0; i <= 120; i++) {
            const hour = (i / 120) * 24;
            const x = (i / 120) * W;
            const y = H / 2 - tideCurveAt(hour) * (H * 0.38);
            points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
        }
        const path = points.join(" ");

        this.innerHTML = `
            <section class="tide-section">
                <div class="tide-copy">
                    <span class="mono phase-tag">04 / TIDE TABLE — HOOK OF HOLLAND</span>
                    <h2>Charted, not guessed.</h2>
                    <p class="mono">M2 + S2 SEMIDIURNAL CONSTITUENTS<br>51°59′N 004°07′E · DATUM MSL</p>
                    <table class="tide-table mono">
                        <tbody>
                            <tr data-row="0"><td>00:00</td><td>LOW WATER</td><td>0.8 m</td></tr>
                            <tr data-row="1"><td>12:21</td><td>HIGH WATER</td><td>6.4 m</td></tr>
                            <tr data-row="2"><td>24:00</td><td>LOW WATER</td><td>0.8 m</td></tr>
                        </tbody>
                    </table>
                </div>
                <div class="tide-chart">
                    <svg viewBox="0 0 ${W} ${H}" class="tide-svg" aria-label="Tidal height curve">
                        <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" class="datum-line" />
                        <polyline points="${path}" class="curve-line" />
                        <circle class="curve-dot" r="6" cx="0" cy="${H / 2}" />
                    </svg>
                    <div class="mono chart-labels"><span>LW 00:00</span><span class="js-clock">00:00</span><span>LW 24:00</span></div>
                </div>
            </section>`;

        const dot = this.querySelector<SVGCircleElement>(".curve-dot")!;
        const clock = this.querySelector(".js-clock")!;
        const rows = this.querySelectorAll("tr");

        let lastClock = "";
        let lastRow = -1;
        this.unsub = onTide((t) => {
            const x = t.progress * W;
            const y = H / 2 - tideCurveAt(t.hour) * (H * 0.38);
            dot.setAttribute("cx", x.toFixed(1));
            dot.setAttribute("cy", y.toFixed(1));

            const hh = String(Math.floor(t.hour)).padStart(2, "0");
            const mm = String(Math.floor((t.hour % 1) * 60)).padStart(2, "0");
            const clockText = `${hh}:${mm}`;
            if (clockText !== lastClock) {
                lastClock = clockText;
                clock.textContent = clockText;
            }

            const active = t.progress < 0.25 || t.progress > 0.75 ? 0 : 1;
            if (active !== lastRow) {
                lastRow = active;
                rows.forEach((r, i) =>
                    r.classList.toggle("is-active", i === active),
                );
            }
        });
    }

    disconnectedCallback() {
        this.unsub?.();
    }
}

customElements.define("ht-tide-table", HtTideTable);
