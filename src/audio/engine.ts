import tracks from "../assets/audio/tracks.json";

/**
 * Plays the game's music and sound effects. Every sound exists twice: "bit"
 * (8-bit, for the pixel renderer) and "normal" (real instruments, for full 3D).
 * Both versions of a song share the same score and tempo, so `setStyle` can
 * cross-fade to the other version at the same spot in the song.
 */
export type AudioStyle = "bit" | "normal";
export type MusicId = "menu" | "battle_cat" | "battle_kl" | "boss" | "cozy";
export type JingleId = "victory" | "gameover";

const FILES = import.meta.glob<string>("../assets/audio/*/*/*.mp3", { eager: true, query: "?url", import: "default" });
const urlOf = (style: AudioStyle, kind: "music" | "sfx", name: string): string | undefined => FILES[`../assets/audio/${style}/${kind}/${name}.mp3`];

/** Per-sound level and the shortest gap between two plays (seconds). Unlisted: 0.6 and 0.05. */
const MIX: Record<string, { gain: number; gap?: number }> = {
  hover: { gain: 0.14, gap: 0.04 },
  click: { gain: 0.35 },
  open: { gain: 0.35 },
  back: { gain: 0.35 },
  start: { gain: 0.5 },
  blip: { gain: 0.16, gap: 0.075 },
  shoot: { gain: 0.24, gap: 0.09 },
  launch: { gain: 0.32, gap: 0.12 },
  swing: { gain: 0.3, gap: 0.12 },
  beam: { gain: 0.34, gap: 0.2 },
  nova: { gain: 0.42, gap: 0.2 },
  strike: { gain: 0.36, gap: 0.12 },
  hiss: { gain: 0.2, gap: 0.3 },
  plop: { gain: 0.4, gap: 0.15 },
  zoom: { gain: 0.32, gap: 0.3 },
  meow: { gain: 0.3, gap: 3.5 },
  explode: { gain: 0.42, gap: 0.1 },
  hit: { gain: 0.2, gap: 0.055 },
  crit: { gain: 0.32, gap: 0.09 },
  kill: { gain: 0.28, gap: 0.07 },
  gem: { gain: 0.2, gap: 0.05 },
  dash: { gain: 0.45 },
  hurt: { gain: 0.8, gap: 0.2 },
  danger: { gain: 0.6 },
  pick: { gain: 0.45 },
  rankup: { gain: 0.45, gap: 0.15 },
  rankdown: { gain: 0.4, gap: 0.15 },
  mythic: { gain: 0.95 },
  timestop: { gain: 0.95 },
  descend: { gain: 0.9 },
  nuke: { gain: 0.95 },
  warning: { gain: 0.85 },
};
const MAX_VOICES = 24;
/** Decoded songs kept in memory (each is 10-20 MB). */
const MAX_SONGS = 4;
const OPEN_HZ = 20000;

