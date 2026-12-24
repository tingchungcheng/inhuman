import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { placeLabels, placesOf } from "../src/game/map/places";
import { mapAngle, project, toPicture } from "../src/game/map/relief";
import { CAMERA_YAW } from "../src/game/render/view";
import { createWorld } from "../src/game/simulation/world";
import { setLang } from "../src/i18n/lang";

describe("maps", () => {
  it("up on the map is up on the screen", () => {
    // the W key moves (−sin, −cos) of the camera yaw, see GameHost.cameraRelative
    const up = project(-Math.sin(CAMERA_YAW), -Math.cos(CAMERA_YAW));
    expect(up.x).toBeCloseTo(0);
    expect(up.y).toBeLessThan(0);
    expect(mapAngle(Math.atan2(-Math.cos(CAMERA_YAW), -Math.sin(CAMERA_YAW)))).toBeCloseTo(-Math.PI / 2);
    // higher ground is drawn higher
    expect(project(0, 0, 2).y).toBeLessThan(project(0, 0, 0).y);
  });

  it("every event, place and corner lies inside the picture, in every map mode", () => {
    for (const mode of ["city", "random", "proto"] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const w = createWorld(seed, EVENTS_BY_THEME.cat, mode);
        const h = w.terrain.half - 0.01;
        const pts = [...w.mapEvents, ...placesOf(w), w.player, { x: h, z: h }, { x: -h, z: h }, { x: h, z: -h }, { x: -h, z: -h }];
        for (const p of pts) {
          const { u, v } = toPicture(w.terrain, p.x, p.z);
          expect(u).toBeGreaterThan(0);
          expect(u).toBeLessThan(1);
          expect(v).toBeGreaterThan(0);
          expect(v).toBeLessThan(1);
        }
      }
    }
  });

  it("names every building and area of the main map in both languages, with its level", () => {
    const w = createWorld(3, EVENTS_BY_THEME.cat, "city");
    const zh = placesOf(w);
    expect(zh.length).toBe(7);
    expect(Object.fromEntries(zh.map((p) => [p.name, p.level]))).toMatchObject({ 停车场: 2, 大学: 1, 购物中心: 0, 河畔公园: -1, 工地: -1 });
    setLang("en");
    for (const p of placesOf(w)) expect(p.name).not.toMatch(/[\u4e00-\u9fff]/);
    setLang("zh");
  });

  it("moves a name off a pin that would cover it", () => {
    const pin = { x: 100, y: 100, w: 58, h: 76 };
    const [far, near] = placeLabels([{ x: 300, y: 300, text: "大学" }, { x: 100, y: 100, text: "工地" }], [pin]);
    expect(far).toMatchObject({ x: 300, y: 300 });
    const clear = Math.abs(near!.x - pin.x) >= (near!.w + pin.w) / 2 || Math.abs(near!.y - pin.y) >= (near!.h + pin.h) / 2;
    expect(clear).toBe(true);
  });
});
