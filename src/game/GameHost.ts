import { EVENTS } from "./content/events";
import { ITEM_BY_ID } from "./content/items";
import { WEAPON_BY_ID, MAX_WEAPON_LEVEL } from "./content/weapons";
import type { ItemDef, Stats } from "./content/types";
import { Input } from "./input/Input";
import { CAMERA_YAW, GameRenderer, type RenderMode } from "./render/GameRenderer";
import type { MapMode } from "./simulation/mapgen";
import { BOSS_TIME } from "./simulation/director";
import { resolveChoice, xpToNext } from "./simulation/progression";
import {
  areaMult,
  cooldownMult,
  critChance,
  damageMult,
  dashCooldown,
  maxHpOf,
  moveSpeed,
  regenOf,
} from "./simulation/stats";
import type { InputState, Mission, PendingChoice, Phase, Toast, World } from "./simulation/types";
import { FIXED_DT, createWorld, step } from "./simulation/world";

export interface Settings {
  renderMode: RenderMode;
  pixelScale: number;
  screenShake: boolean;
}

export interface UiState {
  phase: Phase;
  paused: boolean;
  time: number;
  bossTime: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpNext: number;
  kills: number;
  dashReady: number; // 0..1
  weapons: { id: string; name: string; level: number; maxed: boolean }[];
  items: ItemDef[];
  stats: Stats;
  derived: { dmg: number; speed: number; cd: number; area: number; regen: number; crit: number };
  mission: Mission | null;
  boss: { label: string; hp: number; maxHp: number } | null;
  toasts: Toast[];
  pending: PendingChoice | null;
  seed: number;
  mapMode: MapMode;
}

const SETTINGS_KEY = "kl-meme-mayhem.settings.v1";

export function loadSettings(): Settings {
  const fallback: Settings = { renderMode: "pixel", pixelScale: 2, screenShake: true };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: settings stay in memory */
  }
}

/**
 * Owns the simulation, renderer, input and loop. React talks to it through
 * this small API and a throttled UI snapshot; it never runs the game loop.
 */
export class GameHost {
  world: World;
  private renderer: GameRenderer;
  private input = new Input();
  private raf = 0;
  private last = 0;
  private acc = 0;
  private paused = false;
  private listeners = new Set<(s: UiState) => void>();
  private lastUiPush = 0;
  private lastPendingRef: PendingChoice | null = null;
  private lastPhase: Phase = "playing";
  private debugEl: HTMLDivElement;
  private debug = false;
  private fps = 0;
  private frameMs = 0;
  private settings: Settings;
  private resizeObs: ResizeObserver;
  /** Test hook: when set, overrides keyboard input. */
  scriptedInput: InputState | null = null;

  readonly mapMode: MapMode;

  constructor(private container: HTMLElement, settings: Settings, seed?: number, mapMode: MapMode = "proto") {
    this.settings = settings;
    this.mapMode = mapMode;
    this.world = createWorld(seed ?? Math.floor(Math.random() * 1e9), EVENTS, mapMode);
    this.renderer = new GameRenderer(container, settings.renderMode, settings.pixelScale);
    this.debugEl = document.createElement("div");
    this.debugEl.className = "debug-overlay";
    this.debugEl.style.display = "none";
    container.appendChild(this.debugEl);

    this.input.onPause = () => this.togglePause();
    this.input.onDebug = () => {
      this.debug = !this.debug;
      this.debugEl.style.display = this.debug ? "block" : "none";
    };
    this.input.onNumber = (n) => {
      const c = this.world.pending;
      if (!c || this.paused) return;
      const count = c.kind === "levelup" ? c.options.length : c.kind === "event" ? c.options.length : c.kind === "chest" ? c.items.length : this.world.items.length;
      if (n - 1 < count) this.choose(n - 1);
    };
    this.input.attach();

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);
    this.handleResize();

    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  private onVisibility = () => {
    if (document.hidden && this.world.phase === "playing") this.setPaused(true);
  };

