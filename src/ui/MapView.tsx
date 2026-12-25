import { WAY } from "../game/map/way";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GameHost, UiState } from "../game/GameHost";
import { mapAngle, mapColors, project, reliefBounds, reliefOf, toPicture } from "../game/map/relief";
import { placeLabels, placesOf } from "../game/map/places";
import { renderEventIcons, type EventIcons } from "../game/render/eventIcons";
import { drawIcon, plainText } from "../game/render/icons";
import { Ground, heightAt } from "../game/simulation/terrain";
import type { MapEvent, World } from "../game/simulation/types";
import { eventMapLabel, eventName } from "../i18n/content";
import { getLang, tr, type Lang } from "../i18n/lang";
import { STAGE_BY_ID, levelTag, type Biome, type StageRef } from "../game/content/stages";
import { Btn } from "./Button";

const INK = "#1d1530";
const YELLOW = "#ffd23f";
const CYAN = "#62e2f5";
const RED = "#ff4d5e";
const FONT = `900 1px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif`;

/** Icons are rendered once per run and language (some props have writing), and shared by both maps. */
const iconCache = new WeakMap<World, { lang: Lang; icons: EventIcons }>();
function iconsOf(world: World): EventIcons {
  const lang = getLang();
  let hit = iconCache.get(world);
  if (!hit || hit.lang !== lang) iconCache.set(world, (hit = { lang, icons: renderEventIcons(world.mapEvents.map((e) => e.def)) }));
  return hit.icons;
}

/** Map labels without the picture used on the signs in the world. */
const shortLabel = (e: MapEvent) => plainText(eventMapLabel(e.def));
const metres = (w: World, e: MapEvent) => Math.round(Math.hypot(e.x - w.player.x, e.z - w.player.z));

type Ctx = CanvasRenderingContext2D;

function dot(g: Ctx, x: number, y: number, r: number, fill: string, edge = INK, width = 1.5): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = edge;
  g.lineWidth = width;
  g.stroke();
}

function arrow(g: Ctx, x: number, y: number, angle: number, r: number, fill: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.beginPath();
  g.moveTo(r, 0);
  g.lineTo(-r * 0.75, r * 0.75);
  g.lineTo(-r * 0.35, 0);
  g.lineTo(-r * 0.75, -r * 0.75);
  g.closePath();
  g.lineJoin = "round";
  g.strokeStyle = "#fff";
  g.lineWidth = 6;
  g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
  g.restore();
}

function glyph(g: Ctx, text: string, x: number, y: number, size: number, fill = "#fff"): void {
  g.font = FONT.replace("1px", `${size}px`);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

const PICKUP_ICON = { chest: "gift", supply: "can", heal: "heart", magnet: "magnet", red: "paw" } as const;

/**
 * Everything that moves. `at` turns a world position into canvas pixels;
 * the minimap skips what falls outside its circle.
 */
function drawLive(g: Ctx, w: World, at: (x: number, z: number) => { x: number; y: number }, visible: (x: number, y: number) => boolean): void {
  const m = w.mission;
  if (m?.kind === "glowZone") {
    const b = w.buildings.find((x) => x.id === m.buildingId);
    if (b) {
      const hw = b.rect.w / 2 + m.zoneRadius;
      const hd = b.rect.d / 2 + m.zoneRadius;
      g.beginPath();
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const p = at(b.rect.x + sx * hw, b.rect.z + sz * hd);
        g.lineTo(p.x, p.y);
      }
      g.closePath();
      g.fillStyle = "#62e2f566";
      g.fill();
      g.strokeStyle = CYAN;
      g.lineWidth = 3;
      g.stroke();
    }
  }
  for (const e of w.enemies) {
    if (e.dead || e.elite || e.boss) continue;
    const p = at(e.x, e.z);
    if (!visible(p.x, p.y)) continue;
    g.fillStyle = INK;
    g.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
    g.fillStyle = RED;
    g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
  }
  for (const k of w.pickups) {
    const p = at(k.x, k.z);
    if (!k.dead && visible(p.x, p.y)) drawIcon(g, PICKUP_ICON[k.kind], p.x, p.y, 24);
  }
  if (w.portal) {
    const p = at(w.portal.x, w.portal.z);
    if (visible(p.x, p.y)) for (const [r, c] of [[11, "#a974ff"], [6, CYAN]] as const) dot(g, p.x, p.y, r, c, "#fff", 2);
  }
  for (const e of w.enemies) {
    if (e.dead || !(e.elite || e.boss)) continue;
    const p = at(e.x, e.z);
    if (!visible(p.x, p.y)) continue;
    const r = e.boss ? 10 : 7;
    dot(g, p.x, p.y, r, e.boss ? "#dd3340" : "#ff9f1a", "#fff", 2);
    if (e.boss) drawIcon(g, "skull", p.x, p.y, 24);
    else glyph(g, "!", p.x, p.y + 0.5, r * 1.4);
  }
}

