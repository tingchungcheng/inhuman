import * as THREE from "three";
import { eventMapLabel } from "../../i18n/content";
import { getLang } from "../../i18n/lang";
import { getTheme } from "../content/theme";
import type { MapEvent, World } from "../simulation/types";
import type { GlowBatch } from "./characters";
import { flatSprite, playFlatArt } from "./flatArt";
import { LAMP_H, lampBulb, lampPost, missionArrow, propFor, type EventProp, type PropCtx, type PropNode } from "./eventProps";
import type { RenderMode } from "./GameRenderer";
import type { Particles } from "./particles";
import { buildKit, disposeProp, Kit } from "./propKit";
import { textMaterial, type SpritePool } from "./textSprites";
import type { AnimSpritePool } from "./weaponSprites";

/** What the stage borrows from the renderer each frame. */
export interface StageFrame {
  px: number;
  pz: number;
  groundY: (x: number, z: number) => number;
  shadow: (x: number, z: number, r: number) => void;
  glow: GlowBatch;
  particles: Particles;
  labels: SpritePool;
  cats: AnimSpritePool;
}

interface Actor {
  ev: MapEvent;
  prop: EventProp;
  root: THREE.Group;
  after: THREE.Group | null;
  moving: { o: THREE.Object3D; anim: NonNullable<PropNode["anim"]> }[];
  state: "live" | "leaving" | "done";
  /** When it started leaving. */
  t0: number;
  near: number;
}

interface Lamps {
  key: string;
  root: THREE.Group;
  posts: { x: number; y: number; z: number; on: THREE.Object3D; off: THREE.Object3D }[];
  arrow: THREE.Object3D;
  top: number;
}

const NOTICE = 5.5; // distance at which props start reacting to the player
const LEAVE = 0.4;
/** Props are modelled about 2 units wide; this fits them to the trigger circle and makes them stand out. */
const SIZE = 1.25;

