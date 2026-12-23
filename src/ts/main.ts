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

const watchTl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
        trigger: document.body,
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
    },
});

watchTl
    // 0 → 3: Hero — watch stays at normal size & angle
    .to(stage.watchGroup.scale, { x: 1, y: 1, z: 1, duration: 3 }, 0)

    // 3 → 6: Mechanism — grow, tilt, and add extra turn
    .to(stage.watchGroup.scale, { x: 1.4, y: 1.4, z: 1.4, duration: 3 }, 3)
    .to(stage.watchGroup.rotation, { x: -0.35, z: 0.22, duration: 3 }, 3)
    .to(stage, { extraRotY: Math.PI * 0.35, duration: 3 }, 3)

    // 6 → 10: Tide table + footer — settle back to normal
    .to(stage.watchGroup.scale, { x: 1, y: 1, z: 1, duration: 4 }, 6)
    .to(stage.watchGroup.rotation, { x: 0, z: 0, duration: 4 }, 6)
    .to(stage, { extraRotY: 0, duration: 4 }, 6);

gsap.ticker.add(() => stage.render());
gsap.ticker.lagSmoothing(0);
