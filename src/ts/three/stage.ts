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

export class TideStage {
    readonly watchGroup = new THREE.Group();
    readonly ready: Promise<void>;

    private host: HTMLElement;
    private renderer: THREE.WebGLRenderer;
    private composer: EffectComposer;
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private clock = new THREE.Clock();

    private water: THREE.Mesh;
    private waterUniforms: {
        uTime: { value: number };
        uAmplitude: { value: number };
        uDeepColor: { value: THREE.Color };
        uAccentColor: { value: THREE.Color };
        uOpacity: { value: number };
    };

    private keyLight: THREE.DirectionalLight;
    private fog: THREE.FogExp2;

    private cursorLight: THREE.PointLight;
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
    private fogAbove = new THREE.Color("#080e17");
    private fogBelow = new THREE.Color("#193235");
    private lightAbove = new THREE.Color("#ffffff");
    private lightBelow = new THREE.Color("#47bac9");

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
                        // gzip/brotli: total may be the compressed size, so clamp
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

    constructor(host: HTMLElement) {
        this.host = host;
        this.reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: false,
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(
            host.clientWidth || window.innerWidth,
            host.clientHeight || window.innerHeight,
        );
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.setClearColor(this.fogAbove, 1);
        host.appendChild(this.renderer.domElement);

        this.scene = new THREE.Scene();
        this.fog = new THREE.FogExp2(this.fogAbove.getHex(), 0.025);
        this.scene.fog = this.fog;

        this.camera = new THREE.PerspectiveCamera(
            35,
            (host.clientWidth || window.innerWidth) /
                (host.clientHeight || window.innerHeight),
            0.1,
            100,
        );
        this.camera.position.set(0, 0.8, 8.5);

        // ---- post-processing: subtle HDR bloom ----
        this.composer = new EffectComposer(this.renderer);

        // WebGLRenderer's antialias doesn't apply to off-screen render targets,
        // so keep MSAA on both composer buffers
        this.composer.renderTarget1.samples = 4;
        this.composer.renderTarget2.samples = 4;

        this.composer.addPass(new RenderPass(this.scene, this.camera));

        const lowPower = window.matchMedia("(pointer: coarse)").matches;
        if (!lowPower) {
            this.composer.addPass(
                new UnrealBloomPass(
                    new THREE.Vector2(1, 1), // real size set by setSize()
                    0.0015, // strength — keep this low for "subtle"
                    0.05, // radius
                    0.15, // threshold: only HDR highlights (speculars) bloom
                ),
            );
        }

        // OutputPass applies renderer.toneMapping (ACES) + exposure + sRGB,
        // so colour stays identical to the direct render
        this.composer.addPass(new OutputPass());
        // ----------------------------------

        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(
            new RoomEnvironment(),
            0.04,
        ).texture;
        this.scene.environmentIntensity = 0.7;
        pmrem.dispose();

        this.scene.add(new THREE.HemisphereLight(0xe2f8fc, 0x193235, 0.8));
        this.keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
        this.keyLight.position.set(4, 6, 5);
        this.scene.add(this.keyLight);

        const rimLight = new THREE.DirectionalLight(0x47bac9, 2.0);
        rimLight.position.set(-5, 2, -4);
        this.scene.add(rimLight);

        this.cursorLight = new THREE.PointLight(0x6f7a80, 10, 14, 2);
        this.cursorLight.position.set(0, 1.6, 9.5);
        this.scene.add(this.cursorLight);
        window.addEventListener("pointermove", this.onPointerMove, {
            passive: true,
        });

        this.scene.add(this.watchGroup);
        this.ready = this.loadWatch("/models/dive-watch-opt.glb");
        // loadWatch reports failure through setModelLoad; swallow the rejection here so
        // the fire-and-forget call never triggers "Unhandled promise rejection"
        this.ready.catch(() => {});

        const waterGeo = new THREE.PlaneGeometry(50, 50, 140, 140);
        waterGeo.rotateX(-Math.PI / 2);

        this.waterUniforms = {
            uTime: { value: 0 },
            uAmplitude: { value: 1 },
            uDeepColor: { value: this.deepColorAbove.clone() },
            uAccentColor: { value: new THREE.Color("#47bac9") },
            uOpacity: { value: 0.72 },
        };

        const waterMat = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: this.waterUniforms,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
        });

        this.water = new THREE.Mesh(waterGeo, waterMat);
        this.water.position.y = this.currentWaterY;
        this.scene.add(this.water);

        window.addEventListener("resize", this.onResize);
    }

    setScrollProgress(p: number) {
        const cycle = 0.5 - 0.5 * Math.cos(2 * Math.PI * p);
        this.targetWaterY = THREE.MathUtils.lerp(-2.2, 2.4, cycle);
        this.targetRotY = p * Math.PI * 2.2;
        this.targetCamY = THREE.MathUtils.lerp(0.8, -0.4, cycle);
    }

    render() {
        const dt = Math.min(this.clock.getDelta(), 0.05);
        const t = this.clock.elapsedTime;

        this.waterUniforms.uTime.value = t;

        const damp = this.reducedMotion ? 1 : 1 - Math.exp(-4.5 * dt);

        this.pointer.lerp(
            this.pointerTarget,
            this.reducedMotion ? 1 : 1 - Math.exp(-3 * dt),
        );
        const drift = this.reducedMotion ? 0 : 1;
        this.cursorLight.position.set(
            this.pointer.x * 5.5 + Math.sin(t * 0.35) * 0.7 * drift,
            1.6 - this.pointer.y * 3.4 + Math.cos(t * 0.27) * 0.45 * drift,
            4.5 + this.pointer.x * 1.2,
        );

        this.currentWaterY += (this.targetWaterY - this.currentWaterY) * damp;
        this.currentRotY += (this.targetRotY - this.currentRotY) * damp;
        this.currentCamY += (this.targetCamY - this.currentCamY) * damp;

        this.water.position.y = this.currentWaterY;
        this.watchGroup.rotation.y = this.currentRotY + this.extraRotY;
        this.watchGroup.position.y =
            Math.sin(t * 0.8) * (this.reducedMotion ? 0 : 0.04);

        this.camera.position.y = this.currentCamY;
        this.camera.lookAt(0, 0, 0);

        const submerge = THREE.MathUtils.clamp(
            (this.currentWaterY - 0.1) / 1.4,
            0,
            1,
        );
        this.fog.density = THREE.MathUtils.lerp(0.02, 0.11, submerge);
        this.fog.color.copy(this.fogAbove).lerp(this.fogBelow, submerge);
        this.keyLight.intensity = THREE.MathUtils.lerp(3.2, 1.3, submerge);
        this.keyLight.color
            .copy(this.lightAbove)
            .lerp(this.lightBelow, submerge);
        this.waterUniforms.uAmplitude.value = THREE.MathUtils.lerp(
            1,
            0.45,
            submerge,
        );

        // this.renderer.render(this.scene, this.camera);
        this.composer.render();
    }

    private onResize = () => {
        const w = this.host.clientWidth || window.innerWidth;
        const h = this.host.clientHeight || window.innerHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
        this.composer.setSize(w, h);
    };
}
