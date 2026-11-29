import { useEffect, useRef, useState } from "react";
import { drawMenuBust, startGame } from "./game/engine";
import SpawnMenu from "./GUI/SpawnMenu";

type CommandMenu = { kind: "radio" | "fighter"; radioOn: boolean; x: number; y: number };

export default function App() {
  const api = useRef<ReturnType<typeof startGame> | null>(null);
  const [paused, setPaused] = useState(false);
  const [command, setCommand] = useState<CommandMenu | null>(null);

  useEffect(() => {
    api.current = startGame((menu: CommandMenu | null) => setCommand(menu));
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
  function choose(action: "on" | "off" | "chat" | "attack") {
    api.current?.socialCommand(action);
  }

  return (
    <section id="game" aria-label="Песочница Dummy Fury">
      <canvas id="gameCv" aria-label="Игровая арена" />
      <SpawnMenu
        renderBust={drawMenuBust}
        onPick={(skin, behavior) => api.current?.selectSkin(skin, behavior)}
        onPickProp={(kind) => api.current?.selectProp(kind)}
        onOpenChange={(open) => api.current?.setMenuOpen(open)}
        onAction={(action) => api.current?.[action]()}
      />
      {command && <div className="commandLayer" onPointerDown={() => api.current?.dismissSocialCommand()}>
        <div className="commandMenu" role="dialog" aria-label="Выбор действия"
          style={{ left: Math.max(8, Math.min(command.x + 10, window.innerWidth - 188)),
            top: Math.max(8, Math.min(command.y - 28, window.innerHeight - (command.kind === "fighter" ? 120 : 66))) }}
          onPointerDown={event => event.stopPropagation()}>
          {command.kind === "radio" ?
            <button type="button" onClick={() => choose(command.radioOn ? "off" : "on")}>{command.radioOn ? "Выключить" : "Включить"}</button> : <>
              <button type="button" onClick={() => choose("chat")}>Поболтать</button>
              <button type="button" onClick={() => choose("attack")}>Атаковать</button>
            </>}
        </div>
      </div>}
      <button
        className="pauseToggle"
        type="button"
        aria-label={paused ? "Продолжить" : "Пауза"}
        aria-pressed={paused}
        onClick={togglePause}
      >
        <img src={paused ? "/icons/play.png" : "/icons/pause.png"} alt="" />
      </button>
    </section>
  );
}
