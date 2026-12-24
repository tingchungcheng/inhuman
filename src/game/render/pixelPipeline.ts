import * as THREE from "three";

/**
 * Pixel 2.5D: the real 3D scene renders into a low-resolution target, then a
 * full-screen pass upscales it with nearest-neighbour sampling at an exact
 * integer factor. The pass also draws a thin depth outline (darkens the near
 * side of every depth edge) so voxel silhouettes read like a hand-made
 * diorama. The DOM HUD sits on top at native resolution.
 */
export class PixelPipeline {
  private rt: THREE.WebGLRenderTarget;
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  readonly size = new THREE.Vector2(1, 1);

  constructor() {
    this.rt = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    this.rt.depthTexture = new THREE.DepthTexture(1, 1);
    this.rt.depthTexture.minFilter = THREE.NearestFilter;
    this.rt.depthTexture.magFilter = THREE.NearestFilter;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.rt.texture },
        tDepth: { value: this.rt.depthTexture },
        uSize: { value: new THREE.Vector2(1, 1) },
        uScale: { value: 2 },
        uEdge: { value: 0.002 },
        uOutline: { value: 0.5 },
      },
      vertexShader: /* glsl */ `
        void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform vec2 uSize;
        uniform float uScale;
        uniform float uEdge;
        uniform float uOutline;
        void main() {
          vec2 px = floor(gl_FragCoord.xy / uScale);
          vec2 uv = (px + 0.5) / uSize;
          vec2 t = 1.0 / uSize;
          vec4 c = texture2D(tColor, uv);
          float d = texture2D(tDepth, uv).r;
          float n = max(max(texture2D(tDepth, uv + vec2(t.x, 0.0)).r, texture2D(tDepth, uv - vec2(t.x, 0.0)).r),
                        max(texture2D(tDepth, uv + vec2(0.0, t.y)).r, texture2D(tDepth, uv - vec2(0.0, t.y)).r));
          float edge = step(uEdge, n - d);
          // light rim on top edges: pixel above is much farther away
          float up = texture2D(tDepth, uv + vec2(0.0, t.y)).r;
          float rim = step(uEdge * 4.0, up - d) * (1.0 - step(0.9999, d));
          c.rgb *= 1.0 - edge * uOutline;
          c.rgb += rim * 0.06;
          gl_FragColor = vec4(c.rgb, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
  }

  setSize(w: number, h: number, scale: number, depthRange: number): void {
    const lw = Math.max(1, Math.ceil(w / scale));
    const lh = Math.max(1, Math.ceil(h / scale));
    this.size.set(lw, lh);
    this.rt.setSize(lw, lh);
    const u = this.mat.uniforms;
    (u.uSize!.value as THREE.Vector2).set(lw, lh);
    u.uScale!.value = scale;
    this.setDepthRange(depthRange);
  }

  /** Distance between the near and far plane, in world units. */
  setDepthRange(range: number): void {
    // ~0.35 world units of depth discontinuity counts as an edge
    this.mat.uniforms.uEdge!.value = 0.35 / range;
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    renderer.setRenderTarget(this.rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCam);
  }

  dispose(): void {
    this.rt.dispose();
    this.mat.dispose();
  }
}
