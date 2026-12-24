import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import catUrl from "../../assets/models/cat.glb?url";
import type { Pose } from "./characters";

/**
 * The high-detail cat for Full 3D: one smooth skinned mesh (src/assets/models/cat.glb,
 * made by scripts/models/build_cat.py) instead of boxes. It takes the same Pose
 * as the voxel models and adds what boxes can't do: elbows, knees, a tail that
 * swings, ears, blinking, and short fur drawn as thin shells over the skin.
 */
export interface FurColors {
  fur: string;
  stripe: string;
  belly: string;
  ear?: string;
}

export interface HdMotion {
  /** Walk cycle angle, the same one that made the Pose. */
  phase: number;
  /** 0 standing, 1 running. */
  moving: number;
  /** Seconds, for breathing, tail and blinking. */
  time: number;
}

let loading: Promise<THREE.Group> | null = null;
function loadCat(): Promise<THREE.Group> {
  loading ??= new GLTFLoader().loadAsync(catUrl).then((g) => g.scene);
  // a failed download may be retried the next time a cat is made
  loading.catch(() => (loading = null));
  return loading;
}

const FUR_VERTEX = /* glsl */ `
  attribute vec4 _mask;
  attribute float aShell;
  uniform float uLength;
  varying vec3 vRest;
  varying float vShell;
  varying float vFur;
`;
const FUR_FRAGMENT = /* glsl */ `
  varying vec3 vRest;
  varying float vShell;
  varying float vFur;
  float furHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
`;

/** Skin and fur share one shader; the skin is shell 0. */
function furMaterial(length: number, flash: { value: number }): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLength = { value: length };
    sh.uniforms.uFlash = flash;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${FUR_VERTEX}`)
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        vRest = position;
        vShell = aShell;
        vFur = _mask.w;
        // hairs lean down and bend more towards the tip
        transformed += (normal + vec3(0.0, -0.55, -0.1) * aShell) * aShell * uLength * _mask.w;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${FUR_FRAGMENT}\nuniform float uFlash;`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        vec3 cell = vRest * 210.0;
        float strand = furHash(floor(cell));
        if (vShell > 0.0) {
          if (vFur < 0.12) discard;
          vec3 q = fract(cell) - 0.5;
          float tip = 0.35 + 0.65 * strand;
          if (vShell > tip || dot(q, q) > 0.52 * (1.0 - vShell / tip) + 0.04) discard;
        }
        // darker between the hairs, lighter at the tips; tufts vary a little
        float tuft = furHash(floor(vRest * 46.0));
        diffuseColor.rgb *= (0.70 + 0.42 * vShell + 0.1 * (strand - 0.5) + 0.05 * (tuft - 0.5)) * mix(1.12, 1.0, vFur);`,
      )
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), uFlash);`);
  };
  return mat;
}

export class HdCat {
  /** Add this to the scene. Empty until the model has loaded. */
  readonly group = new THREE.Group();
  ready = false;
  private bones: Record<string, THREE.Object3D> = {};
  private flash = { value: 0 };
  private mats: THREE.MeshStandardMaterial[] = [];
  private furGeo: THREE.BufferGeometry | null = null;
  private shellGeo: THREE.InstancedBufferGeometry | null = null;
  private ghosts: THREE.SkinnedMesh[] = [];
  private env: THREE.Texture | null = null;
  private colors = "";
  private dead = false;

  /** `shells` is the number of fur layers; 0 gives plain skin. */
  constructor(private shells = 10, private furLength = 0.024) {
    this.group.visible = false;
    void loadCat().then(
      (scene) => !this.dead && this.build(scene),
      (e: unknown) => console.warn("cat model failed to load, using the voxel cat", e),
    );
  }