  private handleResize(): void {
    const r = this.container.getBoundingClientRect();
    this.renderer.resize(r.width, r.height);
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const delta = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.fps = this.fps * 0.9 + (delta > 0 ? 1 / delta : 0) * 0.1;
    const t0 = performance.now();

    if (!this.paused && this.world.phase === "playing") {
      this.acc += delta;
      let steps = 0;
      while (this.acc >= FIXED_DT && steps < 6) {
        const input = this.scriptedInput ?? this.cameraRelative(this.input.read());
        step(this.world, input);
        this.acc -= FIXED_DT;
        steps++;
        if (this.world.phase !== "playing") break;
      }
      if (steps >= 6) this.acc = 0;
    } else {
      this.acc = 0;
      this.input.read(); // drain queued dash presses
    }

    if (!this.settings.screenShake) this.world.screenShake = 0;
    const alpha = this.world.phase === "playing" && !this.paused ? this.acc / FIXED_DT : 1;
    this.renderer.render(this.world, alpha);
    this.frameMs = this.frameMs * 0.9 + (performance.now() - t0) * 0.1;

    const changed = this.world.pending !== this.lastPendingRef || this.world.phase !== this.lastPhase;
    if (changed || now - this.lastUiPush > 100) {
      this.lastPendingRef = this.world.pending;
      this.lastPhase = this.world.phase;
      this.lastUiPush = now;
      this.publish();
    }
    if (this.debug) this.updateDebug();
  };

  /** WASD is screen-relative: rotate it by the camera's yaw into world space. */
  private cameraRelative(i: InputState): InputState {
    const c = Math.cos(CAMERA_YAW);
    const s = Math.sin(CAMERA_YAW);
    return { ...i, moveX: c * i.moveX + s * i.moveZ, moveZ: -s * i.moveX + c * i.moveZ };
  }

  private updateDebug(): void {
    const w = this.world;
    this.debugEl.textContent =
      `FPS ${this.fps.toFixed(0)}  frame ${this.frameMs.toFixed(1)}ms\n` +
      `tick ${w.tick}  seed ${w.seed}\n` +
      `player ${w.player.x.toFixed(2)}, ${w.player.z.toFixed(2)}\n` +
      `enemies ${w.enemies.length}  shots ${w.shots.length}  bullets ${w.enemyBullets.length}\n` +
      `gems ${w.gems.length}  fx ${w.effects.length}  draws ${this.renderer.drawCalls}\n` +
      `mode ${this.settings.renderMode} x${this.settings.pixelScale}`;
  }

  subscribe(fn: (s: UiState) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  private publish(): void {
    const s = this.snapshot();
    for (const fn of this.listeners) fn(s);
  }

  snapshot(): UiState {
    const w = this.world;
    const st = w.stats;
    const boss = w.bossSpawned ? w.enemies.find((e) => e.id === w.bossId) : undefined;
    return {
      phase: w.phase,
      paused: this.paused,
      time: w.time,
      bossTime: BOSS_TIME,
      hp: w.player.hp,
      maxHp: maxHpOf(st),
      level: w.player.level,
      xp: w.player.xp,
      xpNext: xpToNext(w.player.level),
      kills: w.kills,
      dashReady: 1 - w.player.dashCdT / dashCooldown(st),
      weapons: w.weapons.map((x) => ({
        id: x.id,
        name: WEAPON_BY_ID[x.id]?.name ?? x.id,
        level: x.level,
        maxed: x.level >= MAX_WEAPON_LEVEL,
      })),
      items: w.items.map((id) => ITEM_BY_ID[id]).filter((i): i is ItemDef => !!i),
      stats: { ...st },
      derived: {
        dmg: damageMult(st),
        speed: moveSpeed(st),
        cd: cooldownMult(st),
        area: areaMult(st),
        regen: regenOf(st),
        crit: critChance(st),
      },
      mission: w.mission ? { ...w.mission } : null,
      boss: boss ? { label: boss.label, hp: boss.hp, maxHp: boss.maxHp } : null,
      toasts: w.toasts.map((t) => ({ ...t })),
      pending: w.pending,
      seed: w.seed,
      mapMode: this.mapMode,
    };
  }

  choose(index: number): void {
    resolveChoice(this.world, index);
    this.publish();
  }

  togglePause(): void {
    if (this.world.phase === "gameover" || this.world.phase === "victory") return;
    this.setPaused(!this.paused);
  }

  setPaused(p: boolean): void {
    this.paused = p;
    this.publish();
  }

  applySettings(s: Settings): void {
    this.settings = s;
    saveSettings(s);
    this.renderer.setMode(s.renderMode, s.pixelScale);
    this.handleResize();
  }

  restart(seed?: number): void {
    this.world = createWorld(seed ?? Math.floor(Math.random() * 1e9), EVENTS, this.mapMode);
    this.paused = false;
    this.acc = 0;
    this.publish();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.input.detach();
    this.resizeObs.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.renderer.dispose();
    this.debugEl.remove();
  }
}