// ---------------------------------------------------------------- minimap

const MINI = 168; // css pixels
const MINI_UNITS = 21; // world units from the centre to the rim

function drawMini(canvas: HTMLCanvasElement, w: World, tracked: number, now: number): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = Math.round(MINI * dpr);
  if (canvas.width !== px) canvas.width = canvas.height = px;
  const g = canvas.getContext("2d");
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, MINI, MINI);
  const c = MINI / 2;
  const R = c - 9;
  const k = R / MINI_UNITS;
  const me = project(w.player.x, w.player.z, heightAt(w.terrain, w.player.x, w.player.z));
  const at = (x: number, z: number) => {
    const p = project(x, z, heightAt(w.terrain, x, z));
    return { x: c + (p.x - me.x) * k, y: c + (p.y - me.y) * k };
  };

  g.save();
  g.beginPath();
  g.arc(c, c, R, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = "#2c2347";
  g.fillRect(0, 0, MINI, MINI);
  const { canvas: pic, bounds: b } = reliefOf(w.terrain, w.buildings);
  g.imageSmoothingQuality = "high";
  g.drawImage(pic, c + (b.left - me.x) * k, c + (b.top - me.y) * k, b.w * k, b.h * k);
  drawLive(g, w, at, (x, y) => Math.hypot(x - c, y - c) < R + 6);
  g.restore();

  // sticker rim: ink, white, ink
  for (const [width, color] of [[9, INK], [5, "#fff"]] as const) {
    g.beginPath();
    g.arc(c, c, R, 0, Math.PI * 2);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  }

  // things worth walking to stay on the rim when they are out of range
  const icons = iconsOf(w);
  const pulse = 1 + Math.sin(now / 220) * 0.1;
  const rim = (x: number, z: number) => {
    const p = at(x, z);
    const dx = p.x - c;
    const dy = p.y - c;
    const d = Math.hypot(dx, dy);
    const max = R - 13;
    const out = d > max;
    const s = out ? max / d : 1;
    return { x: c + dx * s, y: c + dy * s, out, a: Math.atan2(dy, dx) };
  };
  const live = w.mapEvents.filter((e) => !e.used).sort((a, z) => Number(a.id === tracked) - Number(z.id === tracked));
  for (const e of live) {
    const p = rim(e.x, e.z);
    const mine = e.id === tracked;
    if (p.out) arrow(g, c + Math.cos(p.a) * (R - 1), c + Math.sin(p.a) * (R - 1), p.a, mine ? 8 : 5.5, mine ? YELLOW : "#fff");
    const size = (p.out ? 24 : 32) * (mine ? 1.2 * pulse : 1);
    if (mine) dot(g, p.x, p.y, size * 0.58, YELLOW, INK, 2);
    const icon = icons.get(e.def.id);
    if (icon) g.drawImage(icon, p.x - size / 2, p.y - size / 2, size, size);
    else {
      dot(g, p.x, p.y, 8, e.def.color, "#fff", 2);
      glyph(g, "!", p.x, p.y + 0.5, 12);
    }
  }
  const m = w.mission;
  const goal =
    w.portal ? { ...w.portal, color: WAY.portal } : m?.kind === "glowZone" ? { x: m.zoneX, z: m.zoneZ, color: WAY.zone } : m?.kind === "elite" ? { ...w.enemies.find((e) => e.id === m.eliteId), color: WAY.elite } : w.bossSpawned ? { ...w.enemies.find((e) => e.id === w.bossId), color: "#dd3340" } : null;
  if (goal?.x !== undefined && goal.z !== undefined) {
    const p = rim(goal.x, goal.z);
    if (p.out) arrow(g, c + Math.cos(p.a) * (R - 6), c + Math.sin(p.a) * (R - 6), p.a, 10 * pulse, goal.color);
  }
  arrow(g, c, c, mapAngle(w.player.facing), 9, YELLOW);
}

