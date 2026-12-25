/** How this browser draws 3D: with the graphics card, with the processor (slow), or not at all. */
export type Gpu = "card" | "processor" | "none";

const BY_PROCESSOR = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i;

/** `name` is what WebGL calls its renderer; null = it could not start. */
export const gpuFrom = (name: string | null): Gpu => (name === null ? "none" : BY_PROCESSOR.test(name) ? "processor" : "card");

function rendererName(): string | null {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
}

let known: Gpu | undefined;
export const gpu = (): Gpu => (known ??= gpuFrom(rendererName()));

const SEEN_KEY = "inhuman.gpunotice.v1";
export function noticeSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return false;
  }
}
export function markNoticeSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* storage unavailable: it asks again next time */
  }
}
