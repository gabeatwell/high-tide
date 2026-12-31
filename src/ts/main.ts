import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

import "./components/ht-preloader";
import "./components/ht-stage";
import "./components/ht-depth-rail";
import "./components/ht-hero";
import "./components/ht-mechanism";
import "./components/ht-tide-table";
import "./components/ht-footer";

import { setTideProgress } from "./lib/tide";
import { lenis } from "./lib/scroll";
import type { HtStage } from "./components/ht-stage";
import type { StageLike } from "./lib/stage-contract";

gsap.registerPlugin(ScrollTrigger);

const host = document.querySelector<HtStage>("ht-stage")!;
const stageReady = host.getStage();

let stage: StageLike | undefined;
let revealed = false;

const popInModel = (s: StageLike) => {
    const { children } = s.watchGroup;
    const model = children[children.length - 1];
    if (!model) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const base = model.scale.x;
    const baseY = model.position.y;
    gsap.fromTo(
        model.scale,
        { x: base * 0.85, y: base * 0.85, z: base * 0.85 },
        { x: base, y: base, z: base, duration: 1.1, ease: "power3.out" },
    );
    gsap.fromTo(
        model.position,
        { y: baseY - 0.5 },
        { y: baseY, duration: 1.1, ease: "power3.out" },
    );
};

lenis.stop();

window.addEventListener(
    "ht:reveal",
    () => {
        revealed = true;
        lenis.start();
        if (stage) popInModel(stage);
    },
    { once: true },
);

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
        stage?.setScrollProgress(scrollProxy.p);
    },
});

stageReady.then((s) => {
    stage = s;
    s.setScrollProgress(scrollProxy.p);
    s.start();

    if (revealed) popInModel(s);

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
        .to(s.watchGroup.scale, { x: 1, y: 1, z: 1, duration: 3 }, 0)
        .to(s.watchGroup.scale, { x: 1.4, y: 1.4, z: 1.4, duration: 3 }, 3)
        .to(s.watchGroup.rotation, { x: -0.35, z: 0.22, duration: 3 }, 3)
        .to(s, { extraRotY: Math.PI * 0.35, duration: 3 }, 3)
        .to(s.watchGroup.scale, { x: 1, y: 1, z: 1, duration: 4 }, 6)
        .to(s.watchGroup.rotation, { x: 0, z: 0, duration: 4 }, 6)
        .to(s, { extraRotY: 0, duration: 4 }, 6);
});

gsap.ticker.lagSmoothing(0);