export function MiniMap({ host, tracked }: { host: GameHost; tracked: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const trackedRef = useRef(tracked);
  trackedRef.current = tracked;
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 30 || !ref.current) return; // about 30 fps is enough here
      last = now;
      drawMini(ref.current, host.world, trackedRef.current, now);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [host]);
  const target = host.world.mapEvents.find((e) => e.id === tracked);
  return (
    <div className="minimap">
      <Btn variant="bare" sound="none" title={tr("打开大地图 (M)", "Open the map (M)")} aria-label={tr("打开大地图", "Open the map")} onClick={() => host.toggleMap()}>
        <canvas ref={ref} />
        <kbd>M</kbd>
      </Btn>
      {target && (
        <div className="mm-target">
          {shortLabel(target)} · {metres(host.world, target)} {tr("米", "m")}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- big map

const stageTitle = (r: StageRef) => `${levelTag(r)} ${tr(STAGE_BY_ID[r.stage].name.zh, STAGE_BY_ID[r.stage].name.en)}`;

type LegendRow = [Ground, string, string];
const STAIRS: LegendRow = [Ground.Stairs, "楼梯", "Stairs"];
const LEGEND: Record<Biome, LegendRow[]> = {
  city: [[Ground.Road, "马路", "Road"], STAIRS, [Ground.Grass, "草地", "Grass"], [Ground.Water, "河，不能走", "River, can't cross"]],
  forest: [[Ground.Road, "小路", "Trail"], STAIRS, [Ground.Grass, "丛林", "Jungle"], [Ground.Water, "河，不能走", "River, can't cross"]],
  office: [[Ground.Road, "走道", "Walkway"], STAIRS, [Ground.Grass, "人造草皮", "Fake lawn"], [Ground.Water, "打翻的咖啡，不能走", "Spilled coffee, can't cross"]],
};

/** Shifts a centred label sideways so a narrow map does not cut it off. */
function keepIn(x: number, text: string, width: number): number {
  const half = [...text].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 6 : 3.5), 13);
  return Math.max(half, Math.min(width - half, x));
}

export function BigMap({ ui, host }: { ui: UiState; host: GameHost }) {
  const w = host.world;
  const ref = useRef<HTMLCanvasElement>(null);
  const bounds = useMemo(() => reliefBounds(w.terrain), [w]);
  const places = useMemo(() => placesOf(w), [w, ui]); // names follow the language
  const lang = getLang();
  const icons = useMemo(() => new Map([...iconsOf(w)].map(([id, c]) => [id, c.toDataURL()])), [w, lang]);
  const colors = useMemo(() => mapColors(w.terrain), [w]);
  const aspect = bounds.w / bounds.h;
  const [size, setSize] = useState({ w: 800, h: 800 / aspect });

  // the game waits while the map is open, so one drawing per size is enough
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      const g = canvas.getContext("2d");
      if (!g || !cw) return;
      setSize((s) => (s.w === cw && s.h === ch ? s : { w: cw, h: ch }));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.imageSmoothingQuality = "high";
      g.drawImage(reliefOf(w.terrain, w.buildings).canvas, 0, 0, cw, ch);
      const at = (x: number, z: number) => {
        const p = toPicture(w.terrain, x, z);
        return { x: p.u * cw, y: p.v * ch };
      };
      drawLive(g, w, at, () => true);
    };
    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(canvas);
    return () => obs.disconnect();
  }, [w]);

  const pos = (x: number, z: number): React.CSSProperties => {
    const p = toPicture(w.terrain, x, z);
    return { left: `${p.u * 100}%`, top: `${p.v * 100}%` };
  };
  const px = (p: { x: number; z: number }) => {
    const q = toPicture(w.terrain, p.x, p.z);
    return { x: q.u * size.w, y: q.v * size.h };
  };
  // keep area names clear of the event pins (icon plus name tag) and the player
  const phone = size.w < 480; // smaller pins there, without name tags
  const taken = w.mapEvents.map((e) => {
    const p = px(e);
    return phone ? { x: p.x, y: p.y - 7, w: 36, h: 38 } : { x: p.x, y: p.y - 4, w: 58, h: 76 };
  });
  const me = px(w.player);
  taken.push({ x: me.x, y: me.y + 12, w: 40, h: 64 });
  const labels = placeLabels(places.map((p) => ({ ...px(p), text: p.name + (p.level ? " +0" : "") })), taken);
  const events = [...w.mapEvents].sort((a, b) => Number(a.used) - Number(b.used) || metres(w, a) - metres(w, b));
  const left = events.filter((e) => !e.used).length;
  const icon = (e: MapEvent) => (icons.get(e.def.id) ? <img src={icons.get(e.def.id)} alt="" /> : <span className="noicon">!</span>);

  return (
    <div className="overlay mapwrap" onClick={(e) => e.target === e.currentTarget && host.toggleMap()}>
      <div className="bigmap sheet" role="dialog" aria-label={tr("地图", "Map")}>
        <div className="bm-head">
          <span className="kicker">{tr("地图", "MAP")}</span>
          <h2>{ui.stage ? stageTitle(ui.stage) : ui.mapMode === "city" ? tr("城市区", "City District") : tr("测试区", "Test area")}</h2>
          <Btn sound="none" hint="M" onClick={() => host.toggleMap()}>{tr("关闭", "Close")}</Btn>
        </div>
        <div className="bm-grid">
          <div className="bm-board">
            <div className="bm-pic" style={{ "--ar": aspect } as React.CSSProperties}>
              <canvas ref={ref} />
              {places.map((p, i) => (
                <span key={p.key} className="bm-place" style={{ left: phone ? keepIn(labels[i]?.x ?? 0, p.name, size.w) : labels[i]?.x, top: labels[i]?.y }}>
                  {p.name}
                  {p.level !== 0 && <i>{p.level > 0 ? `+${p.level}` : `−${-p.level}`}</i>}
                </span>
              ))}
              {[...events].reverse().map((e) => (
                <Btn
                  key={e.id}
                  variant="bare"
                  className={`bm-pin ${e.used ? "used" : ""} ${e.id === ui.tracked ? "tracked" : ""}`}
                  style={pos(e.x, e.z)}
                  disabled={e.used}
                  title={eventName(e.def)}
                  onClick={() => host.track(e.id)}
                >
                  {icon(e)}
                  <span>{e.used ? "✓" : shortLabel(e)}</span>
                </Btn>
              ))}
              <span className="bm-me" style={pos(w.player.x, w.player.z)}>
                <svg width="30" height="30" viewBox="-15 -15 30 30" style={{ transform: `rotate(${mapAngle(w.player.facing)}rad)` }} aria-hidden>
                  <path d="M12 0 L-9 9 L-4 0 L-9 -9 Z" fill={YELLOW} stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
                  <path d="M12 0 L-9 9 L-4 0 L-9 -9 Z" fill={YELLOW} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
                </svg>
                <b>{tr("你", "You")}</b>
              </span>
            </div>
          </div>
          <div className="bm-side">
            <h3>{tr("事件", "Events")} <small>{tr(`还有 ${left} 个`, `${left} left`)}</small></h3>
            <div className="bm-list">
              {events.map((e) => (
                <Btn key={e.id} tile on={e.id === ui.tracked} disabled={e.used} className={e.used ? "used" : ""} onClick={() => host.track(e.id)}>
                  {icon(e)}
                  <span className="nm">
                    {eventName(e.def)}
                    <small>{e.used ? tr("已完成", "Done") : e.id === ui.tracked ? tr(`追踪中 · ${metres(w, e)} 米`, `Tracking · ${metres(w, e)} m`) : `${metres(w, e)} ${tr("米", "m")}`}</small>
                  </span>
                </Btn>
              ))}
            </div>
            <p className="bm-tip">{tr("点一个事件，小地图会一直指着它。", "Pick an event and the minimap will keep pointing to it.")}</p>
            <div className="bm-legend">
              {LEGEND[w.terrain.biome ?? "city"].map(([k, zh, en]) => (
                <span key={k}><i style={{ background: colors[k] }} />{tr(zh, en)}</span>
              ))}
              <span><i className="lv">+1</i>{tr("高低层，走楼梯", "Height, use stairs")}</span>
              <span><i className="foe" />{tr("敌人", "Enemy")}</span>
              <span><i className="elite">!</i>{tr("精英", "Elite")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
