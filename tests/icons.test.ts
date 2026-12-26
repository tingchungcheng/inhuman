import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CAT_ITEMS, CAT_ITEM_ICON } from "../src/game/content/catSkin";
import { plainText, splitIcons } from "../src/game/render/icons";
import { STAT_PICKS } from "../src/game/simulation/progression";

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const files = [...walk("src"), ...walk("content"), "index.html"].filter((f) => /\.(tsx?|css|txt|html)$/.test(f));
const read = (f: string) => readFileSync(f, "utf8");
const names = readdirSync("src/assets/icons").map((f) => f.replace(".png", ""));

describe("pictures instead of emoji", () => {
  it("no emoji anywhere in the game", () => {
    // plain text marks (★ ✓ ✕ ♪ arrows) are fine; phones draw everything below in colour
    const emoji = /(?!♪)[\u{1F000}-\u{1FAFF}\u{FE0F}\u{231A}\u{231B}\u{23E9}-\u{23FF}\u{25B6}\u{25C0}\u{2600}-\u{2604}\u{2614}-\u{26FF}\u{2702}\u{2705}\u{2708}-\u{270F}\u{2728}\u{274C}\u{274E}\u{2753}-\u{2757}\u{2763}\u{2764}\u{2795}-\u{2797}\u{2B1B}\u{2B1C}\u{2B50}\u{2B55}\u{2620}\u{2665}\u{2714}\u{2716}\u{26A0}\u{26A1}\u{2694}\u{2699}]/u;
    const found = files.flatMap((f) => read(f).split("\n").flatMap((l, i) => (emoji.test(l) ? [`${f}:${i + 1} ${l.trim().slice(0, 80)}`] : [])));
    expect(found).toEqual([]);
  });

  it("every picture the game uses exists", () => {
    const have = new Set(names);
    const used = new Set(Object.values(CAT_ITEM_ICON));
    for (const f of files) {
      for (const m of read(f).matchAll(/<Ico[^>]*? n="(\w+)"/g)) used.add(m[1]!);
      for (const line of read(f).split("\n")) {
        // {name} inside a string or a content file; JSX expressions are code
        const texts = f.endsWith(".txt") ? [line] : [...line.matchAll(/"[^"]*"|`[^`]*`/g)].map((m) => m[0].replace(/\$\{[^}]*\}/g, ""));
        for (const t of texts) for (const p of splitIcons(t)) if (typeof p !== "string" && !p.icon.includes(":")) used.add(p.icon);
      }
    }
    expect([...used].filter((n) => !have.has(n) && n !== "name")).toEqual([]);
    expect(used.size).toBeGreaterThan(60);
  });

  it("every picture comes in three sizes", () => {
    const base = names.filter((n) => !n.includes("@"));
    expect(base.length).toBeGreaterThan(100);
    expect([...names].sort()).toEqual(base.flatMap((n) => [n, `${n}@2x`, `${n}@3x`]).sort());
    for (const [i, tag] of ["", "@2x", "@3x"].entries()) {
      const px = base.map((n) => readFileSync(`src/assets/icons/${n}${tag}.png`)).map((b) => `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`);
      expect(new Set(px)).toEqual(new Set([`${64 * (i + 1)}x${64 * (i + 1)}`]));
    }
  });

  it("every cat stage item has a picture", () => {
    expect(Object.keys(CAT_ITEMS).filter((id) => !existsSync(`src/assets/icons/${CAT_ITEM_ICON[id]}.png`))).toEqual([]);
  });

  it("every number that can grow has a picture", () => {
    expect(STAT_PICKS.filter((s) => !names.includes(`stat_${s.stat}`))).toEqual([]);
  });

  it("splits text at its pictures", () => {
    expect(splitIcons("Lv 3 {coin}+20")).toEqual(["Lv 3 ", { icon: "coin" }, "+20"]);
    expect(splitIcons("{hat:banana} x")).toEqual([{ icon: "hat:banana" }, " x"]);
    expect(plainText("{lock} Lv 5")).toBe("Lv 5");
  });
});
