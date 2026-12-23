import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import "./components/ht-stage";
import "./components/ht-depth-rail";
import "./components/ht-hero";
import "./components/ht-mechanism";
import "./components/ht-tide-table";
import "./components/ht-footer";

import { setTideProgress } from "./lib/tide";
import type { HtStage } from "./components/ht-stage";

gsap.registerPlugin(ScrollTrigger);

const host = document.querySelector<HtStage>("ht-stage")!;
const stage = host.getStage();

setTideProgress(0);

const scrollProxy = { p: 0 };
gsap.to(scrollProxy, {
    p: 1,
    ease: "none",
    scrollTrigger: {
        trigger: document.body,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.8,
    },
    onUpdate: () => {
        setTideProgress(scrollProxy.p);
        stage.setScrollProgress(scrollProxy.p);
    },
});

gsap.ticker.add(() => stage.render());
gsap.ticker.lagSmoothing(0);