  private build(source: THREE.Group): void {
    // the source is shared, so every cat gets its own bones
    const src = source.getObjectByProperty("isSkinnedMesh", true) as THREE.SkinnedMesh;
    const meshes: THREE.SkinnedMesh[] = [];
    source.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && meshes.push(o as THREE.SkinnedMesh));
    const rootBone = src.skeleton.bones[0]!.clone(true);
    const byName = new Map<string, THREE.Object3D>();
    rootBone.traverse((b) => byName.set(b.name, b));
    this.bones = Object.fromEntries(byName);
    const skeleton = new THREE.Skeleton(src.skeleton.bones.map((b) => byName.get(b.name) as THREE.Bone), src.skeleton.boneInverses);
    this.group.add(rootBone);

    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow: boolean): THREE.SkinnedMesh => {
      const m = new THREE.SkinnedMesh(geo, mat);
      m.frustumCulled = false;
      m.castShadow = shadow;
      m.receiveShadow = true;
      this.group.add(m);
      m.bind(skeleton, new THREE.Matrix4());
      return m;
    };
    for (const m of meshes) {
      const name = (m.material as THREE.Material).name;
      if (name === "fur") {
        const geo = m.geometry.clone();
        geo.setAttribute("aShell", new THREE.BufferAttribute(new Float32Array(geo.getAttribute("position").count), 1));
        this.furGeo = geo;
        const skin = furMaterial(0, this.flash);
        this.mats.push(skin);
        add(geo, skin, true);
        if (this.shells > 0) {
          const sg = new THREE.InstancedBufferGeometry();
          sg.index = geo.index;
          for (const [k, a] of Object.entries(geo.attributes)) if (k !== "aShell") sg.setAttribute(k, a);
          sg.setAttribute("aShell", new THREE.InstancedBufferAttribute(Float32Array.from({ length: this.shells }, (_, i) => (i + 1) / this.shells), 1));
          sg.instanceCount = this.shells;
          this.shellGeo = sg;
          const fur = furMaterial(this.furLength, this.flash);
          this.mats.push(fur);
          add(sg, fur, false);
        }
        // dash afterimages: the same pose, shifted ("detached" keeps the mesh's own offset)
        for (let i = 0; i < 3; i++) {
          const g = add(geo, new THREE.MeshBasicMaterial({ color: "#7dd3fc", transparent: true, opacity: 0.32 - i * 0.09, depthWrite: false }), false);
          g.bindMode = THREE.DetachedBindMode;
          g.receiveShadow = false;
          g.visible = false;
          this.ghosts.push(g);
        }
      } else {
        const mat = (m.material as THREE.MeshStandardMaterial).clone();
        mat.vertexColors = true;
        this.mats.push(mat);
        add(m.geometry, mat, name !== "eye" && name !== "gloss");
      }
    }
    // ghosts live outside the moving group so their offset is in world space
    for (const g of this.ghosts) this.group.parent?.add(g);
    this.ready = true;
    this.applyEnv();
    const c = this.colors;
    this.colors = "";
    if (c) this.setColors(JSON.parse(c) as FurColors);
  }

  /** Soft room reflections: the shine in the eyes and on the bell. */
  setEnvironment(renderer: THREE.WebGLRenderer): void {
    this.env?.dispose();
    const pm = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    this.env = pm.fromScene(room, 0.03).texture;
    room.dispose();
    pm.dispose();
    this.applyEnv();
  }

  private applyEnv(): void {
    for (const m of this.mats) {
      m.envMap = this.env;
      m.envMapIntensity = m.metalness > 0.5 ? 1.1 : m.roughness < 0.2 ? 0.8 : 0.15;
      m.needsUpdate = true;
    }
  }

  setColors(c: FurColors): void {
    const key = JSON.stringify(c);
    if (key === this.colors) return;
    this.colors = key;
    if (!this.furGeo) return;
    const mask = this.furGeo.getAttribute("_mask");
    const out = new Float32Array(mask.count * 3);
    const [fur, stripe, belly, ear] = [c.fur, c.stripe, c.belly, c.ear ?? "#ff9fb8"].map((h) => new THREE.Color(h)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
    const t = new THREE.Color();
    for (let i = 0; i < mask.count; i++) {
      t.copy(fur).lerp(stripe, mask.getX(i)).lerp(belly, mask.getY(i)).lerp(ear, mask.getZ(i));
      t.toArray(out, i * 3);
    }
    const attr = new THREE.BufferAttribute(out, 3);
    this.furGeo.setAttribute("color", attr);
    this.shellGeo?.setAttribute("color", attr);
  }

  /** `facing` is the simulation angle (0 = +x), as in CharacterBatch.draw. */
  update(pose: Pose, m: HdMotion, x: number, y: number, z: number, facing: number, scale: number, flash = 0): void {
    this.group.visible = this.ready;
    for (const g of this.ghosts) g.visible = false;
    if (!this.ready) return;
    this.group.position.set(x, y + pose.bob * scale, z);
    this.group.rotation.y = Math.PI / 2 - facing;
    this.group.scale.setScalar(scale);
    this.flash.value = flash;
    const b = this.bones;
    const { phase, moving, time } = m;
    const breath = Math.sin(time * 2.4) * (1 - moving * 0.6);

    b.body!.rotation.set(pose.lean * 0.6, pose.twist * 0.5 + Math.sin(phase) * 0.12 * moving, pose.roll, "YXZ");
    b.chest!.rotation.set(pose.lean * 0.4 + breath * 0.012, pose.twist * 0.5 - Math.sin(phase) * 0.2 * moving, 0, "YXZ");
    b.chest!.scale.setScalar(1 + breath * 0.012);
    // the head stays level while the body leans and turns
    b.head!.rotation.set(pose.head - pose.lean * 0.55, Math.sin(time * 0.7) * 0.1 * (1 - moving) - pose.twist * 0.5, Math.sin(phase) * 0.05 * moving + Math.sin(time * 0.9) * 0.03);

    // the sculpt has its arms held out; bring them in to the sides
    b.armL!.rotation.set(pose.armL, 0, -0.22);
    b.armR!.rotation.set(pose.armR, 0, 0.22 + pose.armRRoll);
    b.foreL!.rotation.x = -0.25 - 0.75 * moving + pose.armL * 0.25;
    b.foreR!.rotation.x = -0.25 - 0.75 * moving * (pose.armR < -1.2 ? 0.2 : 1) + (pose.armR < -1.2 ? 0 : pose.armR * 0.25);
    // knees bend while a foot swings forward
    b.legL!.rotation.x = pose.legL;
    b.legR!.rotation.x = pose.legR;
    b.shinL!.rotation.x = 0.04 + Math.max(0, Math.cos(phase)) * 1.15 * moving;
    b.shinR!.rotation.x = 0.04 + Math.max(0, -Math.cos(phase)) * 1.15 * moving;

    for (let i = 1; i <= 4; i++) {
      const lag = i * 0.75;
      b[`tail${i}`]!.rotation.set(Math.sin(time * 1.6 - lag) * 0.07 + pose.lean * 0.12, Math.sin(time * (1.9 + moving * 5) - lag) * (0.12 + 0.05 * i), 0);
    }
    b.scarf!.rotation.set(-0.15 * moving - pose.lean * 0.5 + Math.sin(time * 3) * 0.03, 0, Math.sin(phase) * 0.12 * moving);

    // now and then an ear flicks and the eyes blink
    const flick = (off: number) => Math.max(0, Math.sin(time * 0.9 + off) - 0.985) * 66 * Math.sin(time * 34) * 0.2;
    b.earL!.rotation.z = -0.12 * moving + flick(0);
    b.earR!.rotation.z = 0.12 * moving + flick(2.1);
    const bt = (time + 1.3) % 3.4;
    const lid = flash > 0 || pose.armL > 1 ? 0.12 : bt < 0.16 ? Math.max(0.08, Math.abs(bt - 0.08) / 0.08) : 1;
    b.eyeL!.scale.y = b.eyeR!.scale.y = lid;
  }

  /** Trail behind a dash; call after update(). */
  showGhosts(dx: number, dz: number, spacing = 0.45): void {
    this.ghosts.forEach((g, i) => {
      g.visible = this.ready && this.group.visible;
      g.position.set(dx * (i + 1) * spacing, 0, dz * (i + 1) * spacing);
    });
  }

  hide(): void {
    this.group.visible = false;
    for (const g of this.ghosts) g.visible = false;
  }

  dispose(): void {
    this.dead = true;
    this.group.removeFromParent();
    for (const g of this.ghosts) {
      g.removeFromParent();
      (g.material as THREE.Material).dispose();
    }
    for (const m of this.mats) m.dispose();
    this.furGeo?.dispose();
    this.shellGeo?.dispose();
    this.env?.dispose();
  }
}
