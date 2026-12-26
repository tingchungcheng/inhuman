import * as THREE from "three";
import { WEAPON_BY_ID } from "../content/weapons";
import { MAP_HALF } from "../simulation/mapgen";
import { effectiveParams } from "../simulation/weapons";
import type { Enemy, VisualEffect, World } from "../simulation/types";
import { PORTAL_OPENS } from "../simulation/director";
import { FIXED_DT } from "../simulation/world";
import { SpritePool, textMaterial, type TextMaterial } from "./textSprites";
import { MeshPool } from "./meshPool";
import { uploadInstances } from "./tiles";
import { QUALITY, ease, type Quality, type QualityLook } from "./quality";
import { lookOf } from "../content/biomes";
import { buildCity, grassUniforms, type CityVisual } from "./city";
import { CHEST } from "../simulation/entities";
import { Ground, heightAt, kindAt, type Terrain } from "../simulation/terrain";

/** Visible floor: the ground, or the water surface over a river bed. */
function surfaceAt(t: Terrain, x: number, z: number): number {
  const h = heightAt(t, x, z);
  return kindAt(t, x, z) === Ground.Water ? h + 0.42 : h;
}
import { CharacterBatch, ELITE_CROWN, ENEMY_MODELS, GlowBatch, PICKUP_MODELS, PLAYER_MODEL, restPose, type Model, type Pose } from "./characters";
import { Particles } from "./particles";
import { getLang } from "../../i18n/lang";
import { areaName } from "../../i18n/mapText";
import { enemyColor } from "../../i18n/content";
import { getTheme } from "../content/theme";
import { getPlayerAvatar } from "./avatar";
import { MEMES } from "../simulation/red";
import { shieldUp } from "../simulation/gear";
import { bodyScale } from "../simulation/stats";
import { AnimSpritePool, mobStripUrl, redStripUrl } from "./weaponSprites";
import { CAT_PLAYER_MODEL, RAT_MODEL } from "./catModels";
import { CAT_ENEMY_MODELS } from "./enemyModels";
const KL_MODELS: Record<string, Model> = { ...ENEMY_MODELS, mosquito: RAT_MODEL };
import { PixelPipeline } from "./pixelPipeline";
import { EventStage } from "./eventStage";
import { CAMERA_PITCH, CAMERA_YAW } from "./view";
import { buildAmbience, type Ambience } from "./ambience";
import { SkyBackdrop } from "./skyBackdrop";
import { sceneShot } from "../sceneShot";
import { GOD_LAND, GOD_SKY } from "../descent";
import { filmTime, NUKE_TIME, nukeRadius, SHIBA_RANGE } from "../simulation/red";
import { drawGodFilm, drawNuke, godCam, nukeCam } from "./catGod";
import { copyWeapon } from "../simulation/bosses/copies";
import { BIND_ON, MORPH_ON, bondOf, sceneBoss } from "../simulation/bossScenes";
import { bondParts, drawBossShot, drawBurst, drawHazard, drawNeedle, drawNumb, dressBoss, poseBoss, type FxKit } from "./bossFx";
import { SHOT_LAND, SHOT_TOTAL, shotCloseness, shotDrop, shotFocus, type BossShot } from "../bossShot";

export type RenderMode = "pixel" | "3d";

/** Full 3D looks through a real lens, so near things are bigger and walls converge. Height and angle are the same as in pixel mode. */
const FOV_3D = 30;
/** Below this many css pixels on the short side it is a phone. */
const SMALL_SCREEN = 600;
/** Camera: three-quarter view, the same angles in both modes (view.ts), orthographic in pixel mode. Yaw turns the city so two facades show. */
const CAM_DIST = 60;
const VIEW_H = 13; // world units visible vertically
/** A tall phone screen would only show a sliver of street: zoom out until this much width fits, within reason. */
const MIN_VIEW_W = 9;
const MAX_VIEW_H = 19;
/** Bosses are this much bigger than their model. */
const BOSS_SCALE = 2.3;
const NEAR = 1;
const FAR = 260;
const SHADOW_EXTENT = 24;
/** The sun stands this far away, beyond the tallest landmark, so their shadows reach the streets. */
const SUN_DISTANCE = 130;
/** The opening view of a stage: low, wide, slowly panning along the skyline. */
const VISTA = { pitch: (9 * Math.PI) / 180, view: 58, y: 17, pan: 22 };
/** Height of the open portal's ring. */
const PORTAL_TALL = 3.1;
/** The close-up of a boss: from low in front of it. Everything more than `front` in front of it is cut away, so no tree or wall hides it (an upright phone sees more of the floor, so more must stay). */
const CLOSE = { pitch: (15 * Math.PI) / 180, front: 3.5, frontUpright: 4.8, clear: 5.5, crowd: 2.4 };
/** Cat stage: fast weapons fire a small picture, and the weapon's GIF cat pops up next to the player instead. */
const SMALL_SHOT: Record<string, string> = { chalk: "{fish}", goodmorning: "{camera}", lottery: "{milk}", slipper: "{mouse}", walao: "{can}" };
const POPUP_WEAPONS = ["chalk", "goodmorning", "lottery", "slipper", "rotan", "aircond", "horn", "walao", "nurse"];
const POPUP_TIME = 0.8;
/** Minimum seconds between pop-ups of the same weapon, so rapid fire doesn't spam the screen. */
const POPUP_GAP: Record<string, number> = { chalk: 2.6, goodmorning: 2.2, lottery: 2.2, slipper: 2.2, rotan: 2.2, walao: 2 };
/** Slow piercing weapons where the GIF itself is the projectile, drawn big. */
const BIG_SHOT: Record<string, number> = { karaoke: 2, hanger: 1.6 };
const BURST_TIME = 0.85;
const FLAT = -Math.PI / 2;
/** Between playing and the vista, eased. */
const easeTo = (play: THREE.Vector3, vista: THREE.Vector3, k: number) => (k <= 0 ? play : play.clone().lerp(vista, k * k * (3 - 2 * k)));
const camDir = (pitch: number, yaw = CAMERA_YAW) => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
/** From the player towards the camera, while playing. */
const PLAY_DIR = camDir(CAMERA_PITCH);
/** Far enough that the lens shows VIEW_H world units at the player, same as the pixel view. */
const CAM_DIST_3D = VIEW_H / 2 / Math.tan((FOV_3D * Math.PI) / 360);
/** Sun from the upper left of the screen: lit roofs, mid fronts, darker sides. */
const SUN_OFFSET = new THREE.Vector3(-16, 30, 9);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const angleLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

interface Track {
  facing: number;
  phase: number;
  lastX: number;
  lastZ: number;
  y: number;
  flashT: number;
  model: Model;
  scale: number;
  seen: number;
}

/** Ray (origin o, direction d) vs axis-aligned box: does it hit at t > 0? */
function rayHitsBox(o: THREE.Vector3, d: THREE.Vector3, min: THREE.Vector3, max: THREE.Vector3): boolean {
  let t0 = 0;
  let t1 = Infinity;
  for (const k of ["x", "y", "z"] as const) {
    const inv = 1 / d[k];
    let a = (min[k] - o[k]) * inv;
    let b = (max[k] - o[k]) * inv;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t1 < t0) return false;
  }
  return true;
}

/** A close-up: what is in the middle of it, how much of the world it shows, and from where. */
interface CloseUp {
  at: THREE.Vector3;
  subject: THREE.Vector3;
  view: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** Everything more than this in front of the subject is cut away. */
  front: number;
}

/** How far a model stretches from its middle, seen from above. */
const reachOf = (m: Model) => Math.max(...m.parts.map((p) => Math.hypot(m.joints[p.role][0] + p.p[0], m.joints[p.role][2] + p.p[2]) + Math.min(p.s[0], p.s[2]) / 2));

function modelColors(m: Model): string[] {
  return m.parts.filter((p) => p.s[0] * p.s[1] * p.s[2] > 0.004).map((p) => p.c);
}

/** The bands of the rocket Shiba's rainbow, outside first (also in scripts/shiba_sprites.py). */
const RAINBOW = ["#ff4d5e", "#ff9b42", "#ffd23f", "#5ccf6a", "#4aa8ff", "#b388ff"];

/**
 * Three.js presentation adapter. Reads the simulation's world state and never
 * writes to it. Pixel 2.5D renders the 3D scene into a low-resolution target
 * and upscales it with nearest-neighbour filtering; Full 3D renders at native
 * resolution through a perspective lens.
 */
