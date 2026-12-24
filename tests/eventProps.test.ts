import { describe, expect, it } from "vitest";
import { EVENTS_BY_THEME } from "../src/game/content/events";
import { EVENT_PROPS, mysteryProp, propFor, type PropNode } from "../src/game/render/eventProps";
import { hasFlatArt } from "../src/game/render/flatArt";
import { Kit, kitBounds } from "../src/game/render/propKit";

const all = [...EVENTS_BY_THEME.cat, ...EVENTS_BY_THEME.kl];

describe("map event props", () => {
  it("every event in the txt files has its own prop", () => {
    expect(all.filter((e) => !EVENT_PROPS[e.id]).map((e) => e.id)).toEqual([]);
    expect(all.filter((e) => e.prop && !EVENT_PROPS[e.prop]).map((e) => `${e.id}: 素材 ${e.prop}`)).toEqual([]);
  });

  it("an event can borrow a prop, and unknown ones get the mystery box", () => {
    expect(propFor({ id: "brand_new", prop: "lucky_cat", color: "#fff" })).toBe(EVENT_PROPS.lucky_cat);
    expect(propFor({ id: "brand_new", color: "#ff0000" }).nodes).toHaveLength(mysteryProp("#ff0000").nodes.length);
  });

  it("every living thing has its flat picture for Pixel 2.5D", () => {
    const ids: string[] = [];
    const walk = (n: PropNode) => (n.flat && ids.push(n.flat.id), n.kids?.forEach(walk));
    for (const p of Object.values(EVENT_PROPS)) p.nodes.forEach(walk);
    expect(new Set(ids)).toEqual(new Set(["box_cat", "loaf_cat", "spa_cat", "butterfly", "orangutan", "boat_fish"]));
    expect(ids.filter((id) => !hasFlatArt(id))).toEqual([]);
  });

  it("props stay within reach of the trigger circle and under their label", () => {
    const check = (id: string, label: number, n: PropNode, x: number, y: number, z: number) => {
      const [ax, ay, az] = [x + n.at[0], y + n.at[1], z + n.at[2]];
      if (n.build) {
        const k = new Kit();
        n.build(k);
        const b = kitBounds(k);
        expect(Math.max(Math.abs(b.min.x + ax), Math.abs(b.max.x + ax), Math.abs(b.min.z + az), Math.abs(b.max.z + az)), id).toBeLessThan(1.45);
        expect(b.max.y + ay, id).toBeLessThan(label + 0.45);
      }
      for (const kid of n.kids ?? []) check(id, label, kid, ax, ay, az);
    };
    for (const [id, p] of Object.entries(EVENT_PROPS)) for (const n of p.nodes) check(id, p.label, n, 0, 0, 0);
  });
});
