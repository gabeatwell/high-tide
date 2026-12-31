import * as THREE from "three";
import { setModelLoad } from "../lib/model";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const vertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uAmplitude;

    float waveHeight(vec2 p) {
        float t = uTime;
        float h = 0.0;
        h += sin(p.x * 0.9 + t * 1.1) * 0.22;
        h += sin(p.y * 1.3 - t * 0.9) * 0.16;
        h += sin((p.x + p.y) * 1.8 + t * 1.7) * 0.09;
        h += cos((p.x - p.y) * 2.6 - t * 2.2) * 0.05;
        return h * uAmplitude;
    }

    varying vec3 vWorldPos;
    varying vec3 vNormal;

    void main() {
        vec3 pos = position;
        float eps = 0.15;
        float h  = waveHeight(pos.xz);
        float hx = waveHeight(pos.xz + vec2(eps, 0.0));
        float hz = waveHeight(pos.xz + vec2(0.0, eps));

        pos.y += h;
        vNormal = normalize(mat3(modelMatrix) * normalize(vec3(h - hx, eps, h - hz)));

        vec4 world = modelMatrix * vec4(pos, 1.0);
        vWorldPos = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
    }
`;

const fragmentShader = /* glsl */ `
    uniform vec3 uDeepColor;
    uniform vec3 uAccentColor;
    uniform float uOpacity;

    varying vec3 vWorldPos;
    varying vec3 vNormal;

    void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 normal = normalize(vNormal);
        if (dot(normal, viewDir) < 0.0) normal = -normal;

        float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
        vec3 lightDir = normalize(vec3(0.4, 1.0, 0.3));
        float spec = pow(max(dot(reflect(-viewDir, normal), lightDir), 0.0), 48.0);

        vec3 color = mix(uDeepColor, uAccentColor, fresnel * 0.85);
        color += vec3(0.88, 0.97, 0.99) * spec * 0.6;

        float alpha = clamp(uOpacity + fresnel * 0.2, 0.0, 0.96);
        gl_FragColor = vec4(color, alpha);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

export type Quality = "full" | "lite" | "static";

function probeRendererName(): string {
    try {
        const canvas = document.createElement("canvas");
        const gl = (canvas.getContext("webgl2") ||
            canvas.getContext("webgl")) as WebGLRenderingContext | null;
        if (!gl) return "none";
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        const name = dbg
            ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
            : "";
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return name;
    } catch {
        return "none";
    }
}

export function detectQuality(): Quality {
    const name = probeRendererName();
    if (name === "none") return "static";
    // SwiftShader / llvmpipe = software rasteriser (Lighthouse, PSI, VMs, remote desktops)
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name))
        return "static";
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const cores = navigator.hardwareConcurrency ?? 8;
    const saveData =
        (navigator as unknown as { connection?: { saveData?: boolean } })
            .connection?.saveData === true;
    if (coarse || cores <= 4 || saveData) return "lite";
    return "full";
}

interface Rig {
    renderer: THREE.WebGLRenderer;
    composer: EffectComposer | null;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    fog: THREE.FogExp2;
    keyLight: THREE.DirectionalLight;
    cursorLight: THREE.PointLight;
    water: THREE.Mesh;
    uniforms: {
        uTime: { value: number };
        uAmplitude: { value: number };
        uDeepColor: { value: THREE.Color };
        uAccentColor: { value: THREE.Color };
        uOpacity: { value: number };
    };
}

export class TideStage {
    readonly watchGroup = new THREE.Group();
    readonly ready: Promise<void>;
    readonly quality: Quality;

    private host: HTMLElement;
    private rig: Rig | null = null;
    private clock = new THREE.Clock();
    private raf = 0;
    private lastFrame = 0;
    private frameMs = 1000 / 60;

    private pointer = new THREE.Vector2();
    private pointerTarget = new THREE.Vector2();

    private onPointerMove = (e: PointerEvent) => {
        this.pointerTarget.set(
            (e.clientX / window.innerWidth) * 2 - 1,
            (e.clientY / window.innerHeight) * 2 - 1,
        );
    };

    private targetWaterY = -2.2;
    private targetRotY = 0;
    extraRotY = 0;
    private targetCamY = 0.8;

