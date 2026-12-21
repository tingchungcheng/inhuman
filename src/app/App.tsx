import { useEffect, useRef, useState } from "react";
import { GameHost, loadSettings, type Settings, type UiState } from "../game/GameHost";
import { Hud } from "../ui/Hud";
import { MainMenu } from "../ui/MainMenu";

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

export function App() {
  const [screen, setScreen] = useState<"menu" | "game">("menu");
  const [settings, setSettings] = useState<Settings>(loadSettings);

  return screen === "menu" ? (
    <MainMenu settings={settings} onSettings={setSettings} onStart={() => setScreen("game")} />
  ) : (
    <Game settings={settings} onSettings={setSettings} onQuit={() => setScreen("menu")} />
  );
}

function Game(props: { settings: Settings; onSettings: (s: Settings) => void; onQuit: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const hostRef = useRef<GameHost | null>(null);
  const [ui, setUi] = useState<UiState | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const host = new GameHost(ref.current, props.settings, seedFromUrl());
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
