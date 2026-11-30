import { useEffect, useRef, useState } from "react";
import { drawMenuBust, startGame } from "./game/engine";
import SpawnMenu from "./GUI/SpawnMenu";

type CommandAction = { key: string; label: string };
type CommandMenu = { kind: "radio" | "fighter" | "prop" | "context"; radioOn?: boolean; x: number; y: number; actions: CommandAction[] };

export default function App() {
  const api = useRef<ReturnType<typeof startGame> | null>(null);
  const [paused, setPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [location, setLocation] = useState("arena");
  const [command, setCommand] = useState<CommandMenu | null>(null);
  const commandPointer = useRef(false);

  useEffect(() => { commandPointer.current = false; }, [command]);
  useEffect(() => {
    api.current = startGame((menu: CommandMenu | null) => setCommand(menu), setLocation);
    api.current.setSoundEnabled(soundEnabled);
    return () => {
      api.current?.destroy();
      api.current = null;
    };
  }, []);

  function togglePause() {
    const next = !paused;
    api.current?.setPaused(next);
    setPaused(next);
  }
  function toggleSound() {
    const next = !soundEnabled;
    api.current?.setSoundEnabled(next);
    setSoundEnabled(next);
  }
  function choose(action: string) {
    api.current?.socialCommand(action);
  }
  function commandPosition(menu: CommandMenu) {
    const compact = window.innerWidth <= 600 || window.innerHeight <= 480;
    const width = Math.min(compact ? 156 : 180, window.innerWidth - 16);
    // Allow a little extra for a two-line Russian label. The menu itself can
    // scroll on very short screens instead of clipping its last action.
    const height = Math.min(window.innerHeight - 16,
      menu.actions.length * (compact ? 44 : 52) + Math.max(0, menu.actions.length - 1) * (compact ? 4 : 6) + (compact ? 12 : 16));
    return { left: Math.max(8, Math.min(menu.x + 10, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(menu.y - 28, window.innerHeight - height - 8)) };
  }

  return (
    <section id="game" aria-label="Песочница Dummy Fury">
      <canvas id="gameCv" aria-label="Игровая арена и улица" />
      <div className="locationHint" aria-live="polite">
        {location === "arena" ? "⇢ Потяните вправо — улица" : "⇠ Потяните влево — арена"}
      </div>
      <SpawnMenu
        renderBust={drawMenuBust}
        onPick={(skin, behavior) => api.current?.selectSkin(skin, behavior)}
        onPickProp={(kind) => api.current?.selectProp(kind)}
        onOpenChange={(open) => api.current?.setMenuOpen(open)}
        onAction={(action) => api.current?.[action]()}
      />
      {command && <div className="commandLayer" onPointerDown={() => api.current?.dismissSocialCommand()}>
        <div className="commandMenu" role="dialog" aria-label="Выбор действия"
          style={commandPosition(command)}
          onPointerDown={event => { commandPointer.current = true; event.stopPropagation(); }}>
          {command.actions.map(action => <button key={action.key} type="button" onClick={event => {
            // A touch held on the canvas can release over the newly opened
            // menu. Do not mistake that synthetic click for a chosen action.
            if (event.detail === 0 || commandPointer.current) { commandPointer.current = false; choose(action.key); }
          }}>{action.label}</button>)}
        </div>
      </div>}
      <button
        className="pauseToggle"
        type="button"
        aria-label={paused ? "Продолжить" : "Пауза"} data-fallback={paused ? "▶" : "Ⅱ"}
        aria-pressed={paused}
        onClick={togglePause}
      >
        <img src={paused ? "/icons/play.png" : "/icons/pause.png"} alt=""
          onError={event => { event.currentTarget.style.visibility = "hidden"; event.currentTarget.parentElement?.classList.add("no-icon"); }}
          onLoad={event => { event.currentTarget.style.visibility = ""; event.currentTarget.parentElement?.classList.remove("no-icon"); }} />
      </button>
      <button className="soundToggle" type="button" aria-label={soundEnabled ? "Выключить звук" : "Включить звук"}
        aria-pressed={soundEnabled} data-fallback="♫" onClick={toggleSound}>
        <img src="/icons/sound.png" alt=""
          onError={event => { event.currentTarget.style.visibility = "hidden"; event.currentTarget.parentElement?.classList.add("no-icon"); }}
          onLoad={event => { event.currentTarget.style.visibility = ""; event.currentTarget.parentElement?.classList.remove("no-icon"); }} />
      </button>
    </section>
  );
}
