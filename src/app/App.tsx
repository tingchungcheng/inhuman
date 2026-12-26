import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { GameHost, loadSettings, outputVolumes, saveSettings, type RunStart, type Settings, type UiState } from "../game/GameHost";
import { Hud } from "../ui/Hud";
import { GpuNotice } from "../ui/GpuNotice";
import { TrainingPanel } from "../ui/TrainingPanel";
import { MainMenu } from "../ui/MainMenu";
import { LoadingScreen } from "../ui/LoadingScreen";
import { CharacterCreator } from "../ui/CharacterCreator";
import { activeProfile, buildAvatar, loadProfiles, removeProfile, saveProfiles, setPlayerAvatar, upsertProfile, type Profile, type ProfileStore } from "../game/render/avatar";
import { lookFor, setLook } from "../game/render/icons";
import type { MapMode } from "../game/simulation/mapgen";
import { CAMPAIGN, parseStageRef, type StageRef } from "../game/content/stages";
import type { Theme } from "../game/content/theme";
import { Tutorial } from "../ui/Tutorial";
import { loadRun } from "../game/runSave";
import { BondScreen } from "../ui/BondScreen";
import { TalentScreen } from "../ui/TalentScreen";
import { audio, styleFor } from "../audio/engine";
import { wipeTo, whenWipeIdle } from "../ui/wipe";
import { loadCozyArt } from "../ui/cozyArt";
import { loadMeta, saveMeta, type Meta } from "../game/meta";

declare global {
  interface Window {
    __game?: GameHost;
    __audio?: typeof audio;
  }
}

if (typeof window !== "undefined") {
  window.__audio = audio;
  setLook(lookFor(loadSettings().renderMode)); // before the first drawing
}

