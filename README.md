# HighTide

[high tide](https://high-tide-watches.vercel.app)

A single-page product site for the **Halftide HT-01**, a tidal kinetic dive watch. The page is a scroll-driven 3D experience: the waterline rises with your scroll position, the watch is revealed as the tide comes in, and every readout on the page responds to the simulated tidal cycle.

## The company

**HighTide** (styled _High Tide Instruments · North Sea_) makes tidal kinetic instruments — watches wound by the movement of the sea rather than by the wearer's wrist.

The flagship product is the **Halftide HT-01**, a diver wound by ocean currents with a 72-hour power reserve. The site is charted from Hook of Holland at `51°59′N 004°07′E`, datum MSL, and models the tide using the M2 and S2 semidiurnal constituents. The brand line is _"Powered by the waterline."_

## Tech stack

| Area             | Choice                                                                |
| ---------------- | --------------------------------------------------------------------- |
| Build tool       | [Vite](https://vite.dev) `^8.4.5` (root is `src/`, output to `dist/`) |
| Language         | TypeScript `^7.1.2` (strict mode)                                     |
| Package manager  | [pnpm](https://pnpm.io) (`pnpm-lock.yaml`)                            |
| 3D rendering     | [Three.js](https://threejs.org) `^0.188.0` (WebGL + post-processing)  |
| Animation        | [GSAP](https://gsap.com) `^3.15.1` including `ScrollTrigger`          |
| Smooth scrolling | [Lenis](https://lenis.darkroom.engineering) `^1.3.32`                 |
| Deployment       | [Vercel](https://vercel.com) (`vercel.json` cache headers)            |

### Three.js stack in use

- `GLTFLoader` with `MeshoptDecoder` for the compressed watch model
- `EffectComposer` with `RenderPass`, `UnrealBloomPass` (disabled on coarse pointers / touch) and `OutputPass`
- `PMREMGenerator` + `RoomEnvironment` for image-based lighting
- `FogExp2` for the depth/submerge effect
- Custom `ShaderMaterial` for the animated water surface (sine-sum waves in the vertex shader, Fresnel + specular in the fragment shader)

## Web components

The UI is built from native **custom elements** — no framework. Each section is its own class extending `HTMLElement`, registered with `customElements.define(...)`, and declared in `src/index.html` as a plain tag (`<ht-hero>`, `<ht-stage>`, etc.).

```ts
export class HtHero extends HTMLElement {
    connectedCallback() {
        /* render markup, subscribe, attach listeners */
    }
    disconnectedCallback() {
        /* unsubscribe and clean up */
    }
}

customElements.define("ht-hero", HtHero);
```

Key conventions used across the components:

- **Lifecycle-driven setup.** `connectedCallback` renders the component's markup into its light DOM and wires up subscriptions; `disconnectedCallback` unsubscribes so detached elements don't leak.
- **Pub/sub state instead of prop drilling.** Components don't talk to each other directly. They subscribe to small stores in `src/ts/lib/`:
    - `tide.ts` — the tidal cycle state (`progress`, `level`, `depthM`, `hour`), updated from scroll, consumed by the HUD, depth rail, mechanism panels and tide table.
    - `model.ts` — GLB loading progress, consumed by the preloader.
- **Custom events for cross-cutting signals.** `ht:reveal` is dispatched on `window` once the preloader finishes; the hero and the main timeline listen for it.
- **Reduced motion is respected.** `prefers-reduced-motion: reduce` is checked in the hero, the stage, and the intro animation so motion is skipped rather than merely shortened.
- **Accessibility attributes** (`role`, `aria-live`, `aria-hidden`, `aria-label`) are set on generated markup where relevant.

### Components

| Tag               | File                                 | Responsibility                                                  |
| ----------------- | ------------------------------------ | --------------------------------------------------------------- |
| `<ht-preloader>`  | `src/ts/components/ht-preloader.ts`  | Loading screen that tracks model progress and fires `ht:reveal` |
| `<ht-stage>`      | `src/ts/components/ht-stage.ts`      | Hosts the Three.js canvas via `TideStage`                       |
| `<ht-depth-rail>` | `src/ts/components/ht-depth-rail.ts` | Vertical depth gauge synced to the tide                         |
| `<ht-hero>`       | `src/ts/components/ht-hero.ts`       | Hero title, logo and tidal input HUD                            |
| `<ht-mechanism>`  | `src/ts/components/ht-mechanism.ts`  | Three mechanism phases: flood, slack water, ebb                 |
| `<ht-tide-table>` | `src/ts/components/ht-tide-table.ts` | SVG tide curve and charted table for Hook of Holland            |
| `<ht-footer>`     | `src/ts/components/ht-footer.ts`     | Closing call-to-action and "return to low water" scroll-to-top  |

## Project structure

```
src/
├── index.html              # Page shell; mounts the custom-element tags
├── css/
│   └── styles.css          # @layer-based styles, tokens, animations
├── ts/
│   ├── main.ts             # Registers components, wires GSAP + scroll timeline
│   ├── components/         # Custom elements (ht-*)
│   ├── lib/                # tide.ts, model.ts, scroll.ts (Lenis <-> GSAP)
│   └── three/
│       └── stage.ts        # TideStage: renderer, scene, water shader, model
└── public/                 # Static assets copied to the site root
```

The scroll timeline in `main.ts` drives both the tide state and the watch's transform (scale, rotation, extra turn) across the hero → mechanism → tide table sections. Rendering is ticked by `gsap.ticker` so animation and WebGL stay in sync.

## Assets

All static assets live under `src/public/` and are served from the site root.

### 3D model

- `models/dive-watch-opt.glb` — the Halftide HT-01 watch model, Meshopt-compressed, ~287 KB. Preloaded in `index.html` with `fetchpriority="high"` and given long-lived cache headers in `vercel.json`.
- Model credit: **"Dive Watch" by vinish.dev** (https://vinish.dev/free-3d-models/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

### Fonts (`public/fonts/`, WOFF2)

| Font           | Role                                          |
| -------------- | --------------------------------------------- |
| Archivo        | Display / titles (`--title-font`)             |
| Recursive      | Body text (`--body-font`)                     |
| JetBrains Mono | Monospace labels and readouts (`--mono-font`) |
| Yeseva One     | Serif accents (`--serif-font`)                |

### Images (`public/images/`, WebP)

- `darker-waves.webp` — social preview / OG image
- `ocean.webp` — product structured-data image
- `tide.webp`, `waves.webp` — atmospheric imagery

### Brand & icons

- `public/logos/ht-logo.svg`, `ht-logo.webp`, `logo.svg` — HighTide logo marks (the hero references `ht-logo.webp`)
- `public/favicon.svg` — site favicon

### Design tokens

Defined as CSS custom properties in `src/css/styles.css` (`:root`):

- Background `#080e17`, foreground `#e2f8fc`
- Primary `#193235`, secondary `#205674`, accent `#47bac9`
- Fluid type scale built with `clamp()`

## Getting started

Requires Node.js and pnpm.

```bash
pnpm install    # install dependencies
pnpm dev        # start dev server (Vite, --host --open)
pnpm build      # type-check with tsc, then build to dist/
pnpm preview    # preview the production build
```

The dev server serves from `src/` and output is written to `dist/`. `vercel.json` adds cache headers for the GLB model on deploy.
