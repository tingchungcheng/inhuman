import { afterEach, describe, expect, it } from "vitest";
import { loadSettings, outputVolumes, saveSettings } from "../src/game/GameHost";
import { setLang } from "../src/i18n/lang";

const g = globalThis as { localStorage?: unknown };
const before = g.localStorage;

function fakeStorage(data: Record<string, string>): Record<string, string> {
  g.localStorage = {
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
  return data;
}

describe("settings", () => {
  afterEach(() => {
    g.localStorage = before;
    setLang("zh");
  });

  it("keeps settings saved before the game was renamed", () => {
    const data = fakeStorage({ "kl-meme-mayhem.settings.v1": JSON.stringify({ renderMode: "3d", volume: 0.2 }) });
    const s = loadSettings();
    expect(s).toMatchObject({ renderMode: "3d", volume: 0.2 });
    saveSettings({ ...s, volume: 0.9 });
    expect(data["inhuman.settings.v1"]).toBeDefined();
    expect(loadSettings().volume).toBe(0.9);
  });

  it("mute silences music and effects, and unmuting restores both volumes", () => {
    fakeStorage({});
    const s = { ...loadSettings(), volume: 0.3, musicVolume: 0.8 };
    expect(outputVolumes({ ...s, muted: true })).toEqual({ music: 0, sfx: 0 });
    expect(outputVolumes({ ...s, muted: false })).toEqual({ music: 0.8, sfx: 0.3 });
  });

  it("music is quieter on the character creator, and muting still silences it", () => {
    fakeStorage({});
    const s = { ...loadSettings(), volume: 0.3, musicVolume: 0.8 };
    const calm = outputVolumes(s, true);
    expect(calm.music).toBeGreaterThan(0);
    expect(calm.music).toBeLessThan(outputVolumes(s).music);
    expect(calm.sfx).toBe(0.3);
    expect(outputVolumes({ ...s, muted: true }, true)).toEqual({ music: 0, sfx: 0 });
  });

  it("someone who pressed the old mute button stays muted", () => {
    fakeStorage({ "inhuman.settings.v1": JSON.stringify({ volume: 0, musicVolume: 0.5 }) });
    expect(loadSettings()).toMatchObject({ muted: true, volume: 0.6, musicVolume: 0.5 });
  });

  it("saves without the picture settings get the usual look, and nonsense is ignored", () => {
    fakeStorage({ "inhuman.settings.v1": JSON.stringify({ quality: "ultra", fpsLimit: 7 }) });
    expect(loadSettings()).toMatchObject({ quality: "high", fpsLimit: 0, showFps: false });
  });
});