    private currentWaterY = -2.2;
    private currentRotY = 0;
    private currentCamY = 0.8;
    private reducedMotion: boolean;

    private deepColorAbove = new THREE.Color("#205674");
    private fogColor = new THREE.Color("#080e17");
    private lightAbove = new THREE.Color("#ffffff");
    private lightBelow = new THREE.Color("#47bac9");

    constructor(host: HTMLElement, quality: Quality = detectQuality()) {
        this.host = host;
        this.quality = quality;
        this.reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        if (quality === "static") {
            // No GPU (or software GL): never build a WebGL pipeline. CSS backdrop takes over.
            host.classList.add("is-static");
            setModelLoad({ ratio: 1, done: true });
            this.ready = Promise.resolve();
            return;
        }

        this.frameMs = quality === "full" ? 1000 / 60 : 1000 / 30;
        this.rig = this.buildRig(host, quality);

        window.addEventListener("pointermove", this.onPointerMove, {
            passive: true,
        });
        window.addEventListener("resize", this.onResize);

        this.ready = this.loadWatch("/models/dive-watch-opt.glb");
        this.ready.catch(() => {});
    }

    private buildRig(host: HTMLElement, quality: Quality): Rig {
        const full = quality === "full";

        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
        });
        renderer.setPixelRatio(
            full ? Math.min(window.devicePixelRatio, 1.5) : 1,
        );
        renderer.setSize(
            host.clientWidth || window.innerWidth,
            host.clientHeight || window.innerHeight,
        );
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const fog = new THREE.FogExp2(this.fogColor.getHex(), 0.025);
        scene.fog = fog;

        const camera = new THREE.PerspectiveCamera(
            35,
            (host.clientWidth || window.innerWidth) /
                (host.clientHeight || window.innerHeight),
            0.1,
            100,
        );
        camera.position.set(0, 0.8, 8.5);

        let composer: EffectComposer | null = null;
        if (full) {
            composer = new EffectComposer(renderer);
            composer.renderTarget1.samples = 2;
            composer.renderTarget2.samples = 2;
            composer.addPass(new RenderPass(scene, camera));
            composer.addPass(
                new UnrealBloomPass(
                    new THREE.Vector2(1, 1),
                    0.0015,
                    0.05,
                    0.15,
                ),
            );
            composer.addPass(new OutputPass());
        }

        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(
            new RoomEnvironment(),
            0.04,
        ).texture;
        scene.environmentIntensity = 0.7;
        pmrem.dispose();

        scene.add(new THREE.HemisphereLight(0xe2f8fc, 0x193235, 0.8));
        const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
        keyLight.position.set(4, 6, 5);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x47bac9, 2.0);
        rimLight.position.set(-5, 2, -4);
        scene.add(rimLight);

        const cursorLight = new THREE.PointLight(0x6f7a80, 10, 14, 2);
        cursorLight.position.set(0, 1.6, 9.5);
        scene.add(cursorLight);

        scene.add(this.watchGroup);

        const segments = full ? 64 : 40;
        const waterGeo = new THREE.PlaneGeometry(50, 50, segments, segments);
        waterGeo.rotateX(-Math.PI / 2);

        const uniforms = {
            uTime: { value: 0 },
            uAmplitude: { value: 1 },
            uDeepColor: { value: this.deepColorAbove.clone() },
            uAccentColor: { value: new THREE.Color("#47bac9") },
            uOpacity: { value: 0.72 },
        };

        const waterMat = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
        });

        const water = new THREE.Mesh(waterGeo, waterMat);
        water.position.y = this.currentWaterY;
        scene.add(water);

        return {
            renderer,
            composer,
            scene,
            camera,
            fog,
            keyLight,
            cursorLight,
            water,
            uniforms,
        };
    }

    private async loadWatch(url: string) {
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);

        try {
            const gltf = await new Promise<GLTF>((resolve, reject) => {
                loader.load(
                    url,
                    resolve,
                    (ev) => {
                        const total = ev.lengthComputable ? ev.total : 0;
                        const ratio =
                            total > 0 ? Math.min(ev.loaded / total, 1) : null;
                        setModelLoad({
                            ratio: ratio === null ? null : ratio * 0.9,
                        });
                    },
                    reject,
                );
            });

            const model = gltf.scene;

            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3()).length() || 1;
            const scale = 4 / size;
            model.scale.setScalar(scale);
            model.position.sub(
                box.getCenter(new THREE.Vector3()).multiplyScalar(scale),
            );
            this.watchGroup.add(model);

            await new Promise<void>((resolve) => {
                requestAnimationFrame(() => resolve());
            });

            setModelLoad({ ratio: 1, done: true });
        } catch (error) {
            console.error("[TideStage] model failed to load", error);
            setModelLoad({ ratio: 1, done: true, error: error as Error });
            throw error;
        }
    }

    /** Start the frame-gated render loop (no-op on the static tier). */
    start() {
        if (!this.rig || this.raf) return;
        const loop = (now: number) => {
            this.raf = requestAnimationFrame(loop);
            if (document.hidden) return;
            if (now - this.lastFrame < this.frameMs) return;
            this.lastFrame = now;
            this.render();
        };
        this.raf = requestAnimationFrame(loop);
    }

    stop() {
        if (this.raf) cancelAnimationFrame(this.raf);
        this.raf = 0;
    }

    setScrollProgress(p: number) {
        const cycle = 0.5 - 0.5 * Math.cos(2 * Math.PI * p);
        this.targetWaterY = THREE.MathUtils.lerp(-2.2, 2.4, cycle);
        this.targetRotY = p * Math.PI * 2.2;
        this.targetCamY = THREE.MathUtils.lerp(0.8, -0.4, cycle);
    }

    render() {
        const rig = this.rig;
        if (!rig) return;

        const dt = Math.min(this.clock.getDelta(), 0.05);
        const t = this.clock.elapsedTime;

        rig.uniforms.uTime.value = t;

        const damp = this.reducedMotion ? 1 : 1 - Math.exp(-4.5 * dt);

        this.pointer.lerp(
            this.pointerTarget,
            this.reducedMotion ? 1 : 1 - Math.exp(-3 * dt),
        );
        const drift = this.reducedMotion ? 0 : 1;
        rig.cursorLight.position.set(
            this.pointer.x * 5.5 + Math.sin(t * 0.35) * 0.7 * drift,
            1.6 - this.pointer.y * 3.4 + Math.cos(t * 0.27) * 0.45 * drift,
            4.5 + this.pointer.x * 1.2,
        );

        this.currentWaterY += (this.targetWaterY - this.currentWaterY) * damp;
        this.currentRotY += (this.targetRotY - this.currentRotY) * damp;
        this.currentCamY += (this.targetCamY - this.currentCamY) * damp;

        rig.water.position.y = this.currentWaterY;
        this.watchGroup.rotation.y = this.currentRotY + this.extraRotY;
        this.watchGroup.position.y =
            Math.sin(t * 0.8) * (this.reducedMotion ? 0 : 0.04);

        rig.camera.position.y = this.currentCamY;
        rig.camera.lookAt(0, 0, 0);

        const submerge = THREE.MathUtils.clamp(
            (this.currentWaterY - 0.1) / 1.4,
            0,
            1,
        );
        rig.fog.density = THREE.MathUtils.lerp(0.02, 0.11, submerge);
        rig.fog.color.copy(this.fogColor);
        rig.keyLight.intensity = THREE.MathUtils.lerp(3.2, 1.3, submerge);
        rig.keyLight.color
            .copy(this.lightAbove)
            .lerp(this.lightBelow, submerge);
        rig.uniforms.uAmplitude.value = THREE.MathUtils.lerp(1, 0.45, submerge);

        if (rig.composer) rig.composer.render();
        else rig.renderer.render(rig.scene, rig.camera);
    }

    private onResize = () => {
        const rig = this.rig;
        if (!rig) return;
        const w = this.host.clientWidth || window.innerWidth;
        const h = this.host.clientHeight || window.innerHeight;
        rig.camera.aspect = w / h;
        rig.camera.updateProjectionMatrix();
        rig.renderer.setSize(w, h);
        rig.composer?.setSize(w, h);
    };
}
