import { TideStage } from "../three/stage";

export class HtStage extends HTMLElement {
    private stage?: TideStage;

    connectedCallback() {
        this.stage = new TideStage(this);
    }

    getStage(): TideStage {
        if (!this.stage) this.stage = new TideStage(this);
        return this.stage;
    }
}

customElements.define("ht-stage", HtStage);
