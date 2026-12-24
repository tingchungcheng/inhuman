import { afterEach, describe, expect, it } from "vitest";
import { loadSettings, saveSettings } from "../src/game/GameHost";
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
});