interface Playing {
  id: MusicId;
  style: AudioStyle;
  src: AudioBufferSourceNode;
  gain: GainNode;
  /** Context time at which the loop was at position 0. */
  zero: number;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private filter!: BiquadFilterNode;
  private style: AudioStyle = "bit";
  private volumes = { music: 0.5, sfx: 0.6 };
  private muffled = false;
  private songs = new Map<string, Promise<AudioBuffer | null>>();
  private effects = new Map<string, { buf: AudioBuffer; skip: number } | null>();
  private lastPlay = new Map<string, number>();
  private voices = 0;
  private cueing: { name: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;

  /** What should be playing; the source follows once its file is ready. */
  private want: { id: MusicId; at: number } | null = null;
  private now: Playing | null = null;
  private positions = new Map<MusicId, number>();
  private jingleSrc: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** Bumped on every music change so a late download can't start an old song. */
  private ticket = 0;

  constructor() {
    if (typeof window === "undefined") return;
    // browsers only allow sound after a click or key press
    for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, this.unlock, { capture: true });
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      void (document.hidden ? this.ctx.suspend() : this.ctx.resume());
    });
  }

  private unlock = () => {
    if (this.ctx) {
      if (this.ctx.state !== "running") void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return; // no audio device: the game stays silent
    }
    const c = this.ctx;
    void c.resume();
    const comp = c.createDynamicsCompressor(); // keeps busy fights from clipping
    comp.threshold.value = -10;
    comp.ratio.value = 6;
    comp.connect(c.destination);
    this.filter = c.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = this.muffled ? 650 : OPEN_HZ;
    this.musicBus = c.createGain();
    this.sfxBus = c.createGain();
    this.musicBus.connect(this.filter).connect(comp);
    this.sfxBus.connect(comp);
    this.applyVolumes(0);
    this.loadEffects();
    if (this.want) void this.startWanted(0.6);
  };

  // ------------------------------------------------------------ settings

  setStyle(style: AudioStyle): void {
    if (style === this.style) return;
    this.style = style;
    if (!this.ctx) return;
    this.loadEffects();
    if (this.want) void this.startWanted(0.35);
  }

  setVolumes(v: { music?: number; sfx?: number }): void {
    Object.assign(this.volumes, v);
    this.applyVolumes(0.05);
  }

  private applyVolumes(ramp: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const curve = (x: number) => Math.max(0, Math.min(1, x)) ** 1.5; // feels even to the ear
    this.musicBus.gain.setTargetAtTime(curve(this.volumes.music) * (this.cueing ? 0.1 : this.muffled ? 0.75 : 1), t, ramp + 0.001);
    this.sfxBus.gain.setTargetAtTime(curve(this.volumes.sfx) * 1.5, t, ramp + 0.001);
  }

  /** Dull the music behind pause menus, choices and time stops. */
  setMuffled(on: boolean): void {
    if (on === this.muffled) return;
    this.muffled = on;
    if (!this.ctx) return;
    this.filter.frequency.setTargetAtTime(on ? 650 : OPEN_HZ, this.ctx.currentTime, on ? 0.06 : 0.12);
    this.applyVolumes(0.08);
  }

  // --------------------------------------------------------------- files

  private async decode(url: string | undefined): Promise<AudioBuffer | null> {
    if (!url || !this.ctx) return null;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      return await this.ctx.decodeAudioData(await res.arrayBuffer());
    } catch {
      return null;
    }
  }

  private song(style: AudioStyle, id: MusicId | JingleId): Promise<AudioBuffer | null> {
    const key = `${style}/${id}`;
    const hit = this.songs.get(key);
    const p =
      hit ??
      this.decode(urlOf(style, "music", id)).then((b) => {
        if (!b) this.songs.delete(key); // try again next time
        return b;
      });
    this.songs.delete(key); // re-insert: the map is ordered by last use
    this.songs.set(key, p);
    for (const k of this.songs.keys()) {
      if (this.songs.size <= MAX_SONGS) break;
      this.songs.delete(k);
    }
    return p;
  }

  private loadEffects(): void {
    const prefix = `../assets/audio/${this.style}/sfx/`;
    for (const [path, url] of Object.entries(FILES)) {
      if (!path.startsWith(prefix) || this.effects.has(path)) continue;
      this.effects.set(path, null);
      void this.decode(url).then((buf) => {
        if (!buf) return void this.effects.delete(path);
        // skip the encoder's leading silence so effects are on time
        const d = buf.getChannelData(0);
        let i = 0;
        while (i < d.length && Math.abs(d[i]!) < 0.003) i++;
        this.effects.set(path, { buf, skip: i < d.length ? i / buf.sampleRate : 0 });
      });
    }
  }

  // --------------------------------------------------------------- music

  /** Loop a song. It resumes where it last stopped unless `restart` is set. Null stops the music. */
  playMusic(id: MusicId | null, opts: { restart?: boolean; fade?: number } = {}): void {
    if (opts.restart && id) this.positions.delete(id);
    if (!opts.restart && this.want?.id === id) return;
    if (!id && !this.want) return;
    this.ticket++;
    this.stopJingle();
    this.want = id ? { id, at: 0 } : null;
    if (!this.ctx) return;
    if (id) void this.startWanted(opts.fade ?? 0.5, opts.restart);
    else this.fadeOut(opts.fade ?? 0.5);
  }

  /** Play a short tune once, then loop `next`. */
  jingle(id: JingleId, next: MusicId): void {
    const mine = ++this.ticket;
    const c = this.ctx;
    this.stopJingle();
    this.positions.delete(next);
    if (!c) {
      this.want = { id: next, at: 0 };
      return;
    }
    this.want = { id: next, at: c.currentTime + tracks[id].length + 0.4 };
    this.fadeOut(0.15);
    void this.song(this.style, id).then((buf) => {
      if (mine !== this.ticket) return;
      if (buf) {
        const src = c.createBufferSource();
        const gain = c.createGain();
        src.buffer = buf;
        src.connect(gain).connect(this.musicBus);
        src.start();
        this.jingleSrc = { src, gain };
      }
      if (this.want) this.want.at = buf ? c.currentTime + tracks[id].length + 0.4 : 0;
      void this.startWanted(1.2);
    });
  }

  private stopJingle(): void {
    if (!this.jingleSrc || !this.ctx) return;
    const { src, gain } = this.jingleSrc;
    this.jingleSrc = null;
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    src.stop(this.ctx.currentTime + 0.5);
  }

  private position(p: Playing): number {
    const len = tracks[p.id].length;
    return (((this.ctx!.currentTime - p.zero) % len) + len) % len;
  }

  private fadeOut(fade: number): void {
    const p = this.now;
    if (!p || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (p.zero < t) this.positions.set(p.id, this.position(p));
    this.now = null;
    p.gain.gain.cancelScheduledValues(t);
    p.gain.gain.setTargetAtTime(0, t, fade / 3);
    p.src.stop(t + fade * 2);
  }

  private async startWanted(fade: number, restart = false): Promise<void> {
    const c = this.ctx;
    const want = this.want;
    if (!c || !want) return;
    const { style, ticket } = this;
    const buf = await this.song(style, want.id);
    if (!buf || style !== this.style || ticket !== this.ticket || this.want !== want) return;
    const old = this.now;
    if (!restart && old?.id === want.id && old.style === style) return;

    const track = tracks[want.id];
    const when = Math.max(c.currentTime + 0.02, want.at);
    // same song in the other style: carry on from the same spot
    let pos = this.positions.get(want.id) ?? 0;
    if (!restart && old?.id === want.id) pos = old.zero < when ? (when - old.zero) % track.length : 0;
    this.fadeOut(fade);
    const src = c.createBufferSource();
    const gain = c.createGain();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = track.start;
    src.loopEnd = track.start + track.length;
    src.connect(gain).connect(this.musicBus);
    gain.gain.setValueAtTime(0, when);
    gain.gain.setTargetAtTime(1, when, fade / 3);
    src.start(when, track.start + pos);
    this.now = { id: want.id, style, src, gain, zero: when - pos };
    // get the other version ready so switching render mode is instant
    void this.song(style === "bit" ? "normal" : "bit", want.id);
  }

  // ------------------------------------------------------------- effects

  play(name: string, opts: { rate?: number; gain?: number; vary?: boolean } = {}): void {
    const c = this.ctx;
    if (!c || c.state !== "running" || this.volumes.sfx <= 0 || this.voices >= MAX_VOICES) return;
    const mix = MIX[name];
    const t = c.currentTime;
    if (t - (this.lastPlay.get(name) ?? -9) < (mix?.gap ?? 0.05)) return;
    const s = this.effects.get(`../assets/audio/${this.style}/sfx/${name}.mp3`);
    if (!s) return;
    this.lastPlay.set(name, t);
    const src = c.createBufferSource();
    const g = c.createGain();
    src.buffer = s.buf;
    src.playbackRate.value = (opts.rate ?? 1) * (opts.vary ? 0.94 + Math.random() * 0.12 : 1);
    g.gain.value = (mix?.gain ?? 0.6) * (opts.gain ?? 1);
    src.connect(g).connect(this.sfxBus);
    this.voices++;
    src.onended = () => {
      this.voices--;
      g.disconnect();
    };
    src.start(t, s.skip);
  }

  /**
   * One long sound that belongs to a film: call it every frame with the film's
   * second. It joins in at that point (after a pause), the music steps back for
   * it, and null ends it early.
   */
  cue(name: string | null, at = 0): void {
    const c = this.ctx;
    if (!c || (this.cueing?.name ?? null) === name) return;
    if (this.cueing) {
      const { src, gain } = this.cueing;
      this.cueing = null;
      gain.gain.setTargetAtTime(0, c.currentTime, 0.12);
      src.stop(c.currentTime + 0.8);
      this.applyVolumes(0.3);
    }
    const s = name ? this.effects.get(`../assets/audio/${this.style}/sfx/${name}.mp3`) : null;
    if (!name || !s || c.state !== "running" || this.volumes.sfx <= 0) return;
    const src = c.createBufferSource();
    const gain = c.createGain();
    src.buffer = s.buf;
    gain.gain.value = MIX[name]?.gain ?? 0.6;
    src.connect(gain).connect(this.sfxBus);
    src.onended = () => gain.disconnect();
    src.start(c.currentTime, s.skip + at);
    this.lastPlay.set(name, c.currentTime);
    this.cueing = { name, src, gain };
    this.applyVolumes(0.08);
  }

  /** For tests and debugging. */
  debug() {
    return {
      state: this.ctx?.state ?? "locked",
      style: this.style,
      muffled: this.muffled,
      want: this.want?.id ?? null,
      playing: this.now ? { id: this.now.id, style: this.now.style, pos: this.position(this.now) } : null,
      played: [...this.lastPlay.keys()],
      loaded: [...this.effects.entries()].filter(([, v]) => v).length,
    };
  }
}

export const audio = new AudioEngine();

/** The audio style that goes with a render mode. */
export const styleFor = (renderMode: "pixel" | "3d"): AudioStyle => (renderMode === "pixel" ? "bit" : "normal");

// Dev server only: hot-swapping this file would leave the old engine playing with
// nothing connected to its volume (the mute button would seem broken), so reload.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