function seedFromUrl(): number | undefined {
  const v = new URLSearchParams(window.location.search).get("seed");
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

const trainingFromUrl = () => new URLSearchParams(window.location.search).has("training");

const tutorialFromUrl = () => new URLSearchParams(window.location.search).has("tutorial");

/** ?stage=2-1 opens that level directly; ?stage=2-1&boss a few seconds before its boss. */
const stageFromUrl = () => parseStageRef(new URLSearchParams(window.location.search).get("stage"));

function modeFromUrl(): MapMode | null {
  const q = new URLSearchParams(window.location.search);
  if (stageFromUrl()) return "stage";
  if (q.has("city") || tutorialFromUrl()) return "city";
  if (q.has("proto") || trainingFromUrl()) return "proto";
  return null;
}

function themeFromUrl(): Theme {
  return new URLSearchParams(window.location.search).has("kl") ? "kl" : "cat";
}

/** How long the menu takes to slide away (ui.css: .menu2.leaving). */
const MENU_LEAVES_MS = 420;
/** The longest the first loading screen waits for the pictures of the rooms. */
const BOOT_ART_MS = 8000;

type Screen = "boot" | "creator" | "menu" | "game" | "bonds" | "talents";

export function App() {
  const urlMode = modeFromUrl();
  const [store, setStore] = useState<ProfileStore>(() => {
    const st = loadProfiles();
    const a = activeProfile(st);
    if (a) setPlayerAvatar(buildAvatar(a));
    return st;
  });
  const profile = activeProfile(store);
  const commit = (st: ProfileStore) => {
    saveProfiles(st);
    setStore(st);
  };
  const [screen, setScreen] = useState<Screen>(urlMode ? "game" : "boot");
  /** Every change of screen goes behind the icon wipe. */
  const go = (to: Screen, also?: () => void) =>
    wipeTo(() => {
      also?.();
      setScreen(to);
    });
  const [editing, setEditing] = useState<Profile | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>(urlMode ?? "city");
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [theme, setThemeState] = useState<Theme>(themeFromUrl);
  const [training, setTraining] = useState(trainingFromUrl);
  const [tutorial, setTutorial] = useState(tutorialFromUrl);
  /** A new number starts a new game screen, also from inside one. */
  const [round, setRound] = useState(0);
  const [stage, setStage] = useState<StageRef | null>(stageFromUrl);
  const [run, setRun] = useState<RunStart>("test");
  const [bootReady, setBootReady] = useState(false);
  const [meta, setMetaState] = useState<Meta>(loadMeta);
  const setMeta = (m: Meta) => {
    saveMeta(m);
    setMetaState(m);
  };
  /** The game on screen; behind the menu it plays itself. */
  const live = useRef<GameHost | null>(null);
  const [leaving, setLeaving] = useState(false);
  const play = (m: MapMode, t: Theme, tg: boolean, how: RunStart = "test", tut = false) => {
    if (leaving) return;
    const host = live.current;
    if (screen === "menu" && m === "stage" && host?.canBegin(how)) {
      // no loading, no change of screen: the menu slides off the world that is already running
      setLeaving(true);
      host.leaveMenu();
      window.setTimeout(() => {
        host.begin(how, settings);
        setLeaving(false);
        setScreen("game");
      }, MENU_LEAVES_MS);
      return;
    }
    go("game", () => {
      setStage(m === "stage" ? CAMPAIGN[0]! : null);
      setRun(how);
      setTraining(tg);
      setTutorial(tut);
      setMapMode(m);
      setThemeState(t);
      setRound((n) => n + 1);
    });
  };
  const toMenu = (also?: () => void) =>
    go("menu", () => {
      also?.();
      setRound((n) => n + 1);
    });
  // runs write the save file themselves: re-read it whenever we leave a game
  useEffect(() => {
    if (screen !== "game") setMetaState(loadMeta());
  }, [screen]);

  // pictures follow the render mode
  useEffect(() => setLook(lookFor(settings.renderMode)), [settings.renderMode]);
  // sound follows the render mode: 8-bit for pixel, real instruments for full 3D
  useEffect(() => {
    audio.setStyle(styleFor(settings.renderMode));
    audio.setVolumes(outputVolumes(settings));
  }, [settings.renderMode, settings.musicVolume, settings.volume, settings.muted]);
  // in a run, GameAudio picks the music
  useEffect(() => {
    if (screen === "menu" || screen === "creator") audio.playMusic("menu");
    else if (screen === "bonds" || screen === "talents") audio.playMusic("cozy");
  }, [screen]);

  useEffect(() => {
    if (screen !== "boot") return;
    let live = true;
    // a slow connection may go on to the menu; the rooms then wait for their pictures themselves
    const art = Promise.race([loadCozyArt(), new Promise((r) => window.setTimeout(r, BOOT_ART_MS))]);
    void Promise.all([document.fonts?.ready, art]).then(() => live && setBootReady(true));
    return () => {
      live = false;
    };
  }, [screen]);

  if (screen === "boot") {
    return <LoadingScreen ready={bootReady} minMs={1600} onDone={() => setScreen(profile ? "menu" : "creator")} />;
  }
  const notice = (
    <GpuNotice
      low={settings.quality === "low"}
      onLow={() => {
        const s: Settings = { ...settings, quality: "low" };
        saveSettings(s);
        setSettings(s);
      }}
    />
  );
  if (screen === "creator") {
    return (
      <>
        <CharacterCreator
          initial={editing}
          settings={settings}
          onSettings={(s) => {
            saveSettings(s);
            setSettings(s);
          }}
          meta={meta}
          onMeta={setMeta}
          onCancel={store.list.length > 0 ? () => toMenu() : undefined}
          onDone={(p: Profile) => {
            toMenu(() => {
              commit(upsertProfile(store, p));
              setEditing(null);
            });
          }}
        />
        {notice}
      </>
    );
  }
  if (screen === "bonds") return <BondScreen meta={meta} onMeta={setMeta} onBack={() => toMenu()} />;
  const playOn = () => play("stage", "cat", false, loadRun() ? "resume" : "new");
  if (screen === "talents") return <TalentScreen meta={meta} onMeta={setMeta} onBack={() => toMenu()} onStart={playOn} />;
  const menu = screen === "menu" && (
    <MainMenu
      meta={meta}
      leaving={leaving}
      onBonds={() => go("bonds")}
      onTalents={() => go("talents")}
      settings={settings}
      profile={profile}
      profiles={store}
      onEditProfile={(p) => {
        go("creator", () => setEditing(p));
      }}
      onSelectProfile={(id) => commit({ ...store, active: id })}
      onDeleteProfile={(id) => commit(removeProfile(store, id))}
      onSettings={(s) => {
        setSettings(s);
        live.current?.applySettings({ ...s, screenShake: false }, false);
      }}
      onStart={play}
      onTutorial={() => play("city", "cat", false, "test", true)}
    />
  );
  // the menu and the run are one screen, so that the world stays when the menu goes
  return (
    <>
      <Game key={round} hostRef={live} menu={menu} tutorial={tutorial} onPlay={playOn} onTalents={() => go("talents")} settings={settings} mapMode={mapMode} theme={theme} training={training} stage={stage} run={run} onSettings={setSettings} onQuit={() => toMenu()} />
      {menu && notice}
    </>
  );
}

function Game(props: { hostRef: RefObject<GameHost | null>; /** The main menu while it is open; the game behind it plays itself. */ menu: ReactNode; settings: Settings; mapMode: MapMode; theme: Theme; training: boolean; tutorial: boolean; stage: StageRef | null; run: RunStart; onPlay: () => void; onTalents: () => void; onSettings: (s: Settings) => void; onQuit: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { hostRef } = props;
  const [ui, setUi] = useState<UiState | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(!props.menu);
  const [fromMenu] = useState(!!props.menu);
  const [panelOpen, setPanelOpen] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let stop: (() => void) | undefined;
    let raf = 0;
    const show = (host: GameHost) => {
      hostRef.current = host;
      window.__game = host;
      const unsub = host.subscribe(setUi);
      stop = () => {
        unsub();
        host.dispose();
        hostRef.current = null;
        delete window.__game;
      };
    };
    if (props.menu) {
      // behind the menu runs the level that its big button starts
      const carry = loadRun()?.carry;
      try {
        show(new GameHost(el, { ...props.settings, screenShake: false }, carry?.seed ?? seedFromUrl(), "stage", { demo: true, theme: "cat", stage: parseStageRef(carry?.to ?? null) ?? CAMPAIGN[0]! }));
      } catch {
        /* no WebGL: the menu stands on its plain background, and GpuNotice says why */
      }
      return () => stop?.();
    }
    const build = () => {
      const host = new GameHost(el, props.settings, seedFromUrl(), props.mapMode, { theme: props.theme, training: props.training, tutorial: props.tutorial, stage: props.stage, run: props.run });
      if (new URLSearchParams(window.location.search).has("boss")) host.skipToBoss();
      if (new URLSearchParams(window.location.search).has("fever")) host.skipToFever();
      show(host);
      // the first frames compile shaders and build the city; then finish the bar
      raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => setReady(true))));
    };
    // building the stage blocks the page for a moment: let the icon land on the loading bar first
    const cancel = whenWipeIdle(() => (raf = requestAnimationFrame(() => (raf = requestAnimationFrame(build)))));
    return () => {
      cancel();
      cancelAnimationFrame(raf);
      stop?.();
    };
    // The host is created once per game screen; settings changes go through applySettings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeSettings = (s: Settings) => {
    props.onSettings(s);
    hostRef.current?.applySettings(s);
  };

  return (
    <div onContextMenu={(e) => e.preventDefault()} className={`game-root ${props.menu ? "behind-menu" : ""} ${fromMenu ? "from-menu" : ""} ${props.training && !props.menu ? "training" : ""} ${panelOpen ? "open" : ""}`}>
      <div className="game-canvas" ref={ref} />
      {props.menu}
      {!props.menu && ui && hostRef.current && (
        <Hud ui={ui} host={hostRef.current} settings={props.settings} onSettings={changeSettings} onQuit={props.onQuit} onTalents={props.onTalents} />
      )}
      {!props.menu && ui?.training && hostRef.current && <TrainingPanel ui={ui} host={hostRef.current} open={panelOpen} onOpen={setPanelOpen} onQuit={props.onQuit} />}
      {!props.menu && ui && ui.tutorial !== null && hostRef.current && !loading && <Tutorial ui={ui} host={hostRef.current} onPlay={props.onPlay} onQuit={props.onQuit} />}
      {loading && <LoadingScreen ready={ready} minMs={900} onDone={() => setLoading(false)} />}
    </div>
  );
}