export class GameRenderer {
  mode: RenderMode;
  pixelScale: number;
  renderer!: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private labelScene = new THREE.Scene();
  private ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, NEAR, FAR);
  private lens = new THREE.PerspectiveCamera(FOV_3D, 1, NEAR, FAR);
  private waterGlow = "#000000";
  private fog = new THREE.Fog("#a9c4dc", 70, 140);
  get camera(): THREE.OrthographicCamera | THREE.PerspectiveCamera {
    return this.mode === "3d" ? this.lens : this.ortho;
  }
  private container: HTMLElement;
  private width = 1;
  private height = 1;
  private hemi = new THREE.HemisphereLight("#d6e6ff", "#7a6a58", 1.35);
  private sun: THREE.DirectionalLight;
  private pipeline = new PixelPipeline();

  private staticGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private chars: CharacterBatch;
  private glow: GlowBatch;
  private debris: GlowBatch;
  private particles: Particles;
  private sprites: SpritePool;
  private overlaySprites: SpritePool;
  private flatPool: MeshPool;
  private ringPool: MeshPool;
  private boxPool: MeshPool;
  private shadows: THREE.InstancedMesh;
  private gems: THREE.InstancedMesh;
  private arcGeoms = new Map<number, THREE.BufferGeometry>();
  private circleGeom = new THREE.CircleGeometry(1, 28);
  private ringGeom = new THREE.RingGeometry(0.86, 1, 40);
  private planeGeom = new THREE.PlaneGeometry(1, 1);
  private boxGeom = new THREE.BoxGeometry(1, 1, 1);
  private events: EventStage;
  private city: CityVisual | null = null;
  private ambience: Ambience | null = null;
  private sky: SkyBackdrop | null = null;
  /** 1 = looking at the skyline (before a level starts, and once it is cleared), 0 = playing. */
  private vista = 0;
  /** How far the hero stands from the middle of the screen, to the right and up, as shares of the screen. */
  private aside = { x: 0, y: 0 };
  private asideTo = { x: 0, y: 0 };
  private playerY = 0;
  /** Height the camera follows: the floor under the player, so jumps don't shake the view. */
  private floorY = 0;
  private jumpsSeen = 0;
  private wasGrounded = true;
  private builtFor: World | null = null;
  /** Asked to look at the skyline although the level is on (the start from the menu). */
  private lookUp = false;
  private builtLang = getLang();
  private weaponSprites: AnimSpritePool;
  private mobSprites: AnimSpritePool;
  private redSprites: AnimSpritePool;
  /** Exploding shots seen last frame, to play a GIF burst where they land. */
  private burstTrack = new Map<number, { w: string; x: number; y: number; z: number; frame: number }>();
  private bursts: { w: string; x: number; y: number; z: number; t0: number }[] = [];
  private burstFrame = 0;
  private popShown = new Map<string, { start: number; cast: number }>();
  private playerModel(): Model {
    return getPlayerAvatar() ?? (getTheme() === "cat" ? CAT_PLAYER_MODEL : PLAYER_MODEL);
  }
  private tmpMatrix = new THREE.Matrix4();
  private tmpColor = new THREE.Color();
  private camTarget = new THREE.Vector3();
  private tracks = new Map<number, Track>();
  private player: Track = { facing: 0, phase: 0, lastX: 0, lastZ: 0, y: 0, flashT: 0, model: PLAYER_MODEL, scale: 1.05, seen: 0 };
  private stepDist = 0;
  private sunDir = SUN_OFFSET.clone().normalize();
  private wasVista = false;
  /** Where the close-up of this boss is filmed from. */
  private angle: { id: string; yaw: number } = { id: "", yaw: CAMERA_YAW };
  /** Boss whose landing has been shown. */
  private landed = -1;
  /** World units visible vertically at the current screen shape. */
  private viewH = VIEW_H;
  private seenFx = new WeakSet<VisualEffect>();
  private lastWall = 0;
  private frameNo = 0;
  /** Thirty times a second: time for another puff in a trail. */
  private trail = false;
  private wasDashing = false;

  private look: QualityLook;

  constructor(container: HTMLElement, mode: RenderMode, pixelScale = 2, quality: Quality = "high") {
    this.look = QUALITY[quality];
    this.container = container;
    this.mode = mode;
    this.pixelScale = pixelScale;
    // Bright tropical afternoon, warm sun, cool sky bounce.
    this.scene.background = new THREE.Color("#8fb8d8");
    this.scene.fog = this.fog;

    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#fff0d2", 3.1);
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.025;
    const sc = this.sun.shadow.camera;
    sc.left = -SHADOW_EXTENT;
    sc.right = SHADOW_EXTENT;
    sc.top = SHADOW_EXTENT;
    sc.bottom = -SHADOW_EXTENT;
    sc.near = 1;
    sc.far = 260;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.scene.add(this.staticGroup);
    this.scene.add(this.dynamicGroup);

    this.chars = new CharacterBatch(this.dynamicGroup);
    this.glow = new GlowBatch(this.dynamicGroup, 5000, false);
    this.debris = new GlowBatch(this.dynamicGroup, 3000, true);
    this.particles = new Particles((x, z, y) => this.groundY(x, z, y));

    this.events = new EventStage(this.dynamicGroup);
    this.flatPool = new MeshPool(this.dynamicGroup, this.circleGeom, 2);
    this.ringPool = new MeshPool(this.dynamicGroup, this.ringGeom, 3);
    this.boxPool = new MeshPool(this.dynamicGroup, this.boxGeom, 4);
    this.sprites = new SpritePool(this.dynamicGroup, 10);
    // Labels and damage numbers render in a second pass at native resolution so text stays crisp.
    this.overlaySprites = new SpritePool(this.labelScene, 20);
    this.weaponSprites = new AnimSpritePool(this.scene);
    this.mobSprites = new AnimSpritePool(this.scene, mobStripUrl, () => 1);
    this.redSprites = new AnimSpritePool(this.scene, redStripUrl, () => 1);

    // Soft contact shadows: a radial gradient blob under every character.
    const blob = document.createElement("canvas");
    blob.width = blob.height = 32;
    const bctx = blob.getContext("2d");
    if (!bctx) throw new Error("2D canvas unavailable");
    const grad = bctx.createRadialGradient(16, 16, 2, 16, 16, 16);
    grad.addColorStop(0, "rgba(0,0,0,0.55)");
    grad.addColorStop(0.6, "rgba(0,0,0,0.3)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, 32, 32);
    const blobTex = new THREE.CanvasTexture(blob);
    this.shadows = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }),
      1200,
    );
    this.shadows.renderOrder = 1;
    this.shadows.frustumCulled = false;
    this.dynamicGroup.add(this.shadows);

    this.gems = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
      400,
    );
    this.gems.frustumCulled = false;
    this.dynamicGroup.add(this.gems);

    this.createRenderer();
  }

  private world: World | null = null;
  /** The ground, or the top of whatever stands on it when y is up there. */
  private groundY(x: number, z: number, y?: number): number {
    if (!this.world) return 0;
    const g = surfaceAt(this.world.terrain, x, z);
    return y === undefined ? g : Math.max(g, this.world.solids.topUnder(x, z, 0.02, y + 0.15));
  }

  /** The way to the next level: a ring of blocks facing the camera, with a swirl inside. */
  private drawPortal(gate: NonNullable<World["portal"]>, time: number, wall: number, yaw: number): void {
    const open = Math.min(1, (time - gate.at) / PORTAL_OPENS);
    const size = open * open * (3 - 2 * open);
    const y = this.groundY(gate.x, gate.z);
    // the ring stands across the line of sight
    const sx = Math.cos(yaw);
    const sz = -Math.sin(yaw);
    const R = 1.35 * size;
    const mid = y + 0.25 + R;
    const block = (r: number, a: number, s: number, color: string, glow: number) =>
      this.glow.box(gate.x + sx * Math.cos(a) * r, mid + Math.sin(a) * r, gate.z + sz * Math.cos(a) * r, s, s, s, color, yaw, 0, a, glow);
    for (let i = 0; i < 22; i++) block(R, (i / 22) * Math.PI * 2 + wall * 0.5, 0.3, i % 2 ? "#a974ff" : "#7a45d6", 1.1);
    for (let arm = 0; arm < 4; arm++)
      for (let i = 1; i < 9; i++) block((R * i) / 9.5, (arm / 4) * Math.PI * 2 - wall * 2.4 + i * 0.32, 0.12 + i * 0.022, i % 2 ? "#62e2f5" : "#e6d4ff", 1.2);
    const pad = this.ringPool.draw("#a974ff", 0.7 * size);
    pad.scale.setScalar(1.3 + Math.sin(wall * 3) * 0.08);
    pad.position.set(gate.x, y + 0.07, gate.z);
    pad.rotation.set(-Math.PI / 2, 0, 0);
  }

  // ------------------------------------------------------------ lifecycle

  private createRenderer(): void {
    const aa = this.mode === "3d" && this.look.antialias;
    this.renderer = new THREE.WebGLRenderer({ antialias: aa, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.applyShadows();
    const canvas = this.renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.imageRendering = this.mode === "pixel" ? "pixelated" : "auto";
    this.container.prepend(canvas);
    this.applySize();
  }

  /** Switching modes recreates the WebGL context but keeps the scene and simulation untouched. */
  setMode(mode: RenderMode, pixelScale = this.pixelScale, quality?: Quality): void {
    const look = quality ? QUALITY[quality] : this.look;
    if (mode === this.mode && pixelScale === this.pixelScale && look === this.look) return;
    // smooth edges can only be chosen when the WebGL context is made
    const recreate = mode !== this.mode || (mode === "3d" && look.antialias !== this.look.antialias);
    this.mode = mode;
    this.pixelScale = pixelScale;
    this.look = look;
    if (recreate) {
      this.dropRenderer();
      this.createRenderer();
    } else {
      this.applyShadows();
      this.applySize();
    }
    this.applyDetail();
  }

  /** Browsers keep only a few WebGL contexts, and forget old ones late: hand it back at once. */
  private dropRenderer(): void {
    this.renderer.domElement.remove();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private applyShadows(): void {
    const size = this.look.shadowMap;
    const shadow = this.sun.shadow;
    this.sun.castShadow = size > 0;
    if (size === 0 || shadow.mapSize.x !== size) {
      shadow.map?.dispose();
      shadow.map = null;
    }
    if (size > 0) shadow.mapSize.set(size, size);
  }

  /** Grass and sunbeams, as much as the quality setting asks for. */
  private applyDetail(): void {
    this.staticGroup.traverse((o) => {
      if (o.userData.shaft) o.visible = this.look.shafts;
      if (typeof o.userData.grass !== "number") return;
      const n = Math.round(o.userData.grass * this.look.grass);
      (o as THREE.InstancedMesh).count = n;
      o.visible = n > 0;
    });
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.applySize();
  }

  /** Makes room for something that covers part of the screen, like the main menu. */
  setAside(to: { x: number; y: number }, atOnce = false): void {
    this.asideTo = to;
    if (atOnce) this.aside = { ...to };
  }

  /** The camera leaves the hero for the view over the city, or may come back down. */
  showSkyline(on: boolean): void {
    this.lookUp = on;
  }

  /** The camera has arrived at the view over the city. */
  get atSkyline(): boolean {
    return this.vista >= 1;
  }

  /** `world` goes on where `old` was, on the same map: nothing is built again, the old mobs go up in dust. */
  takeOver(world: World, old: World): void {
    if (this.builtFor !== old) return;
    this.builtFor = world;
    this.jumpsSeen = world.player.jumps;
    for (const e of old.enemies) this.particles.dust(e.x, e.z, 7, 0.7, undefined, e.y);
    this.tracks.clear();
    this.burstTrack.clear();
    this.popShown.clear();
  }

  private get lensDist(): number {
    return (CAM_DIST_3D * this.viewH) / VIEW_H;
  }

  private setOrtho(h: number): void {
    const aspect = this.width / this.height;
    this.ortho.left = (-h * aspect) / 2;
    this.ortho.right = (h * aspect) / 2;
    this.ortho.top = h / 2;
    this.ortho.bottom = -h / 2;
    this.ortho.updateProjectionMatrix();
  }

  /** Slides along the two far edges of the map, where the landmarks stand. */
  private vistaTarget(wall: number): THREE.Vector3 {
    const side = Math.sin(wall * 0.16) * VISTA.pan;
    return new THREE.Vector3(-18 + side * Math.cos(CAMERA_YAW), VISTA.y, -21 - side * Math.sin(CAMERA_YAW));
  }

  private setShadowExtent(r: number): void {
    const sc = this.sun.shadow.camera;
    if (sc.right === r) return;
    sc.left = sc.bottom = -r;
    sc.right = sc.top = r;
    sc.updateProjectionMatrix();
  }

  /** The evening sun wanders with the time of the level; elsewhere it stands still. */
  private lightAt(world: World): void {
    const look = lookOf(world.terrain.biome);
    const keys = world.mode === "stage" ? look.evening : undefined;
    if (!keys) {
      this.sunDir.copy(SUN_OFFSET).normalize();
      return;
    }
    const t = world.time;
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1]!.at) i++;
    const [a, b] = [keys[i]!, keys[i + 1]!];
    const k = Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at)));
    const az = (lerp(a.from, b.from, k) * Math.PI) / 180;
    const up = (lerp(a.height, b.height, k) * Math.PI) / 180;
    this.sunDir.set(Math.cos(az) * Math.cos(up), Math.sin(up), Math.sin(az) * Math.cos(up));
    const mix = (into: THREE.Color, x: string, y: string) => into.set(x).lerp(this.tmpColor.set(y), k);
    mix(this.sun.color, a.sun[0], b.sun[0]);
    this.sun.intensity = lerp(a.sun[1], b.sun[1], k);
    mix(this.hemi.color, a.hemi[0], b.hemi[0]);
    mix(this.hemi.groundColor, a.hemi[1], b.hemi[1]);
    this.hemi.intensity = lerp(a.hemi[2], b.hemi[2], k);
    mix(this.fog.color, a.fog, b.fog);
    mix(this.scene.background as THREE.Color, a.fog, b.fog);
  }

  /** Moves the near plane; the outline pass reads depth relative to both planes. */
  private setNear(near: number): void {
    const cam = this.camera;
    if (cam.near === near) return;
    cam.near = near;
    cam.updateProjectionMatrix();
    this.pipeline.setDepthRange(FAR - near);
  }

  /** What the camera looks at in the close-up of a boss (or of the portal it left), and how much of the world it sees. */
  private closeUp(world: World, shot: BossShot): CloseUp | null {
    const e = world.enemies.find((x) => x.id === shot.id);
    const gate = shot.id === null ? world.portal : null;
    if (!e && !gate) return null;
    const star = e ?? { ...gate!, y: this.groundY(gate!.x, gate!.z) };
    const tall = e ? (this.modelOf(e).height + 0.25) * BOSS_SCALE : PORTAL_TALL;
    const aspect = this.width / this.height;
    const focus = shotFocus(this.width, this.height);
    // a slow push in, with a kick when the boss lands
    const since = shot.t - SHOT_LAND;
    const push = 1.08 - 0.14 * Math.min(1, Math.max(0, since / (SHOT_TOTAL - SHOT_LAND))) - (since > 0 ? 0.12 * Math.exp(-since * 7) : 0);
    // the long ones need more room, or their nose ends up behind the text
    const wide = e ? Math.max(tall, reachOf(this.modelOf(e)) * BOSS_SCALE * 1.8) : tall;
    const view = Math.max(tall * 1.75, focus.upright ? (Math.max(tall * 1.5, wide)) / aspect : wide / (0.46 * aspect)) * push;
    // on an upright phone the floor sinks into the dark; elsewhere it has to reach the lower bar
    const front = focus.upright ? CLOSE.frontUpright : Math.max(CLOSE.front, (view * (0.9 - focus.y) - tall / 2) / Math.sin(CLOSE.pitch));
    const boss = new THREE.Vector3(star.x, star.y + tall * 0.5, star.z);
    if (this.angle.id !== `in${shot.id}`) this.angle = { id: `in${shot.id}`, yaw: this.clearYaw(world, boss, tall) };
    const yaw = this.angle.yaw - 0.14 + (shot.t / SHOT_TOTAL) * 0.24;
    // shift the view so the boss stands at the focus instead of the middle
    const side = (0.5 - focus.x) * view * aspect;
    const at = new THREE.Vector3(boss.x + Math.cos(yaw) * side, boss.y + (focus.y - 0.5) * view, boss.z - Math.sin(yaw) * side);
    return { at, subject: boss, view, yaw, front, pitch: CLOSE.pitch, roll: 0 };
  }

  /** The camera of a boss moment (sceneShot.ts), fitted to who is in the picture. */
  /** The camera of the Cat God's film (catGod.ts). It lands behind the player, seen from here. */
  private godUp(world: World, t: number): (CloseUp & { k: number; shake: number }) | null {
    const p = world.player;
    const you = new THREE.Vector3(p.x, p.y + 0.8, p.z);
    const id = `god${world.screenFx.filter((f) => f.kind === "red").at(-1)?.id}`;
    if (this.god?.id !== id) {
      const yaw = this.clearYaw(world, you, 6);
      this.angle = { id, yaw };
      const [x, z] = [p.x - Math.sin(yaw) * 4.2, p.z - Math.cos(yaw) * 4.2];
      this.god = { id, spot: new THREE.Vector3(x, surfaceAt(world.terrain, x, z), z), landed: false };
    }
    const c = godCam(t, this.god.spot, you, this.width / this.height);
    return { at: c.subject, subject: c.subject, view: c.view, yaw: this.angle.yaw + c.turn, pitch: c.pitch, roll: c.roll, front: t < GOD_SKY ? 5 : 9, k: c.k, shake: c.shake };
  }

  /** The camera of its blast, from the game's own angle. */
  private nukeUp(world: World): (CloseUp & { k: number; shake: number }) | null {
    const n = world.red?.nuke;
    if (!n || world.phase === "scene") return null;
    const p = world.player;
    const c = nukeCam(n.t, new THREE.Vector3(p.x, this.playerY, p.z), CAMERA_YAW, this.viewH, CAMERA_PITCH);
    // nothing in front may be cut away: the player is still in the fight
    return { at: c.subject, subject: c.subject, view: c.view, yaw: CAMERA_YAW, pitch: c.pitch, roll: 0, front: 60, k: c.k, shake: c.shake };
  }

  private sceneUp(world: World): (CloseUp & { k: number }) | null {
    const s = world.scene;
    const e = sceneBoss(world);
    if (!s || !e || world.phase !== "scene") return null;
    const shot = sceneShot(s, this.width, this.height);
    const aspect = this.width / this.height;
    const p = world.player;
    const you = 1.55 * bodyScale(world);
    const bossTall = (this.modelOf(e).height + 0.25) * BOSS_SCALE;
    const reach = reachOf(this.modelOf(e)) * BOSS_SCALE;
    const tall = shot.on === "player" ? you : bossTall;
    const subject = shot.on === "player" ? new THREE.Vector3(p.x, p.y + you * 0.55, p.z) : new THREE.Vector3(e.x, e.y + bossTall * 0.5, e.z);
    let view: number;
    if (shot.on === "both") {
      subject.set((e.x + p.x) / 2, Math.max(e.y, p.y) + bossTall * 0.42, (e.z + p.z) / 2);
      view = Math.max(bossTall * 2.2, (Math.hypot(e.x - p.x, e.z - p.z) + reach + 1.4) / (0.85 * aspect));
    } else if (shot.on === "player") view = Math.max(you * 2.6, 2.6 / aspect);
    else {
      const wide = Math.max(tall, reach * 1.8);
      view = Math.max(tall * 1.95, shot.focus.upright ? Math.max(tall * 1.5, wide) / aspect : wide / ((shot.focus.x < 0.4 ? 0.46 : 0.7) * aspect));
    }
    view *= shot.zoom;
    const id = `${s.id}${shot.on}`;
    if (this.angle.id !== id) {
      // both in the picture: from the side, so neither hides the other
      const side = Math.atan2(e.z - p.z, -(e.x - p.x));
      const yaws = shot.on === "both" ? [0, 0.3, -0.3].flatMap((t) => [side + t, side + Math.PI + t]).sort((a, b) => Math.cos(b - CAMERA_YAW) - Math.cos(a - CAMERA_YAW)) : undefined;
      this.angle = { id, yaw: this.clearYaw(world, subject, tall, yaws) };
    }
    const yaw = this.angle.yaw + shot.turn;
    const front = Math.max(shot.on === "player" ? 2.2 : CLOSE.front, (view * (0.9 - shot.focus.y) - tall / 2) / Math.sin(shot.pitch));
    const side = (0.5 - shot.focus.x) * view * aspect;
    const at = new THREE.Vector3(subject.x + Math.cos(yaw) * side, subject.y + (shot.focus.y - 0.5) * view, subject.z - Math.sin(yaw) * side);
    return { at, subject, view, yaw, pitch: shot.pitch, roll: shot.roll, front, k: shot.k };
  }

  /** Where a point of the world is on the screen, in css pixels. */
  onScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  /** Where the player's chest is on the screen, in css pixels. */
  playerOnScreen(): { x: number; y: number } {
    return this.onScreen(this.player.lastX, this.playerY + 0.7, this.player.lastZ);
  }

  /** The side with the fewest lamps, cars and trees in front of the boss; the usual one if it is as good. */
  private clearYaw(world: World, boss: THREE.Vector3, tall: number, yaws = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1].map((t) => CAMERA_YAW + t)): number {
    const lo = new THREE.Vector3();
    const hi = new THREE.Vector3();
    const near = world.solids.list.filter((s) => Math.hypot(s.x - boss.x, s.z - boss.z) < CLOSE.front + 1 + Math.max(s.hw, s.hd));
    let best = yaws[0]!;
    let least = Infinity;
    for (const yaw of yaws) {
      const dir = camDir(CLOSE.pitch, yaw);
      let hits = 0;
      for (const side of [-1.5, -0.75, 0, 0.75, 1.5]) for (const up of [-0.35, 0, 0.35]) {
        const from = new THREE.Vector3(boss.x + Math.cos(yaw) * side, boss.y + up * tall, boss.z - Math.sin(yaw) * side);
        // things as low as a kerb don't matter
        if (near.some((s) => s.y1 > boss.y - tall * 0.35 && rayHitsBox(from, dir, lo.set(s.x - s.hw, s.y0, s.z - s.hd), hi.set(s.x + s.hw, s.y1, s.z + s.hd)))) hits++;
      }
      if (hits < least) {
        least = hits;
        best = yaw;
      }
    }
    return best;
  }

  private modelOf(e: Enemy): Model {
    if (e.form === "copy") return this.playerModel();
    if (e.form === "car") return CAT_ENEMY_MODELS.b_croc_car!;
    const models = getTheme() === "cat" ? CAT_ENEMY_MODELS : KL_MODELS;
    return models[e.def.id] ?? models.basic!;
  }

  private applySize(): void {
    const aspect = this.width / this.height;
    this.viewH = Math.min(MAX_VIEW_H, Math.max(VIEW_H, MIN_VIEW_W / aspect));
    this.setOrtho(this.viewH);
    // the lens stands closer than the pixel camera, so the haze starts closer too
    const lens = this.mode === "3d";
    this.fog.near = lens ? this.lensDist + 12 : 70;
    this.fog.far = lens ? this.lensDist + 75 : 140;
    this.lens.aspect = aspect;
    this.lens.updateProjectionMatrix();
    if (this.mode === "pixel") {
      // phones: count the blocks in real screen pixels, or a small screen turns to mush
      const small = Math.min(this.width, this.height) < SMALL_SCREEN;
      const dpr = small ? Math.max(1, window.devicePixelRatio || 1) : 1;
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(this.width, this.height, false);
      this.pipeline.setSize(Math.floor(this.width * dpr), Math.floor(this.height * dpr), Math.max(1, Math.round((this.pixelScale * dpr) / (small ? 2 : 1))), FAR - NEAR);
    } else {
      this.renderer.setPixelRatio(Math.min(this.look.maxPixelRatio, window.devicePixelRatio || 1));
      this.renderer.setSize(this.width, this.height, false);
    }
  }

  /** Litter box pile: brown voxel swirl under a Gintama-style mosaic. */
  private drawPoop(x: number, z: number, seed: number, fade: number, wall: number): void {
    const y = this.groundY(x, z);
    const s = (0.55 + 0.45 * fade) * 1.5;
    const browns = ["#6b4423", "#7a4e2a", "#5a371b"];
    const tiers: [number, number][] = [[0.5, 0.0], [0.36, 0.14], [0.22, 0.27], [0.1, 0.38]];
    tiers.forEach(([w, h], i) => this.debris.box(x, y + 0.07 + h * s, z, w * s, 0.14 * s, w * s, browns[i % 3]!, 0, (seed + i) * 0.7, 0));
    // mosaic: a floating grid of flickering squares, like censored TV
    const n = 5;
    const cell = 0.15 * s;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const k = (i * 7 + j * 13 + seed + Math.floor(wall * 6)) % 5;
        const c = k === 0 ? "#c9a27a" : k === 1 ? "#8a5a32" : k === 2 ? "#e6c9a0" : k === 3 ? "#5a371b" : "#a87a4a";
        const u = (i - (n - 1) / 2) * cell;
        this.glow.box(x + u * Math.cos(CAMERA_YAW) + Math.sin(CAMERA_YAW) * 0.5, y + 0.3 * s + (j - (n - 1) / 2) * cell, z - u * Math.sin(CAMERA_YAW) + Math.cos(CAMERA_YAW) * 0.5, cell * 0.96, cell * 0.96, 0.04, c, CAMERA_YAW, -CAMERA_PITCH * 0.5, 0, 0.9);
      }
    }
  }

  dispose(): void {
    this.ambience?.dispose();
    this.sky?.dispose();
    this.events.dispose();
    this.weaponSprites.dispose();
    this.mobSprites.dispose();
    this.redSprites.dispose();
    this.sun.shadow.map?.dispose();
    this.dropRenderer();
    this.pipeline.dispose();
    this.city?.dispose();
    this.chars.dispose();
    this.glow.dispose();
    this.debris.dispose();
    this.flatPool.dispose();
    this.ringPool.dispose();
    this.boxPool.dispose();
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  // ------------------------------------------------------------ static map

  private buildStatic(world: World): void {
    if (this.city) {
      this.staticGroup.remove(this.city.group);
      this.city.dispose();
    }
    this.staticGroup.clear();
    this.tracks.clear();
    this.particles.clear();
    this.city = buildCity(world, true);
    const look = lookOf(world.terrain.biome);
    (this.scene.background as THREE.Color).set(look.sky);
    this.fog.color.set(look.fog);
    this.waterGlow = look.water.glow;
    this.hemi.color.set(look.hemi[0]);
    this.hemi.groundColor.set(look.hemi[1]);
    this.hemi.intensity = look.hemi[2];
    this.sun.color.set(look.sun[0]);
    this.sun.intensity = look.sun[1];
    this.staticGroup.add(this.city.group);
    this.ambience?.dispose();
    this.ambience = buildAmbience(world);
    if (this.ambience) this.staticGroup.add(this.ambience.group);
    this.sky?.dispose();
    this.sky = world.mode === "stage" ? new SkyBackdrop(look.skyBands, world.terrain.biome === undefined) : null;
    if (this.sky) this.staticGroup.add(this.sky.mesh);

    for (const p of world.terrain.plateaus) {
      const tm = textMaterial(areaName(p.area), { color: "#e0f2fe", bg: "rgba(12,14,28,0.75)", border: "#0ea5e9", size: 48 });
      const sign = new THREE.Sprite(tm.material);
      sign.scale.set(0.6 * tm.aspect, 0.6, 1);
      sign.position.set(p.rect.x, p.height + 2.9, p.rect.z);
      sign.renderOrder = 15;
      this.staticGroup.add(sign);
    }
    this.applyDetail();
  }

  private arcGeometry(arc: number): THREE.BufferGeometry {
    const key = Math.round((arc * 180) / Math.PI);
    let g = this.arcGeoms.get(key);
    if (!g) {
      g = new THREE.RingGeometry(0.25, 1, 24, 1, -arc / 2, arc);
      this.arcGeoms.set(key, g);
    }
    return g;
  }

  // ------------------------------------------------------------ poses

  private walkPose(t: Track, moving: number, wall: number, id: number): Pose {
    const pose = restPose();
    const sw = Math.sin(t.phase);
    pose.legL = -sw * 0.75 * moving;
    pose.legR = sw * 0.75 * moving;
    pose.armL = sw * 0.6 * moving;
    pose.armR = -sw * 0.6 * moving;
    pose.bob = Math.abs(Math.cos(t.phase)) * 0.06 * moving + Math.sin(wall * 2.2 + id) * 0.012 * (1 - moving);
    pose.lean = 0.12 * moving;
    pose.head = Math.sin(wall * 1.3 + id) * 0.05 * (1 - moving);
    return pose;
  }

  /** A boss being introduced: it lands in a crouch, roars with its arms up, then glares. */
  private strikePose(pose: Pose, since: number, wall: number): void {
    if (since < 0) {
      pose.armL = pose.armR = -2.4;
      pose.legL = -0.4;
      pose.legR = 0.4;
      return;
    }
    const step = (from: number, to: number) => {
      const v = Math.min(1, Math.max(0, (since - from) / (to - from)));
      return v * v * (3 - 2 * v);
    };
    const roar = step(0.14, 0.32) * (1 - step(1.5, 1.9));
    const crouch = 1 - step(0.14, 0.32);
    const quake = roar * Math.sin(wall * 70) * 0.05;
    pose.lean = 0.6 * crouch - 0.16 * roar + 0.1 * (1 - roar) * (1 - crouch);
    pose.head = 0.35 * crouch - 0.32 * roar;
    pose.armL = 0.5 * crouch - 2.5 * roar + quake;
    pose.armR = 0.5 * crouch - 2.5 * roar - quake;
    pose.bob = -0.1 * crouch + Math.sin(wall * 3) * 0.015;
    pose.roll = quake * 0.5;
    pose.legL = -0.2;
    pose.legR = 0.2;
  }

  /** The Cat God's film: where it lands. */
  private god: { id: string; spot: THREE.Vector3; landed: boolean } | null = null;

  private fxKit(wall: number): FxKit {
    return { glow: this.glow, solid: this.debris, flat: this.flatPool, ring: this.ringPool, plane: this.planeGeom, particles: this.particles, cats: this.weaponSprites, wall, groundY: (x, z, y) => this.groundY(x, z, y) };
  }

  /** What a boss does with its body while its moment plays. */
  private actScene(pose: Pose, e: Enemy, s: NonNullable<World["scene"]>, wall: number, x: number, z: number): void {
    switch (s.kind) {
      case "talk":
        // looks up from the clipboard, taps the foot while it waits
        pose.armR = -1.15;
        pose.armL = s.step === 1 ? -0.5 - Math.abs(Math.sin(wall * 2)) * 0.5 : -0.4;
        pose.legR = s.step === 1 ? -Math.abs(Math.sin(wall * 9)) * 0.25 : 0;
        pose.head = Math.sin(wall * 2.2) * 0.07;
        if (s.step === 2) pose.lean = s.picked === s.right ? -0.2 : 0.18;
        break;
      case "offer":
        // holds out his hand; the smaller his HP, the bigger the gesture
        pose.armR = -1.5 + Math.sin(wall * 3) * 0.12;
        pose.armL = -0.35;
        pose.head = Math.sin(wall * 1.7) * 0.06;
        if (s.step === 2 && s.picked === 1) {
          pose.armL = pose.armR = -2.7;
          pose.roll = Math.sin(wall * 60) * 0.06;
        }
        if (s.round === 2) pose.lean = 0.35;
        break;
      case "qte": {
        const good = s.hits.at(-1);
        pose.armL = pose.armR = -1.45;
        if (good && s.stepT < 0.3) pose.lean = -0.35 * (1 - s.stepT / 0.3);
        pose.bob = Math.abs(Math.sin(wall * 8 + 1)) * 0.06;
        if (s.step === 0 || s.step === 2) this.strikePose(pose, Math.min(1.4, s.stepT), wall);
        break;
      }
      case "hug":
        pose.armL = pose.armR = s.step < 2 ? -1.6 : -2.6;
        pose.roll = Math.sin(wall * 6) * 0.12;
        break;
      case "bind":
        pose.armL = pose.armR = s.t < 0.75 ? -1.3 : -2.4;
        break;
      case "morph": {
        const on = s.t - MORPH_ON;
        if (on < 0) {
          // parts fly in from everywhere
          pose.roll = Math.sin(wall * 55) * 0.05 * Math.min(1, s.t);
          for (let i = 0; i < 14; i++) {
            const far = Math.max(0, (MORPH_ON - s.t) * 4 - (i % 5) * 0.35);
            const a = i * 2.4 + far;
            this.debris.box(x + Math.cos(a) * (1 + far), e.y + 0.8 + (i % 4) * 0.4 + far * 0.4, z + Math.sin(a) * (1 + far), 0.5, 0.3, 0.4, ["#d63a3a", "#ffffff", "#1b1b1f", "#cbd5e1"][i % 4]!, a + wall * 3, wall * 4);
          }
          if (Math.random() < 0.4) this.particles.sparks(x, e.y + 0.8, z, Math.random() - 0.5, Math.random() - 0.5, "#ffe14d", 4, 7);
        } else {
          pose.bob = Math.abs(Math.sin(wall * 34)) * 0.04;
          pose.head = -0.35 * Math.max(0, 1 - on);
          if (this.landed !== s.id) {
            this.landed = s.id;
            this.particles.explosion(x, z, 2.5, "#ffb02e", e.y);
            this.particles.dust(x, z, 40, 3, undefined, e.y);
          }
        }
        break;
      }
      case "scan":
        break;
    }
  }

  /** The bar of light of a photocopier, going down over the player. */
  private drawScan(px: number, pz: number, t: number): void {
    const u = (t / 1.1) % 1;
    const y = this.playerY + 1.9 - u * 1.9;
    const yaw = this.angle.yaw;
    this.glow.box(px, y, pz, 2.4, 0.06, 2.4, "#7dff9a", yaw, 0, 0, 1.5);
    this.glow.box(px, y + 0.1, pz, 2.1, 0.3, 0.06, "#c9ffd6", yaw, 0, 0, 0.9);
    for (const s of [-1.3, 1.3]) this.debris.box(px + Math.cos(yaw) * s, this.playerY + 1, pz - Math.sin(yaw) * s, 0.12, 2, 0.12, "#cfd6de", yaw);
  }

  // ------------------------------------------------------------ per frame

  /** The catnip cat dances just right of the player on screen. */
  private catnipSpot(px: number, pz: number): { x: number; y: number; z: number } {
    return { x: px + Math.cos(CAMERA_YAW) * 2.6, y: this.playerY + 1.5, z: pz - Math.sin(CAMERA_YAW) * 2.6 };
  }

  /** The stickers that act out the red powers in the world. */
  private drawRed(world: World, px: number, pz: number, wall: number): void {
    const r = world.red;
    if (!r) return;
    // fetch the pictures while the power is only held, so the first release has them
    if (r.id === "shiba") this.redSprites.has("shiba");
    if (r.id === "catnip") for (let i = 0; i < MEMES; i++) this.redSprites.has(`meme${i}`);
    if (r.id === "catnip") this.redSprites.has("scuba");
    if (r.activeT <= 0) return;
    const right = { x: Math.cos(CAMERA_YAW), z: -Math.sin(CAMERA_YAW) };

    if (r.nuke) drawNuke(this.fxKit(wall), r.nuke, nukeRadius(r.nuke.t), NUKE_TIME);

    if (r.id === "shiba") {
      const R = 5.2;
      const y = this.playerY + 1;
      for (const half of [0, Math.PI]) {
        const a = r.angle + half;
        // the cannon: six flat bands side by side, in blocks that hop from side to side
        const wide = 0.52 * Math.min(1, r.activeT / 0.25);
        const [ux, uz] = [Math.cos(a), Math.sin(a)];
        for (let i = 0; i < SHIBA_RANGE / 2; i++) {
          const d = i * 2 + 1.8;
          const hop = ((i + Math.floor(wall * 12)) % 2) * 0.22 - 0.11;
          RAINBOW.forEach((c, k) => {
            const off = (2.5 - k) * wide + hop;
            this.glow.box(px + ux * d - uz * off, this.playerY + 0.5, pz + uz * d + ux * off, 2, 0.2, wide, c, -a, 0, 0, 1.1);
          });
        }
        // rainbow along the path already flown
        for (let i = 1; i <= 16; i++) {
          const b = a - i * 0.085;
          RAINBOW.forEach((c, k) => {
            const rr = R + (2.5 - k) * 0.27;
            const wave = Math.sin(wall * 14 + i * 1.3) * 0.08;
            this.glow.box(px + Math.cos(b) * rr, y + wave, pz + Math.sin(b) * rr, 0.27, 0.12, R * 0.09, c, -b, 0, 0, 1.3 - i * 0.05);
          });
        }
        // flying direction decides which way the dog faces
        const dir = -Math.sin(a) * right.x + Math.cos(a) * right.z;
        this.redSprites.drawFaded("shiba", px + Math.cos(a) * R, y + 0.3, pz + Math.sin(a) * R, 3.4, 1, { flip: dir < 0 });
      }
    }

    if (r.id === "catnip") {
      const at = this.catnipSpot(px, pz);
      const pop = Math.min(1, (6 - r.activeT) / 0.2) * Math.min(1, r.activeT / 0.3);
      const beat = Math.abs(Math.sin(wall * 9));
      this.redSprites.drawFaded("scuba", at.x, at.y + beat * 0.25, at.z, 3 * pop, 1, { sx: 1.08 - beat * 0.12, sy: 0.94 + beat * 0.12 });
    }
  }

  render(world: World, alpha: number, shot: BossShot | null = null): void {
    this.world = world;
    if (this.builtFor !== world || this.builtLang !== getLang()) {
      this.buildStatic(world);
      if (this.builtFor !== world) {
        // a new place shows its skyline first; another language is no reason to look up
        this.vista = world.mode === "stage" ? 1 : 0;
        this.camTarget.set(world.player.x, 0, world.player.z);
      }
      this.builtFor = world;
      this.playerY = this.floorY = world.player.y;
      this.jumpsSeen = world.player.jumps;
      this.builtLang = getLang();
    }
    this.frameNo++;
    this.trail = Math.floor(this.lastWall * 30) !== Math.floor(performance.now() * 0.03);
    const T = world.terrain;
    const gy = (x: number, z: number) => surfaceAt(T, x, z);
    const p = world.player;
    const px = lerp(p.px, p.x, alpha);
    const pz = lerp(p.pz, p.z, alpha);
    const time = world.time;
    const wall = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0, wall - (this.lastWall || wall)));
    this.lastWall = wall;
    const beat = world.phase === "playing" ? world.beat : null;
    const simDt = world.phase === "playing" || world.phase === "scene" ? dt * (beat ? beat.speed : 1) : 0;

    // stairs are smoothed; jumps follow the simulation exactly
    const feet = lerp(p.py, p.y, alpha);
    this.playerY = p.grounded ? this.playerY + (feet - this.playerY) * ease(0.35, dt) : feet;
    this.floorY += ((p.grounded ? p.y : Math.min(p.floorY, p.y)) - this.floorY) * ease(0.2, dt);

    // Camera follow with smoothing, clamped to the arena.
    // on a stage the view reaches over the two far edges, to the skyline
    const reach = world.mode === "stage" ? 5 : 0;
    const tx = Math.max(-MAP_HALF + 8 - reach, Math.min(MAP_HALF - 8, px));
    const tz = Math.max(-MAP_HALF + 6 - reach * 0.6, Math.min(MAP_HALF - 6, pz));
    this.camTarget.x += (tx - this.camTarget.x) * ease(0.12, dt);
    this.camTarget.z += (tz - this.camTarget.z) * ease(0.12, dt);
    this.camTarget.y += (this.floorY * 0.8 - this.camTarget.y) * ease(0.1, dt);
    const film = shot ? null : filmTime(world);
    const god = film !== null ? this.godUp(world, film) : this.nukeUp(world);
    const scene = shot ? null : (god ?? this.sceneUp(world));
    const close = shot ? this.closeUp(world, shot) : scene;
    const k = shot && close ? shotCloseness(shot.t) : (scene?.k ?? 0);
    const sinceLand = shot ? shot.t - SHOT_LAND : -1;
    // the frozen world keeps its shake, so the close-up brings its own
    const shake = shot ? (shot.shake && sinceLand > 0 ? 0.5 * Math.exp(-sinceLand * 5) : 0) : god ? god.shake : world.screenShake * (scene ? 0.12 : 0.2);
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sz = shake ? (Math.random() - 0.5) * shake : 0;
    let ct = close ? this.camTarget.clone().lerp(close.at, k) : easeTo(this.camTarget, this.vistaTarget(wall), this.vista);
    const settle = ease(0.13, dt);
    this.aside.x += (this.asideTo.x - this.aside.x) * settle;
    this.aside.y += (this.asideTo.y - this.aside.y) * settle;
    const beside = !close && Math.abs(this.aside.x) + Math.abs(this.aside.y) > 0.001 ? this.aside : null;
    // a big hit in slow motion: the camera jumps in and drifts back
    const punch = beat ? Math.min(1, (beat.max - beat.t) / 0.08) * Math.min(1, beat.t / (beat.max * 0.5)) : 0;
    if (beat && !close) ct.lerp(new THREE.Vector3(beat.x, ct.y, beat.z), punch * 0.35);
    const showing = world.mode === "stage" && (this.lookUp || (world.time < 0.05 && world.phase !== "playing") || world.phase === "cleared" || world.phase === "victory");
    this.vista = showing ? Math.min(1, this.vista + dt / 1.6) : Math.max(0, this.vista - dt / 0.9);
    const v = this.vista * this.vista * (3 - 2 * this.vista);
    if (this.sky) this.sky.mesh.visible = v > 0 || k > 0;
    const flat3d = this.mode === "3d";
    const CAM_DIR = close ? camDir(lerp(CAMERA_PITCH, close.pitch, k), lerp(CAMERA_YAW, close.yaw, k)) : v > 0 ? camDir(lerp(CAMERA_PITCH, VISTA.pitch, v)) : PLAY_DIR;
    let camDist = flat3d ? this.lensDist : CAM_DIST;
    const viewH = close ? lerp(this.viewH, close.view, k) : lerp(this.viewH, VISTA.view, v) * (1 - punch * 0.3);
    if (beside) {
      const right = -beside.x * viewH * (this.width / this.height);
      const near = (beside.y * viewH) / Math.sin(CAMERA_PITCH);
      const [c, s] = [Math.cos(CAMERA_YAW), Math.sin(CAMERA_YAW)];
      ct = new THREE.Vector3(ct.x + right * c + near * s, ct.y, ct.z - right * s + near * c);
    }
    if (v > 0 || close || punch > 0 || this.wasVista) {
      const h = viewH;
      if (flat3d) camDist = (CAM_DIST_3D * h) / VIEW_H;
      else this.setOrtho(h);
      this.fog.near = lerp(flat3d ? this.lensDist + 12 : 70, camDist + 40, v);
      this.fog.far = lerp(flat3d ? this.lensDist + 75 : 140, camDist + 170, v);
      this.wasVista = v > 0 || !!close || punch > 0;
    }
    this.setNear(Math.max(NEAR, lerp(NEAR, camDist - (close?.front ?? 0), k)));
    this.camera.position.set(ct.x + CAM_DIR.x * camDist + sx, ct.y + CAM_DIR.y * camDist, ct.z + CAM_DIR.z * camDist + sz);
    this.camera.lookAt(ct.x + sx, ct.y, ct.z + sz);
    if (close?.roll) this.camera.rotateZ(close.roll * k);
    if (this.mode === "pixel") {
      // Snap the camera to whole low-res pixels so static voxels never shimmer.
      this.camera.updateMatrixWorld();
      const texel = viewH / this.pipeline.size.y;
      const e = this.camera.matrixWorld.elements;
      const right = new THREE.Vector3(e[0], e[1], e[2]);
      const up = new THREE.Vector3(e[4], e[5], e[6]);
      const pos = this.camera.position;
      const a = pos.dot(right);
      const b = pos.dot(up);
      pos.addScaledVector(right, Math.round(a / texel) * texel - a);
      pos.addScaledVector(up, Math.round(b / texel) * texel - b);
      this.camera.updateMatrixWorld();
    }

    // Sun follows the view; snap to shadow texels to avoid shimmering.
    this.lightAt(world);
    this.setShadowExtent(v > 0.5 ? 70 : SHADOW_EXTENT);
    const texel = (SHADOW_EXTENT * 2) / (this.look.shadowMap || 2048);
    const sxs = Math.round(ct.x / texel) * texel;
    const szs = Math.round(ct.z / texel) * texel;
    this.sun.position.set(sxs + this.sunDir.x * SUN_DISTANCE, this.sunDir.y * SUN_DISTANCE, szs + this.sunDir.z * SUN_DISTANCE);
    this.ambience?.update(wall, ct, world.time - (1 - alpha) * FIXED_DT);
    this.sky?.place(CAM_DIR);
    this.sky?.setPixel(!flat3d);
    this.sun.target.position.set(sxs, 0, szs);

    // Ambient motion
    grassUniforms.uTime.value = wall;
    if (this.city) {
      const tp = this.city.trainPath;
      if (this.city.train && tp) {
        const len = tp.bz - tp.az;
        const u = ((wall * 6) % (len * 2)) / len;
        const k = u <= 1 ? u : 2 - u;
        this.city.train.position.set(tp.ax, tp.y, tp.az + len * k - 5);
      }
      if (this.city.water) this.city.water.material.emissive.set(this.waterGlow).multiplyScalar(1 + Math.sin(wall * 1.5) * 0.15);
    }

    // Buildings between the camera and the player (or the boss being shown) fade out.
    if (this.city) {
      const o = close && k > 0.4 ? close.subject : new THREE.Vector3(px, this.playerY + 0.7, pz);
      const bmin = new THREE.Vector3();
      const bmax = new THREE.Vector3();
      for (const v of this.city.buildings) {
        const r = v.building.rect;
        bmin.set(r.x - r.w / 2 - 0.3, v.building.base, r.z - r.d / 2 - 0.3);
        bmax.set(r.x + r.w / 2 + 0.3, v.building.base + v.building.height + 1.5, r.z + r.d / 2 + 0.3);
        // not while standing on the roof or a ledge of it
        const inside = o.x > bmin.x && o.x < bmax.x && o.z > bmin.z && o.z < bmax.z;
        const occludes = !(inside && this.playerY > v.building.base + 1) && rayHitsBox(o, CAM_DIR, bmin, bmax);
        const target = occludes ? 0.25 : 1;
        const op = v.solid.material.opacity + (target - v.solid.material.opacity) * ease(0.2, dt);
        const clear = op < 0.99;
        if (clear !== v.solid.material.transparent) {
          // solid buildings are drawn front to back, so what they hide costs nothing
          v.solid.material.transparent = v.glow.material.transparent = clear;
          v.solid.material.needsUpdate = v.glow.material.needsUpdate = true;
        }
        v.solid.material.opacity = op;
        v.solid.material.depthWrite = op > 0.95;
        v.glow.material.opacity = op;
        for (const s of v.extras) (s.material as THREE.MeshBasicMaterial).opacity = op;
      }
    }

    this.sprites.begin();
    this.overlaySprites.begin();
    this.weaponSprites.begin(wall);
    this.mobSprites.begin(wall);
    this.redSprites.begin(wall);
    const catSprites = getTheme() === "cat";
    this.flatPool.begin();
    this.ringPool.begin();
    this.boxPool.begin();
    this.chars.begin();
    this.glow.begin();
    this.debris.begin();

    let shadowCount = 0;
    const scaleV = new THREE.Vector3();
    const addShadow = (x: number, z: number, r: number, y?: number) => {
      if (shadowCount >= 1200) return;
      this.tmpMatrix.makeRotationX(FLAT);
      this.tmpMatrix.scale(scaleV.set(r, r, r));
      this.tmpMatrix.setPosition(x, (y ?? gy(x, z)) + 0.03, z);
      this.shadows.setMatrixAt(shadowCount++, this.tmpMatrix);
    };
    const flat = (m: THREE.Mesh, x: number, z: number, lift: number, y?: number) => {
      m.rotation.x = FLAT;
      m.position.set(x, (y ?? gy(x, z)) + lift, z);
    };

    // ---------------------------------------------------------------- player
    {
      const tr = this.player;
      const moved = Math.hypot(px - tr.lastX, pz - tr.lastZ);
      tr.lastX = px;
      tr.lastZ = pz;
      const moving = Math.min(1, moved / Math.max(1e-4, dt) / 3);
      tr.phase += moved * 4.2;
      tr.facing = angleLerp(tr.facing, p.facing, ease(0.25, dt));
      const pose = this.walkPose(tr, moving, wall, 0);
      const act = world.phase === "scene" ? world.scene : null;
      const partner = act && sceneBoss(world);
      let lifted = 0;
      if (act && partner) {
        if (act.kind === "qte" || act.kind === "hug") tr.facing = Math.atan2(partner.z - pz, partner.x - px);
        else tr.facing = angleLerp(tr.facing, Math.atan2(CAM_DIR.z, CAM_DIR.x), k);
        if (act.kind === "qte") {
          // boxing along with the coach
          const u = Math.min(1, act.stepT / 0.25);
          const left = act.hits.length % 2 === 0;
          const good = act.hits.at(-1);
          pose.armL = pose.armR = -1.3;
          if (good && act.stepT < 0.25) pose[left ? "armL" : "armR"] = -1.9 + u * 0.5;
          if (good) pose.twist = (left ? -1 : 1) * 0.5 * (1 - u);
          if (good === false && act.stepT < 0.5) pose.lean = -0.5;
          pose.bob = Math.abs(Math.sin(wall * 8)) * 0.05;
        }
        if (act.kind === "hug" && act.step < 2) {
          lifted = 0.55;
          pose.legL = Math.sin(wall * 16) * 0.8;
          pose.legR = -pose.legL;
          pose.armL = pose.armR = -2.5;
          pose.roll = Math.sin(wall * 22) * 0.15 * act.meter;
        }
        if (act.kind === "talk" || act.kind === "offer" || act.kind === "bind") {
          pose.head = 0.35;
          pose.lean = 0.12;
          pose.armL = pose.armR = 0.05;
        }
        if (act.kind === "scan") pose.armL = pose.armR = -2.6;
      }
      if (film !== null && this.god) {
        // looks up at what is coming
        tr.facing = Math.atan2(this.god.spot.z - pz, this.god.spot.x - px);
        pose.head = film < GOD_LAND ? -0.55 : -0.35;
        pose.lean = film < GOD_LAND ? -0.08 : -0.2 * Math.exp(-(film - GOD_LAND) * 3);
        const landed = film >= GOD_LAND;
        drawGodFilm(this.fxKit(wall), this.chars, film, this.god.spot, new THREE.Vector3(px, this.playerY + 0.8, pz), tr.facing + Math.PI, landed && !this.god.landed);
        this.god.landed = landed;
      }
      // attack: right arm swings from overhead down and forward
      if (p.attackT < 0.24) {
        const k = p.attackT / 0.24;
        pose.armR = lerp(-2.6, -0.4, k);
        pose.armRRoll = lerp(-0.4, 0.3, k);
        pose.twist = lerp(-0.35, 0.25, k);
        pose.lean += 0.12;
      }
      if (p.hurtFlashT > 0) {
        pose.lean = -0.35;
        pose.armL = -0.9;
        pose.armR = -0.9;
      }
      if (!p.grounded) {
        // arms up on the way up, legs tucked, reaching down before landing
        const up = Math.max(-1, Math.min(1, p.vy / 6));
        pose.armL = pose.armR = -1.6 - up * 0.9;
        pose.legL = 0.5 + up * 0.5;
        pose.legR = -0.3 - up * 0.6;
        pose.lean = 0.1 + up * 0.12;
        pose.bob = 0;
      }
      if (p.flung) {
        // head over heels
        pose.flip = -wall * 13;
        pose.armL = pose.armR = -2.4;
        pose.legL = 0.7;
        pose.legR = -0.7;
        pose.lean = 0;
        if (this.trail) this.particles.dust(px, pz, 1, 0.3, "#ffffff", this.playerY);
      }
      if (p.dashT > 0) {
        pose.lean = 0.55;
        pose.armL = 1.1;
        pose.armR = 1.1;
        pose.legL = -0.9;
        pose.legR = 0.6;
      }
      const body = bodyScale(world);
      const blink = p.invulnT > 0 && p.dashT <= 0 && Math.floor(time * 20) % 2 === 0;
      const coming = act?.kind === "bind" ? bondOf(act) : null;
      const on = coming && act!.t >= BIND_ON && !p.bonds.includes(coming) ? [...p.bonds, coming] : p.bonds;
      if (on.includes("wrap")) {
        // arms and legs are in the blanket: it hops
        pose.armL = pose.armR = 0;
        pose.legL = pose.legR = 0;
        if (moving && p.grounded) {
          pose.bob = Math.abs(Math.sin(wall * 11)) * 0.26;
          pose.roll = Math.sin(wall * 11) * 0.1;
        }
      }
      if (on.includes("numb")) {
        pose.roll = (pose.roll ?? 0) + Math.sin(wall * 2.6) * 0.16;
        pose.head = Math.sin(wall * 1.9) * 0.25;
        drawNumb(this.fxKit(wall), px, this.playerY + lifted + 1.75 * body, pz);
      }
      const muddy = p.slowT > 0;
      if (!blink || act || film !== null) this.chars.draw(this.playerModel(), pose, px, this.playerY + lifted, pz, tr.facing, tr.scale * body, p.hurtFlashT > 0 ? 0.7 : 0, muddy ? "#8a7a5a" : undefined, muddy ? 0.35 : 0, bondParts(on));
      if (coming === "numb" && act!.t < BIND_ON + 0.5 && act!.t > BIND_ON - 0.35) drawNeedle(this.fxKit(wall), px, this.playerY + 0.75, pz, Math.cos(this.angle.yaw), -Math.sin(this.angle.yaw), Math.min(1, 1 - (BIND_ON - act!.t) / 0.35));
      const drop = coming && bondParts([coming]);
      if (drop && act!.t < BIND_ON && act!.t > BIND_ON - 0.35) this.chars.draw({ ...this.playerModel(), parts: drop }, pose, px, this.playerY + (BIND_ON - act!.t) * 9, pz, tr.facing, tr.scale * body);
      // the shadow stays below, so you can see where you will land
      const under = p.grounded ? this.playerY : p.floorY;
      addShadow(px, pz, Math.max(0.3, 0.55 - (this.playerY - under) * 0.08), under);
      if (!p.grounded) {
        const mark = this.ringPool.draw("#ffffff", 0.35);
        mark.scale.setScalar(0.42);
        flat(mark, px, pz, 0.05, under);
      }
      if (shieldUp(world)) {
        const bubble = this.ringPool.draw("#62e2f5", 0.75);
        bubble.scale.setScalar(0.8 + Math.sin(wall * 4) * 0.04);
        flat(bubble, px, pz, 0.08, under);
      }
      if (p.jumps !== this.jumpsSeen) this.particles.dust(px, pz, 5, 0.35, "#e8dfcf", p.y);
      this.jumpsSeen = p.jumps;
      if (p.grounded && !this.wasGrounded) this.particles.dust(px, pz, 6, 0.45, "#e8dfcf", p.y);
      this.wasGrounded = p.grounded;
      // dash afterimages and footstep dust
      if (p.dashT > 0) {
        for (let k = 1; k <= 3; k++) {
          this.chars.draw(this.playerModel(), pose, px - p.dashDirX * k * 0.45, this.playerY, pz - p.dashDirZ * k * 0.45, tr.facing, tr.scale * body, 0, "#7dd3fc", 0.75);
        }
        if (this.trail) this.particles.dust(px, pz, 1, 0.3, "#d7e6f5", this.playerY);
      }
      if (p.dashT > 0 && !this.wasDashing) this.particles.dust(px, pz, 6, 0.5, undefined, this.playerY);
      this.wasDashing = p.dashT > 0;
      this.stepDist += moved;
      if (this.stepDist > 0.85 && moving > 0.5 && p.grounded) {
        this.stepDist = 0;
        this.particles.dust(px - Math.cos(p.facing) * 0.2, pz - Math.sin(p.facing) * 0.2, 1, 0.15, undefined, this.playerY);
      }
    }

    // Map events and the "stay here" mission have their own props.
    this.events.update(world, this.mode, wall, {
      px, pz, groundY: gy, shadow: addShadow, glow: this.glow, particles: this.particles, labels: this.overlaySprites, cats: this.weaponSprites,
    });

    // in a close-up the weapons, their cats and shots stay out of the picture
    const quiet = !!scene && k > 0.3;
    const weapons = quiet ? [] : world.weapons;
    // Aura weapons around the player
    for (const w of weapons) {
      const def = WEAPON_BY_ID[w.id];
      if (def?.archetype !== "aura") continue;
      const eff = effectiveParams(world, w, def);
      const fill = this.flatPool.draw(def.color, 0.1 + Math.sin(wall * 5) * 0.03);
      fill.scale.setScalar(eff.area);
      flat(fill, px, pz, 0.06);
      fill.position.y = this.playerY + 0.06;
      const ring = this.ringPool.draw(def.color, 0.55);
      ring.scale.setScalar(eff.area);
      flat(ring, px, pz, 0.07);
      ring.position.y = this.playerY + 0.07;
      ring.rotation.z = wall;
      for (let k = 0; k < 6; k++) {
        const a = wall * 1.5 + (k / 6) * Math.PI * 2;
        this.glow.box(px + Math.cos(a) * eff.area, this.playerY + 0.25 + Math.sin(wall * 4 + k) * 0.08, pz + Math.sin(a) * eff.area, 0.12, 0.12, 0.12, def.color, a, 0.6, 0.4, 1.3);
      }
    }

    // Zones
    for (const z of quiet ? [] : world.zones) {
      const fade = Math.min(1, z.life / 0.4);
      const m = this.flatPool.draw(z.color, 0.32 * fade);
      m.scale.setScalar(z.radius);
      flat(m, z.x, z.z, 0.06);
      if (z.poop) this.drawPoop(z.x, z.z, z.id, fade, wall);
    }

    // Gems
    let gi = 0;
    for (const g of world.gems) {
      if (gi >= 400) break;
      this.tmpMatrix.makeRotationY(wall * 3 + g.id);
      const s = g.value >= 10 ? 1.5 : g.value >= 3 ? 1.15 : 0.85;
      this.tmpMatrix.scale(scaleV.set(s, s * 1.3, s));
      this.tmpMatrix.setPosition(g.x, g.y + 0.3 + Math.sin(wall * 4 + g.id) * 0.06, g.z);
      this.gems.setMatrixAt(gi, this.tmpMatrix);
      this.tmpColor.set(g.value >= 10 ? "#ff4fd8" : g.value >= 3 ? "#4fd1ff" : "#6dff8a");
      this.gems.setColorAt(gi, this.tmpColor);
      gi++;
    }
    uploadInstances(this.gems, gi);

    if (world.portal) this.drawPortal(world.portal, world.time, wall, shot?.id === null && close ? lerp(CAMERA_YAW, close.yaw, k) : CAMERA_YAW);

    // Pickups: small voxel props, spinning
    for (const k of world.pickups) {
      const m = PICKUP_MODELS[k.kind === "heal" && catSprites ? "fish" : k.kind];
      if (!m) continue;
      const y = k.y + 0.12 + Math.abs(Math.sin(wall * 3 + k.id)) * 0.15;
      this.chars.draw(m, restPose(), k.x, y, k.z, wall * 1.5 + k.id, k.kind === "red" ? 1.5 : k.kind === "chest" ? 1.1 : 0.9);
      addShadow(k.x, k.z, 0.45, k.y);
      if (k.kind === "red") {
        const glow = this.flatPool.draw("#ff3b3b", 0.4 + Math.sin(wall * 6) * 0.15);
        glow.scale.setScalar(1.1 + Math.sin(wall * 6) * 0.12);
        flat(glow, k.x, k.z, k.y + 0.06);
      }
    }

    const fxKit = this.fxKit(wall);
    for (const h of world.hazards) drawHazard(fxKit, h);
    if (world.scene?.kind === "scan" && scene) this.drawScan(px, pz, world.scene.t);

    // ---------------------------------------------------------------- enemies
    const frame = this.frameNo;
    for (const e of world.enemies) {
      const x = lerp(e.px, e.x, alpha);
      const z = lerp(e.pz, e.z, alpha);
      const model = this.modelOf(e);
      const starring = !!shot && !!close && e.id === shot.id;
      const acting = !!scene && e.id === world.scene?.bossId;
      // the crowd makes room for a boss that is being introduced
      const room = close && !starring && !acting && Math.hypot(e.x - close.subject.x, e.z - close.subject.z) < (scene ? 9 : shot?.fever ? CLOSE.crowd : CLOSE.clear) ? 1 - k : 1;
      const base = e.boss ? BOSS_SCALE : Math.max(0.8, Math.min(1.7, e.radius / 0.48));
      const scale = base * (e.elite ? 1.25 : 1) * room;
      let tr = this.tracks.get(e.id);
      if (!tr) {
        tr = { facing: Math.atan2(p.z - z, p.x - x), phase: Math.random() * 6, lastX: x, lastZ: z, y: e.y, flashT: 0, model, scale, seen: frame };
        this.tracks.set(e.id, tr);
        if (!e.def.hover) this.particles.dust(x, z, 3, 0.4);
      }
      const moved = Math.hypot(x - tr.lastX, z - tr.lastZ);
      const moving = Math.min(1, moved / Math.max(1e-4, dt) / 2);
      if (e.ai) tr.facing = angleLerp(tr.facing, e.ai.face, ease(0.25, dt));
      else if (moved > 1e-4) tr.facing = angleLerp(tr.facing, Math.atan2(z - tr.lastZ, x - tr.lastX), ease(0.2, dt));
      tr.lastX = x;
      tr.lastZ = z;
      tr.phase += moved * (model.hover ? 0 : 4.5);
      const flies = e.def.hover !== undefined;
      tr.y = flies ? lerp(e.py, e.y, alpha) + Math.sin(wall * 4 + e.id) * 0.12 : tr.y + (e.y - tr.y) * ease(0.35, dt);
      tr.seen = frame;
      tr.scale = scale;
      if (e.ai?.hidden) continue; // under the ground
      // hit reaction: sparks thrown away from the player
      if (e.flashT > tr.flashT + 1e-3) {
        const dx = x - px;
        const dz = z - pz;
        const d = Math.hypot(dx, dz) || 1;
        this.particles.sparks(x, tr.y + 0.7 * scale, z, dx / d, dz / d, e.burnT > 0 ? "#ff7a1a" : "#ffe9a8", e.boss ? 10 : 5);
      }
      tr.flashT = e.flashT;

      const pose = this.walkPose(tr, moving, wall, e.id);
      if (model.hover) {
        pose.wing = Math.sin(wall * 60 + e.id) * 0.7;
        pose.bob = Math.sin(wall * 5 + e.id) * 0.08;
        pose.lean = 0.25;
      }
      if (e.def.behavior === "charger" && e.state === 1) {
        // wind-up: crouch and shake before charging
        pose.lean = 0.5;
        pose.armL = 0.9;
        pose.armR = 0.9;
        pose.bob = -0.05;
        pose.roll = (Math.random() - 0.5) * 0.2;
      } else if (e.def.behavior === "charger" && e.state === 2) {
        pose.lean = 0.6;
      }
      if ((e.def.behavior === "shooter" || e.def.behavior === "caster" || (e.boss && !e.ai)) && e.shootT < 0.25) {
        pose.armR = -1.7;
        pose.armL = -0.6;
      }
      if (e.flashT > 0) {
        pose.lean -= 0.35;
        pose.head = -0.3;
      }
      const flash = e.flashT > 0 ? 0.85 : 0;
      const tint = e.slowAmt > 0.5 ? "#9fe7ff" : e.burnT > 0 ? "#ff6a00" : undefined;
      const tintAmt = e.slowAmt > 0.5 ? 0.5 : e.burnT > 0 ? 0.3 + Math.sin(wall * 20) * 0.1 : 0;
      let lift = e.ai?.lift ?? 0;
      let facing = tr.facing;
      poseBoss(pose, e, wall);
      if (acting) {
        const act = world.scene!;
        if (scene.k > 0 && (act.kind === "talk" || act.kind === "offer" || act.kind === "bind")) facing = angleLerp(tr.facing, Math.atan2(CAM_DIR.z, CAM_DIR.x) - 0.25, k);
        else if (act.kind === "morph") facing = Math.PI / 2 - this.angle.yaw - 0.75;
        else if (act.kind === "qte" || act.kind === "hug") facing = Math.atan2(pz - z, px - x);
        this.actScene(pose, e, act, wall, x, z);
      }
      if (starring) {
        lift = shot.fever ? 0 : shotDrop(shot.t);
        this.strikePose(pose, sinceLand, wall);
        facing = angleLerp(tr.facing, Math.atan2(CAM_DIR.z, CAM_DIR.x) - 0.3, k);
        if (sinceLand > 0 && this.landed !== e.id) {
          this.landed = e.id;
          this.particles.dust(x, z, 30, 3, undefined, e.y);
          for (let i = 0; i < 10; i++) this.particles.sparks(x, e.y + 0.2, z, Math.cos(i * 0.63), Math.sin(i * 0.63), i % 2 ? "#ffe9a8" : enemyColor(e.def), 3, 8);
          this.particles.decal(x, z, e.radius * 1.4, "#2b2622", 9, e.y);
        }
        if (sinceLand > 0 && sinceLand < 0.6) {
          const wave = this.ringPool.draw("#ffffff", 0.9 * (1 - sinceLand / 0.6));
          wave.scale.setScalar(e.radius + sinceLand * 14);
          flat(wave, x, z, 0.08, e.y);
        }
      }
      if (model.quadruped) {
        pose.lean *= 0.15;
        pose.head *= 0.5;
      }
      // Some cat stage mobs are meme GIF stickers instead of voxel models.
      const gifSize = catSprites && !e.boss && !e.form ? Math.max(1.5 * room, model.height * scale * 1.7) : 0;
      // the flying GIFs look to the left; the rocket also points along its dive
      const goesRight = flies && (Math.cos(tr.facing) * Math.cos(CAMERA_YAW) - Math.sin(tr.facing) * Math.sin(CAMERA_YAW)) > 0.15 && e.def.id !== "helicat";
      const hop = flies ? 0 : moving ? Math.abs(Math.sin(wall * 9 + e.id)) * 0.18 : 0;
      const isGif = gifSize > 0 && this.mobSprites.draw(e.def.id, x, tr.y + gifSize * 0.5 + hop, z, gifSize * (e.flashT > 0 ? 1.12 : 1), goesRight);
      // the crown sits on a standing body: it would float over the long bosses, and the cucumber has its own
      const crowned = e.elite || (e.boss && !model.quadruped && e.def.id !== "b_manager" && e.def.id !== "b_cucumber" && e.def.id !== "b_tutor");
      const paper = e.form === "copy";
      if (!isGif) this.chars.draw(model, pose, x, tr.y + lift, z, facing, paper ? scale * 1.05 : scale, flash, paper ? "#f4f7fb" : tint, paper ? 0.78 : tintAmt, crowned ? ELITE_CROWN : undefined);
      if (e.ai) dressBoss(fxKit, e, x, tr.y + lift, z, model.height * scale, facing);
      const below = flies ? world.solids.floorAt(x, z, 0.1, e.y) : tr.y;
      addShadow(x, z, Math.max(0.4, e.radius * (flies ? 0.85 : 1.05)), below);
      if (e.def.id === "helicat") {
        // spinning blades on the helmet
        const top = tr.y + (isGif ? gifSize * 0.9 : model.height * scale);
        for (const k of [0, Math.PI / 2]) this.glow.box(x, top, z, gifSize * 0.62, 0.05, 0.11, "#ffd08a", wall * 26 + k, 0, 0, 0.9);
      }
      if (e.def.behavior === "diver" && e.state !== 0 && this.trail) this.particles.sparks(x, tr.y + 0.5, z, -e.aimX, -e.aimZ, "#ff9f1a", 2, e.state === 2 ? 5 : 2);
      if (e.burnT > 0 && Math.random() < 9 * dt) this.particles.sparks(x, tr.y + 0.5 * scale, z, 0, 0, "#ff7a1a", 1, 1);

      if (e.elite || e.boss) {
        const ring = this.ringPool.draw(e.boss ? "#ff3b3b" : "#ffd700", 0.7);
        ring.scale.setScalar(e.radius + 0.25);
        flat(ring, x, z, 0.06, below);
        ring.rotation.z = wall * 2;
        const top = (isGif ? tr.y + gifSize + 0.15 : tr.y + model.height * scale) + 0.35;
        if (!e.boss) {
          const ratio = Math.max(0, e.hp / e.maxHp);
          const bar = this.overlaySprites.draw(hpBar(ratio, false), x, top, z, 0.12);
          bar.scale.set(1.1, 0.12, 1);
          const tm = textMaterial(e.label(), { color: "#ffe680", outline: "#3a2200", size: 40 });
          this.overlaySprites.draw(tm, x, top + 0.3, z, 0.36);
        }
      } else if (!world.fever || paper) {
        // Small name tag so every enemy type is easy to tell apart. Not in a fever: they would cover the player.
        const tm = textMaterial(e.label(), { color: "#ffffff", bg: "rgba(10,12,20,0.6)", border: enemyColor(e.def), size: 40 });
        const top = isGif ? tr.y + gifSize + 0.2 : tr.y + model.height * scale + (model.hover ?? 0) * scale + 0.22;
        this.overlaySprites.draw(tm, x, top, z, 0.42);
        if (paper) {
          this.overlaySprites.draw(hpBar(Math.max(0, e.hp / e.maxHp), false), x, top + 0.32, z, 0.12).scale.set(1.1, 0.12, 1);
          // the weapon it is about to use, larger just before it does
          const id = copyWeapon(world, e);
          if (id) this.weaponSprites.draw(id, x + Math.cos(facing) * 0.75, tr.y + 0.95, z + Math.sin(facing) * 0.75, e.shootT < 0.35 ? 1.1 : 0.75);
        }
      }
    }
    // Enemies that vanished this frame died: break them into voxel debris.
    for (const [id, tr] of this.tracks) {
      if (tr.seen === frame) continue;
      this.tracks.delete(id);
      if (world.phase !== "playing" && world.phase !== "choice") continue;
      const dx = tr.lastX - px;
      const dz = tr.lastZ - pz;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 30) continue;
      this.particles.shatter(tr.lastX, tr.y, tr.lastZ, modelColors(tr.model), tr.scale, dx / d, dz / d, Math.round(10 + tr.scale * 8));
      if (tr.y - gy(tr.lastX, tr.lastZ) < 0.5) this.particles.decal(tr.lastX, tr.lastZ, 0.35 * tr.scale, "#5a2a2a", 7);
    }

    // ---------------------------------------------------------------- player shots
    const bf = ++this.burstFrame;
    for (const s of quiet ? [] : world.shots) {
      const x = lerp(s.px, s.x, alpha);
      const z = lerp(s.pz, s.z, alpha);
      const sy = lerp(s.py, s.y, alpha);
      const base = sy - CHEST;
      const under = world.solids.floorAt(x, z, 0.02, sy);
      if (catSprites && (s.kind === "lob" || s.kind === "fall" || s.explodeRadius > 0)) {
        const at = s.kind === "lob" || s.kind === "fall";
        this.burstTrack.set(s.id, { w: s.weaponId, x: at ? s.tx : s.x, y: at ? s.ty : base, z: at ? s.tz : s.z, frame: bf });
      }
      if (s.kind === "wave") {
        const ring = this.ringPool.draw(s.color, 0.8 * (s.life / s.maxLife) + 0.2);
        ring.scale.setScalar(s.radius);
        flat(ring, s.x, s.z, 0.12, base);
        if (catSprites) this.weaponSprites.draw(s.weaponId, s.x, base + 1.7 + Math.abs(Math.sin(wall * 8)) * 0.4, s.z, 1.2);
        continue;
      }
      const ang = Math.atan2(s.vx, s.vz);
      const sp = Math.hypot(s.vx, s.vz);
      const r = Math.max(0.12, Math.min(0.5, s.radius * 0.6));
      if (s.kind === "lob") {
        const t = 1 - s.life / s.maxLife;
        const y = base + 0.5 + Math.sin(t * Math.PI) * 3;
        const tgt = this.ringPool.draw("#ff4444", 0.6);
        tgt.scale.setScalar(s.explodeRadius);
        flat(tgt, s.tx, s.tz, 0.07, s.ty);
        if (catSprites && s.weaponId === "durian") this.sprites.draw(textMaterial("{banana}", { color: "#ffffff", size: 64, bold: false }), x, y, z, 0.7);
        else if (!(catSprites && this.weaponSprites.draw(s.weaponId, x, y, z, 0.9))) this.debris.box(x, y, z, 0.32, 0.32, 0.32, s.color, wall * 6, wall * 5, 0);
        addShadow(x, z, 0.3, under);
        continue;
      }
      if (s.kind === "fall") {
        const t = 1 - s.life / s.maxLife;
        const y = s.ty + 0.4 + (1 - t) * 9;
        const tgt = this.ringPool.draw("#ffffff", 0.5);
        tgt.scale.setScalar(s.explodeRadius * (0.4 + t * 0.6));
        flat(tgt, s.tx, s.tz, 0.07, s.ty);
        if (!(catSprites && this.weaponSprites.draw(s.weaponId, s.tx, y, s.tz, 1.3))) this.debris.box(s.tx, y, s.tz, 0.6, 0.6, 0.6, s.color, wall * 2, 0, 0);
        this.glow.box(s.tx, y + 0.6, s.tz, 0.08, 1.2, 0.08, "#ffffff", 0, 0, 0, 1);
        continue;
      }
      if (s.kind === "orbit") {
        const y = this.playerY + 0.7;
        if (!(catSprites && this.weaponSprites.draw(s.weaponId, x, y, z, Math.max(0.8, r * 2.4)))) this.glow.box(x, y, z, r * 1.2, r * 1.2, r * 1.2, s.color, wall * 6, wall * 4, 0, 1.4);
        addShadow(x, z, r, under);
        continue;
      }
      const y = sy + 0.1;
      const small = catSprites ? SMALL_SHOT[s.weaponId] : undefined;
      if (small) {
        const len = Math.max(r * 2, Math.min(1.1, sp * 0.06));
        this.glow.box(x - (s.vx / (sp || 1)) * len * 0.7, y, z - (s.vz / (sp || 1)) * len * 0.7, r * 0.3, r * 0.3, len, s.color, ang, 0, 0, 0.7);
        this.sprites.draw(textMaterial(small, { color: "#ffffff", size: 64, bold: false }), x, y, z, 0.62);
        addShadow(x, z, 0.18, under);
        continue;
      }
      const big = catSprites ? BIG_SHOT[s.weaponId] : undefined;
      if (catSprites && this.weaponSprites.draw(s.weaponId, x, big ? y + 0.4 : y, z, big ?? (s.kind === "dashby" ? 1.3 : Math.max(0.65, r * 2.2)))) {
        // short glowing trail behind the sprite
        const len = Math.max(r * 2, Math.min(1.1, sp * 0.06));
        this.glow.box(x - (s.vx / (sp || 1)) * len * 0.9, y, z - (s.vz / (sp || 1)) * len * 0.9, r * 0.35, r * 0.35, len, s.color, ang, 0, 0, 0.6);
      } else if (s.kind === "dashby") {
        this.glow.box(x, y, z, 0.5, 0.5, 1.2, s.color, ang, 0, 0, 1.4);
      } else {
        // bolt: bright core + trailing streak
        const len = Math.max(r * 2, Math.min(1.1, sp * 0.06));
        this.glow.box(x, y, z, r, r, len, s.color, ang, 0, 0, 1.5);
        this.glow.box(x - (s.vx / (sp || 1)) * len * 0.8, y, z - (s.vz / (sp || 1)) * len * 0.8, r * 0.5, r * 0.5, len, s.color, ang, 0, 0, 0.8);
      }
      addShadow(x, z, Math.max(0.15, r), under);
    }

    if (catSprites) {
      // shots that exploded this frame: play their GIF big at the impact point, then fade
      for (const [id, t] of this.burstTrack) {
        if (t.frame === bf) continue;
        this.burstTrack.delete(id);
        if (!quiet) this.bursts.push({ w: t.w, x: t.x, y: t.y, z: t.z, t0: wall });
      }
      if (this.bursts.length > 24) this.bursts.splice(0, this.bursts.length - 24);
      this.bursts = this.bursts.filter((b) => wall - b.t0 < BURST_TIME);
      for (const b of quiet ? [] : this.bursts) {
        const k = (wall - b.t0) / BURST_TIME;
        const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 + (k - 0.15) * 0.5;
        this.weaponSprites.drawFaded(b.w, b.x, b.y + 1.3, b.z, 2.2 * pop, 1 - k * k);
      }
      // fast weapons: the GIF cat pops up beside the player when it fires
      const right = { x: Math.cos(CAMERA_YAW), z: -Math.sin(CAMERA_YAW) };
      let slot = 0;
      for (const w of weapons) {
        if (!POPUP_WEAPONS.includes(w.id)) continue;
        const i = slot++;
        const cast = world.lastCast[w.id];
        if (cast === undefined) continue;
        // throttle: fast weapons only pop up every few seconds, not on every shot
        const prev = this.popShown.get(w.id);
        if (!prev || cast < prev.start || (cast !== prev.cast && cast - prev.start >= (POPUP_GAP[w.id] ?? 1.6))) this.popShown.set(w.id, { start: cast, cast });
        else if (prev) prev.cast = cast;
        const at = this.popShown.get(w.id)!.start;
        const k = (world.time - at) / POPUP_TIME;
        if (shot && close) continue; // frozen in front of the close-up
        if (k < 0 || k >= 1) continue;
        // each pop-up gets its own random size and spot (stable for that pop-up), always
        // to the left or right of the player so it never covers them
        const h = (n: number) => {
          const v = Math.sin(at * 127.1 + i * 311.7 + n * 74.7) * 43758.5453;
          return v - Math.floor(v);
        };
        const size = 1.1 + h(3) * 1.9;
        const side = h(1) < 0.5 ? -1 : 1;
        const sx = side * (size * 0.55 + 1.0 + h(2) * 2.6);
        const sy = (h(4) - 0.5) * 3;
        const pop = k < 0.12 ? (k / 0.12) * 1.1 : k < 0.22 ? 1.1 - ((k - 0.12) / 0.1) * 0.1 : 1;
        const fade = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
        const ox = right.x * sx - right.z * sy;
        const oz = right.z * sx + right.x * sy;
        this.weaponSprites.drawFaded(w.id, px + ox, this.playerY + 0.8 + size * 0.5 + k * 0.25, pz + oz, size * pop, fade);
      }
    }

    this.drawRed(world, px, pz, wall);

    // Enemy bullets: glowing orbs with a short tail
    for (const b of world.enemyBullets) {
      const x = lerp(b.px, b.x, alpha);
      const z = lerp(b.pz, b.z, alpha);
      const y = lerp(b.py, b.y, alpha);
      const s = Math.max(0.22, b.radius * 0.9);
      const under = world.solids.floorAt(x, z, 0.02, y);
      if (b.blast > 0) {
        // falling hairball: the red circle shows where it will burst
        const mark = this.ringPool.draw("#ff3b3b", 0.75);
        mark.scale.setScalar(b.blast);
        flat(mark, x, z, 0.08, under);
        const fill = this.flatPool.draw("#ff3b3b", 0.22);
        fill.scale.setScalar(b.blast * Math.max(0.15, 1 - (y - under) / 2.6));
        flat(fill, x, z, 0.07, under);
        this.debris.box(x, y, z, 0.38, 0.38, 0.38, "#8a5a32", wall * 7, wall * 5, 0);
        this.debris.box(x, y, z, 0.3, 0.46, 0.3, "#b5814f", wall * 7 + 0.8, wall * 5, 0.8);
        continue;
      }
      if (b.look && drawBossShot(fxKit, b, x, y, z)) {
        addShadow(x, z, s * 1.1, under);
        continue;
      }
      this.glow.box(x, y, z, s, s, s, b.color, wall * 5 + b.id, wall * 3, 0.6, 1.5);
      this.glow.box(x, y, z, s * 0.55, s * 0.55, s * 0.55, "#ffffff", 0, 0, 0, 1.2);
      const sp = Math.hypot(b.vx, b.vz) || 1;
      this.glow.box(x - (b.vx / sp) * s, y, z - (b.vz / sp) * s, s * 0.5, s * 0.5, s * 0.5, b.color, 0, 0, 0, 0.7);
      addShadow(x, z, s * 0.8, under);
    }

    // ---------------------------------------------------------------- visual effects
    for (const fx of world.effects) {
      const t = 1 - fx.life / fx.maxLife;
      const base = fx.y ?? gy(fx.x, fx.z);
      const fresh = !this.seenFx.has(fx);
      if (fresh) this.seenFx.add(fx);
      if (quiet && fx.weaponId) continue;
      if (catSprites && fx.weaponId) {
        const pop = Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.4 + 0.8;
        if (fx.kind === "strike") this.weaponSprites.draw(fx.weaponId, fx.x, base + 1.1 + t * 0.6, fx.z, 1.1 * pop);
        else if (fx.kind === "beam") this.weaponSprites.draw(fx.weaponId, fx.x, base + 1.6, fx.z, 1.2 * pop);
        else if (fx.kind === "arc") this.weaponSprites.draw(fx.weaponId, fx.x + Math.cos(fx.angle) * 1.2, base + 0.8, fx.z + Math.sin(fx.angle) * 1.2, 1.0 * pop);
      }
      switch (fx.kind) {
        case "explosion":
        case "ring": {
          if (fresh && fx.kind === "explosion") this.particles.explosion(fx.x, fx.z, fx.radius, fx.color, fx.y);
          const fill = this.flatPool.draw(fx.color, 0.45 * (1 - t));
          fill.scale.setScalar(fx.radius * (0.5 + t * 0.5));
          flat(fill, fx.x, fx.z, 0.09, base);
          const ring = this.ringPool.draw("#ffffff", 0.85 * (1 - t));
          ring.scale.setScalar(fx.radius * (0.6 + t * 0.5));
          flat(ring, fx.x, fx.z, 0.1, base);
          break;
        }
        case "arc": {
          // Slash: a crescent sweeping across the arc with a fading tail.
          const head = Math.min(1, t * 2.2);
          const N = 16;
          const y = this.playerY + 0.55;
          for (let k = 0; k <= N; k++) {
            const u = k / N;
            if (u > head) break;
            const fade = Math.max(0, 1 - (head - u) * 2.2) * (1 - t * 0.7);
            if (fade <= 0.02) continue;
            const a = fx.angle - fx.arc / 2 + fx.arc * u;
            const rr = fx.radius * (0.82 + 0.12 * Math.sin(u * Math.PI));
            const thick = 0.1 + 0.3 * Math.sin(u * Math.PI) * fade;
            const segLen = (fx.arc * rr) / N + 0.05;
            this.glow.box(fx.x + Math.cos(a) * rr, y + u * 0.15, fx.z + Math.sin(a) * rr, thick, 0.05, segLen, k % 3 === 0 ? "#ffffff" : fx.color, -a, 0, 0, 1.2 * fade + 0.3);
          }
          const geo = this.arcGeometry(fx.arc);
          const m = this.flatPool.draw(fx.color, 0.25 * (1 - t), geo);
          m.scale.setScalar(fx.radius);
          flat(m, fx.x, fx.z, 0.16);
          m.position.y = this.playerY + 0.16;
          m.rotation.z = -fx.angle;
          if (fresh) {
            const ex = fx.x + Math.cos(fx.angle) * fx.radius * 0.8;
            const ez = fx.z + Math.sin(fx.angle) * fx.radius * 0.8;
            this.particles.sparks(ex, this.playerY + 0.5, ez, Math.cos(fx.angle), Math.sin(fx.angle), fx.color, 4, 5);
          }
          break;
        }
        case "beam": {
          const dx = fx.x2 - fx.x;
          const dz = fx.z2 - fx.z;
          const len = Math.hypot(dx, dz);
          const w = fx.radius * 2 * (1 - t * 0.5);
          this.glow.box(fx.x + dx / 2, this.playerY + 0.5, fx.z + dz / 2, w * 0.6, w * 0.6, len, fx.color, Math.atan2(dx, dz), 0, 0, 1.4 * (1 - t) + 0.2);
          this.glow.box(fx.x + dx / 2, this.playerY + 0.5, fx.z + dz / 2, w * 0.25, w * 0.25, len, "#ffffff", Math.atan2(dx, dz), 0, 0, 1.2 * (1 - t));
          if (fresh) this.particles.sparks(fx.x2, this.playerY + 0.5, fx.z2, dx / (len || 1), dz / (len || 1), fx.color, 5);
          break;
        }
        case "strike": {
          this.glow.box(fx.x, base + 4, fx.z, 0.22 * (1 - t) + 0.05, 8, 0.22 * (1 - t) + 0.05, fx.color, 0, 0, 0, 1.6);
          const fill = this.flatPool.draw(fx.color, 0.4 * (1 - t));
          fill.scale.setScalar(fx.radius);
          flat(fill, fx.x, fx.z, 0.09, base);
          if (fresh) {
            this.particles.sparks(fx.x, base + 0.2, fx.z, 1, 0, fx.color, 5, 5);
            this.particles.sparks(fx.x, base + 0.2, fx.z, -1, 0, "#ffffff", 5, 5);
            if (base - gy(fx.x, fx.z) < 0.5) this.particles.decal(fx.x, fx.z, fx.radius * 0.4, "#2b2622", 4);
          }
          break;
        }
        case "dashline": {
          const dx = fx.x2 - fx.x;
          const dz = fx.z2 - fx.z;
          const len = Math.hypot(dx, dz);
          const m = this.flatPool.draw(fx.color, 0.25 + 0.2 * Math.sin(t * 20), this.planeGeom);
          m.rotation.x = FLAT;
          m.rotation.z = -Math.atan2(dz, dx);
          m.scale.set(len, fx.radius * 2, 1);
          m.position.set(fx.x + dx / 2, base + 0.05, fx.z + dz / 2);
          break;
        }
        case "meme": {
          // thrown from the dancing cat, slaps the target, hangs there a moment
          const from = this.catnipSpot(px, pz);
          const k = Math.min(1, t / 0.22);
          const hit = Math.max(0, (t - 0.22) / 0.78);
          const size = fx.radius * (k < 1 ? 0.35 + k * 0.5 : hit < 0.15 ? 1.35 - hit * 2.3 : 1);
          this.redSprites.drawFaded(fx.text, lerp(from.x, fx.x, k), lerp(from.y, base + 1.1, k) + Math.sin(k * Math.PI) * 1.6, lerp(from.z, fx.z, k), size, hit < 0.6 ? 1 : 1 - (hit - 0.6) / 0.4, { rot: fx.angle + (1 - k) * 5 });
          break;
        }
        case "burst":
          drawBurst(fxKit, fx, t, fresh);
          break;
        case "puff":
          // a shot or bullet stopped by something solid
          if (fresh) this.particles.sparks(fx.x, base, fx.z, 0, 0, fx.color, 4, 2.5);
          break;
        case "heal": {
          const tm = textMaterial(fx.text, { color: fx.color, outline: "#0b3d1e", size: 56 });
          this.overlaySprites.draw(tm, fx.x, base + 2.1 + t * 0.9, fx.z, (fx.big ? 0.75 : 0.58) * (t < 0.15 ? 0.6 + t * 2.6 : 1));
          if (fresh && fx.big) this.particles.sparks(fx.x, base + 0.6, fx.z, 0, 0, fx.color, 8, 2.5);
          break;
        }
        case "text": {
          const tm = textMaterial(fx.text, { color: fx.color, outline: "#000000", size: fx.big ? 56 : 40 });
          const h = (fx.big ? 0.62 : 0.34) * (t < 0.15 ? 0.6 + t * 2.6 : 1);
          this.overlaySprites.draw(tm, fx.x, base + 1.5 + t * 1.0, fx.z, h);
          break;
        }
      }
    }

    this.particles.update(simDt);
    this.particles.draw(this.debris, this.glow);

    uploadInstances(this.shadows, shadowCount);
    this.sprites.end();
    this.overlaySprites.end();
    this.weaponSprites.end();
    this.mobSprites.end();
    this.redSprites.end();
    this.flatPool.end();
    this.ringPool.end();
    this.boxPool.end();
    this.chars.end();
    this.glow.end();
    this.debris.end();

    if (this.mode === "pixel") this.pipeline.render(this.renderer, this.scene, this.camera);
    else this.renderer.render(this.scene, this.camera);
    if (k > 0.25) return; // no name tags and damage numbers in the close-up
    this.renderer.autoClear = false;
    this.renderer.render(this.labelScene, this.camera);
    this.renderer.autoClear = true;
  }
}

const hpBarCache = new Map<string, TextMaterial>();
/** Health bars as tiny canvas sprites so they always face the camera. */
function hpBar(ratio: number, boss: boolean): TextMaterial {
  const step = Math.round(ratio * 20);
  const key = `${step}|${boss}`;
  const hit = hpBarCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 80;
  c.height = 8;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.fillStyle = "#000000cc";
  ctx.fillRect(0, 0, 80, 8);
  ctx.fillStyle = boss ? "#ff3b3b" : "#ffd700";
  ctx.fillRect(1, 1, (78 * step) / 20, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const tm = { material: new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }), aspect: 10 };
  hpBarCache.set(key, tm);
  return tm;
}

export type { Enemy };
