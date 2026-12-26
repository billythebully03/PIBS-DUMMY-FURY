import { useEffect, useRef, useState } from "react";
import { drawMenuBust, startGame } from "./game/engine";
import SpawnMenu from "./GUI/SpawnMenu";
import MainMenu from "./GUI/MainMenu";
import Guide from "./GUI/Guide";

export default function App() {
  const api = useRef<ReturnType<typeof startGame> | null>(null);
  const [paused, setPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [inMenu, setInMenu] = useState(true);
  const [guideOpen, setGuideOpen] = useState(true);

  useEffect(() => {
    api.current = startGame();
    api.current.setSoundEnabled(soundEnabled);
    api.current.setPaused(true);
    return () => {
      api.current?.destroy();
      api.current = null;
    };
  }, []);

  useEffect(() => {
    if (inMenu) api.current?.setMenuOpen(false);
    api.current?.setPaused(inMenu || paused);
  }, [inMenu, paused]);

  useEffect(() => {
    if (inMenu || !guideOpen) return;
    const closeGuide = (event: KeyboardEvent) => {
      if (event.key === "Escape") setGuideOpen(false);
    };
    window.addEventListener("keydown", closeGuide);
    return () => window.removeEventListener("keydown", closeGuide);
  }, [inMenu, guideOpen]);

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

  return (
    <section id="game" aria-label="Песочница Dummy Fury">
      <canvas id="gameCv" aria-label="Игровая арена" />
      {!inMenu && <SpawnMenu
        renderBust={drawMenuBust}
        onPick={skin => api.current?.selectSkin(skin)}
        onOpenChange={open => api.current?.setMenuOpen(open)}
      />}
      {!inMenu && guideOpen && <Guide onClose={() => setGuideOpen(false)} />}
      {!inMenu && <button
        className="pauseToggle"
        type="button"
        aria-label={paused ? "Продолжить" : "Пауза"} data-fallback={paused ? "▶" : "Ⅱ"}
        aria-pressed={paused}
        onClick={togglePause}
      >
        <img src={paused ? "/icons/play.svg" : "/icons/pause.svg"} alt=""
          onError={event => { event.currentTarget.style.visibility = "hidden"; event.currentTarget.parentElement?.classList.add("no-icon"); }}
          onLoad={event => { event.currentTarget.style.visibility = ""; event.currentTarget.parentElement?.classList.remove("no-icon"); }} />
      </button>}
      {!inMenu && <button className="soundToggle" type="button" aria-label={soundEnabled ? "Выключить звук" : "Включить звук"}
        aria-pressed={soundEnabled} data-fallback="♫" onClick={toggleSound}>
        <img src="/icons/sound.svg" alt=""
          onError={event => { event.currentTarget.style.visibility = "hidden"; event.currentTarget.parentElement?.classList.add("no-icon"); }}
          onLoad={event => { event.currentTarget.style.visibility = ""; event.currentTarget.parentElement?.classList.remove("no-icon"); }} />
      </button>}
      {inMenu && <MainMenu onStart={() => setInMenu(false)} />}
    </section>
  );
}