/** Draws the props of map events, and the lamp posts of the "stay here" mission. */
export class EventStage {
  private group = new THREE.Group();
  private actors: Actor[] = [];
  private lamps: Lamps | null = null;
  private world: World | null = null;
  private mode: RenderMode | null = null;
  private lang = getLang();

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
  }

  private clear(): void {
    disposeProp(this.group);
    this.group.clear();
    this.actors = [];
    this.lamps = null;
  }

  dispose(): void {
    this.clear();
    this.group.removeFromParent();
  }

  private node(n: PropNode, mode: RenderMode, parent: THREE.Object3D, moving: Actor["moving"]): void {
    if (n.only && n.only !== mode) return;
    const pivot = new THREE.Group();
    pivot.position.set(...n.at);
    const o = new THREE.Group();
    pivot.add(o);
    parent.add(pivot);
    // living things are flat pictures among the blocks of Pixel 2.5D
    const flat = mode === "pixel" ? n.flat : undefined;
    if (flat) o.add(flatSprite(flat.id, flat.size));
    else if (n.build) {
      const k = new Kit();
      n.build(k);
      o.add(buildKit(k, mode));
    }
    if (n.anim) moving.push({ o, anim: n.anim });
    if (!flat) for (const kid of n.kids ?? []) this.node(kid, mode, o, moving);
  }

  private build(world: World, mode: RenderMode, f: StageFrame): void {
    // switching the graphics mode or language keeps the event's state; a new run starts clean
    const old = this.world === world ? new Map(this.actors.map((a) => [a.ev.id, a])) : new Map<number, Actor>();
    this.clear();
    this.world = world;
    this.mode = mode;
    this.lang = getLang();
    for (const ev of world.mapEvents) {
      const prop = propFor(ev.def);
      const root = new THREE.Group();
      const y = f.groundY(ev.x, ev.z);
      root.position.set(ev.x, y, ev.z);
      const moving: Actor["moving"] = [];
      for (const n of prop.nodes) this.node(n, mode, root, moving);
      this.group.add(root);
      let after: THREE.Group | null = null;
      if (prop.after) {
        const k = new Kit();
        prop.after(k);
        after = buildKit(k, mode);
        after.position.copy(root.position);
        after.scale.setScalar(SIZE);
        after.visible = false;
        this.group.add(after);
      }
      const was = old.get(ev.id);
      const a: Actor = { ev, prop, root, after, moving, state: was?.state ?? (ev.used && !this.isOpen(world, ev) ? "done" : "live"), t0: was?.t0 ?? 0, near: was?.near ?? 0 };
      root.visible = a.state !== "done";
      if (after) after.visible = was?.state === "done" || was?.state === "leaving";
      this.actors.push(a);
    }
  }

  private isOpen(world: World, ev: MapEvent): boolean {
    return world.pending?.kind === "event" && world.pending.eventId === ev.id;
  }

  update(world: World, mode: RenderMode, wall: number, f: StageFrame): void {
    if (this.world !== world || this.mode !== mode || this.lang !== getLang()) this.build(world, mode, f);
    playFlatArt(wall);
    for (const a of this.actors) this.actor(a, world, mode, wall, f);
    this.mission(world, mode, wall, f);
  }

  private actor(a: Actor, world: World, mode: RenderMode, wall: number, f: StageFrame): void {
    if (a.state === "done") return;
    const { ev, prop, root } = a;
    const y = root.position.y;
    if (a.state === "live" && ev.used && !this.isOpen(world, ev)) {
      a.state = "leaving";
      a.t0 = wall;
      if (a.after) a.after.visible = true;
      f.particles.dust(ev.x, ev.z, 12, 1.2, "#fff3dc");
      f.particles.sparks(ev.x, y + 1, ev.z, 1, 0, ev.def.color, 8, 5);
      f.particles.sparks(ev.x, y + 1, ev.z, -1, 0, "#ffffff", 8, 5);
    }
    let scale = 1;
    if (a.state === "leaving") {
      const u = (wall - a.t0) / LEAVE;
      if (u >= 1) {
        a.state = "done";
        root.visible = false;
        return;
      }
      // a little stretch, then gone
      scale = u < 0.3 ? 1 + u * 0.5 : 1.15 * (1 - (u - 0.3) / 0.7);
    }
    root.scale.setScalar(Math.max(0.01, scale * SIZE));

    const dx = f.px - ev.x;
    const dz = f.pz - ev.z;
    const target = Math.max(0, Math.min(1, (NOTICE - Math.hypot(dx, dz)) / (NOTICE - 1.8)));
    a.near += (target - a.near) * 0.12;
    const ctx: PropCtx = { t: wall + ev.id * 0.37, near: a.near, toPlayer: Math.atan2(dx, dz) };
    for (const m of a.moving) m.anim(m.o, ctx);

    if (prop.sprite && mode === "pixel") {
      const s = prop.sprite;
      const size = s.size * scale * SIZE;
      f.cats.draw(s.weapon, ev.x + s.at[0] * SIZE, y + s.at[1] * SIZE + size * 0.75, ev.z + s.at[2] * SIZE, size);
      f.shadow(ev.x + s.at[0] * SIZE, ev.z + s.at[2] * SIZE, 0.7);
    }
    f.shadow(ev.x, ev.z, 1.5 * scale);

    if (a.state !== "live") return;
    const tm = textMaterial(`{excl}${eventMapLabel(ev.def)}`, { color: "#2b2b33", bg: "#fff8e7", border: "#2b2b33", size: 48 });
    f.labels.draw(tm, ev.x, y + prop.label * SIZE + 0.3 + Math.sin(wall * 3 + ev.id) * 0.07, ev.z, 0.6 + a.near * 0.08);
  }

  // ---------------------------------------------------------------- "stay here" mission

  private mission(world: World, mode: RenderMode, wall: number, f: StageFrame): void {
    const m = world.mission?.kind === "glowZone" ? world.mission : null;
    const b = m ? world.buildings.find((x) => x.id === m.buildingId) : undefined;
    const key = m && b ? `${b.id}|${mode}|${getTheme()}` : "";
    if (this.lamps && this.lamps.key !== key) {
      disposeProp(this.lamps.root);
      this.lamps.root.removeFromParent();
      this.lamps = null;
    }
    if (!m || !b) return;
    if (!this.lamps) {
      const kit = (fn: (k: Kit) => void) => {
        const k = new Kit();
        fn(k);
        return buildKit(k, mode);
      };
      const paw = getTheme() === "cat";
      const post = kit(lampPost);
      const on = kit((k) => lampBulb(k, true, paw));
      const off = kit((k) => lampBulb(k, false, paw));
      const root = new THREE.Group();
      const posts: Lamps["posts"] = [];
      const hw = b.rect.w / 2 + m.zoneRadius;
      const hd = b.rect.d / 2 + m.zoneRadius;
      const nx = Math.max(2, Math.round((hw * 2) / 3.4));
      const nz = Math.max(2, Math.round((hd * 2) / 3.4));
      const ring: [number, number][] = [];
      for (let i = 0; i < nx; i++) ring.push([-hw + (i / nx) * hw * 2, hd]);
      for (let i = 0; i < nz; i++) ring.push([hw, hd - (i / nz) * hd * 2]);
      for (let i = 0; i < nx; i++) ring.push([hw - (i / nx) * hw * 2, -hd]);
      for (let i = 0; i < nz; i++) ring.push([-hw, -hd + (i / nz) * hd * 2]);
      const half = world.terrain.half - 0.5;
      for (const [ox, oz] of ring) {
        const x = b.rect.x + ox;
        const z = b.rect.z + oz;
        if (Math.abs(x) > half || Math.abs(z) > half) continue;
        if (world.buildings.some((o) => Math.abs(x - o.rect.x) < o.rect.w / 2 + 0.2 && Math.abs(z - o.rect.z) < o.rect.d / 2 + 0.2)) continue;
        const y = f.groundY(x, z);
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const bOn = on.clone();
        const bOff = off.clone();
        bOn.position.y = bOff.position.y = LAMP_H;
        bOn.rotation.y = bOff.rotation.y = 0.7;
        g.add(post.clone(), bOn, bOff);
        root.add(g);
        posts.push({ x, y, z, on: bOn, off: bOff });
      }
      const arrow = kit(missionArrow);
      arrow.position.set(b.rect.x, 0, b.rect.z);
      arrow.scale.setScalar(1.8);
      root.add(arrow);
      this.group.add(root);
      this.lamps = { key, root, posts, arrow, top: b.base + b.height + 1.2 };
    }
    const L = this.lamps;
    L.arrow.position.y = L.top + Math.abs(Math.sin(wall * 3)) * 0.6;
    L.arrow.rotation.y = 0.7 + Math.sin(wall * 1.5) * 0.35;
    // one more lamp lights up for every bit of time you stay
    const lit = (m.progress / m.goal) * L.posts.length;
    L.posts.forEach((p, i) => {
      const on = i < lit;
      p.on.visible = on;
      p.off.visible = !on;
      p.on.scale.setScalar(1 + (on ? Math.sin(wall * 5 + i) * 0.07 : 0));
      // bunting of small lights to the next post
      const q = L.posts[(i + 1) % L.posts.length]!;
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d > 5.5) return;
      for (let k = 1; k < 7; k++) {
        const u = k / 7;
        const sag = Math.sin(u * Math.PI) * 0.35;
        const pulse = (k + i + Math.floor(wall * 3)) % 3 === 0 ? 1.4 : 0.8;
        f.glow.box(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u + LAMP_H - 0.12 - sag, p.z + (q.z - p.z) * u, 0.1, 0.1, 0.1, on ? "#ffe27a" : "#ffb347", 0.7, 0, 0, pulse);
      }
    });
  }
}
