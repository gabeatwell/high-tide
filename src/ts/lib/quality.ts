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
