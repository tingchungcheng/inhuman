import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import tracks from "../src/assets/audio/tracks.json";
import { styleFor } from "../src/audio/engine";

const ROOT = "src/assets/audio";
const files = (style: string, kind: string) => readdirSync(`${ROOT}/${style}/${kind}`).sort();

describe("audio", () => {
  it("pixel mode is 8-bit, full 3D is normal", () => {
    expect(styleFor("pixel")).toBe("bit");
    expect(styleFor("3d")).toBe("normal");
  });

  it("every sound exists in both styles", () => {
    expect(files("bit", "sfx")).toEqual(files("normal", "sfx"));
    expect(files("bit", "music")).toEqual(files("normal", "music"));
    for (const id of Object.keys(tracks)) expect(files("bit", "music")).toContain(`${id}.mp3`);
  });

  it("every sound the game plays has a file", () => {
    const used = new Set<string>();
    for (const f of ["src/audio/GameAudio.ts", "src/ui/sfx.ts"]) {
      const src = readFileSync(f, "utf8");
      for (const call of src.matchAll(/audio\.play\(([^;]*)\)/g)) for (const m of call[1]!.matchAll(/"([a-z]+)"/g)) used.add(m[1]!);
      for (const m of src.matchAll(/name: "([a-z]+)"/g)) used.add(m[1]!);
    }
    // string literals in those calls that are conditions, not sound names
    for (const w of ["zawarudo", "karaoke", "kl"]) used.delete(w);
    expect(used.size).toBeGreaterThan(30);
    for (const n of used) expect(existsSync(`${ROOT}/bit/sfx/${n}.mp3`), n).toBe(true);
  });
});
