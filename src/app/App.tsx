import { useEffect, useRef, useState } from "react";
import { GameHost, loadSettings, type Settings, type UiState } from "../game/GameHost";
import { Hud } from "../ui/Hud";
import { MainMenu } from "../ui/MainMenu";
import type { MapMode } from "../game/simulation/mapgen";
import type { Theme } from "../game/content/theme";

declare global {
  interface Window {
    __game?: GameHost;
  }
}

function seedFromUrl(): number | undefined {
  const v = new URLSearchParams(window.location.search).get("seed");
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

function modeFromUrl(): MapMode | null {
  const q = new URLSearchParams(window.location.search);
  if (q.has("city")) return "city";
  if (q.has("proto")) return "proto";
  return null;
}

function themeFromUrl(): Theme {
  return new URLSearchParams(window.location.search).has("kl") ? "kl" : "cat";
}

export function App() {
  const [screen, setScreen] = useState<"menu" | "game">(modeFromUrl() ? "game" : "menu");
  const [mapMode, setMapMode] = useState<MapMode>(modeFromUrl() ?? "city");
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [theme, setThemeState] = useState<Theme>(themeFromUrl);

  return screen === "menu" ? (
    <MainMenu
      settings={settings}
      onSettings={setSettings}
      onStart={(m, t) => {
        setMapMode(m);
        setThemeState(t);
        setScreen("game");
      }}
    />
  ) : (
    <Game settings={settings} mapMode={mapMode} theme={theme} onSettings={setSettings} onQuit={() => setScreen("menu")} />
  );
}

function Game(props: { settings: Settings; mapMode: MapMode; theme: Theme; onSettings: (s: Settings) => void; onQuit: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const hostRef = useRef<GameHost | null>(null);
  const [ui, setUi] = useState<UiState | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const host = new GameHost(ref.current, props.settings, seedFromUrl(), props.mapMode, { theme: props.theme });
    hostRef.current = host;
    window.__game = host;
    const unsub = host.subscribe(setUi);
    return () => {
      unsub();
      host.dispose();
      hostRef.current = null;
      delete window.__game;
    };
    // The host is created once per game screen; settings changes go through applySettings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeSettings = (s: Settings) => {
    props.onSettings(s);
    hostRef.current?.applySettings(s);
  };

  return (
    <div className="game-root">
      <div className="game-canvas" ref={ref} />
      {ui && hostRef.current && (
        <Hud ui={ui} host={hostRef.current} settings={props.settings} onSettings={changeSettings} onQuit={props.onQuit} />
      )}
    </div>
  );
}
