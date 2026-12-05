import { useEffect, useRef, useState } from "react";
import { startGame } from "./game/engine";
import type { MatchPhase } from "./game/match";
import { MatchControls, MatchHud, type FighterHudState } from "./ui/MatchHud";

export interface MatchSnapshot {
  round: number;
  phase: MatchPhase;
  left: FighterHudState;
  right: FighterHudState;
  winnerName: string | null;
}

const initialFighter: FighterHudState = { id: 0, name: "", hp: 100, maxHp: 100 };
const initialMatch: MatchSnapshot = {
  round: 1,
  phase: "fighting",
  left: initialFighter,
  right: initialFighter,
  winnerName: null,
};

export default function App() {
  const gameApi = useRef<ReturnType<typeof startGame> | null>(null);
  const [match, setMatch] = useState(initialMatch);
  const [paused, setPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);

  useEffect(() => {
    const api = startGame((snapshot: MatchSnapshot) => setMatch(snapshot));
    gameApi.current = api;
    return () => {
      api.destroy();
      if (gameApi.current === api) gameApi.current = null;
    };
  }, []);

  function togglePause() {
    const next = !paused;
    gameApi.current?.setPaused(next);
    setPaused(next);
  }

  function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
  }

  return (
    <main
      id="game"
      aria-label="Dummy Fury — арена боя"
      onWheel={(event) => event.preventDefault()}
      onContextMenu={(event) => event.preventDefault()}
    >
      <canvas id="gameCv" aria-label="Бойцы на арене" />
      <MatchHud
        left={match.left}
        right={match.right}
        round={match.round}
        phase={match.phase}
        winnerName={match.winnerName}
      />
      <MatchControls
        paused={paused}
        soundEnabled={soundEnabled}
        onPause={togglePause}
        onSoundToggle={toggleSound}
      />
    </main>
  );
}
