import { useEffect, useRef, useState } from "react";
import type { MatchPhase } from "../game/match";

export interface FighterHudState {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
}

interface HealthBarProps {
  fighter: FighterHudState;
  side: "left" | "right";
}

function HealthBar({ fighter, side }: HealthBarProps) {
  const hp = Math.max(0, Math.min(fighter.hp, fighter.maxHp));
  const currentRatio = (hp / fighter.maxHp) * 100;
  const lastHp = useRef(hp);
  const [trailHp, setTrailHp] = useState(hp);
  const [trailActive, setTrailActive] = useState(false);
  const [trailPulse, setTrailPulse] = useState(0);

  useEffect(() => {
    const previous = lastHp.current;
    lastHp.current = hp;

    if (hp < previous) {
      setTrailHp(previous);
      setTrailPulse((value) => value + 1);
      setTrailActive(true);
      const timeout = window.setTimeout(() => setTrailActive(false), 560);
      return () => window.clearTimeout(timeout);
    }

    setTrailHp(hp);
    setTrailActive(false);
  }, [hp]);

  const trailRatio = (Math.max(hp, trailHp) / fighter.maxHp) * 100;
  const lostWidth = Math.max(0, trailRatio - currentRatio);
  const trailLeft = side === "left" ? currentRatio : 100 - trailRatio;

  return (
    <div className={`health-slot health-slot--${side}`}>
      <div
        className={`health-frame ${hp <= 0 ? "health-frame--broken" : ""}`}
        role="progressbar"
        aria-label={`${fighter.name}: здоровье`}
        aria-valuemin={0}
        aria-valuemax={fighter.maxHp}
        aria-valuenow={Math.round(hp)}
      >
        <div className="health-rim">
          <div className="health-track">
            {trailActive && lostWidth > 0 && (
              <span
                key={trailPulse}
                className="health-trail"
                style={{ left: `${trailLeft}%`, width: `${lostWidth}%` }}
                aria-hidden="true"
              />
            )}
            <span className="health-fill" style={{ width: `${currentRatio}%` }} aria-hidden="true" />
            <span className="health-name" title={fighter.name}>{fighter.name}</span>
            {hp <= 0 && <span className="health-fracture" aria-hidden="true" />}
          </div>
        </div>
      </div>
    </div>
  );
}

function RoundCounter({ round }: { round: number }) {
  const [visibleRound, setVisibleRound] = useState(round);
  const [outgoingRound, setOutgoingRound] = useState<number | null>(null);
  const [transitionKey, setTransitionKey] = useState(0);
  const shownRound = useRef(round);

  useEffect(() => {
    if (round === shownRound.current) return;
    const previous = shownRound.current;
    shownRound.current = round;
    setOutgoingRound(previous);
    setVisibleRound(round);
    setTransitionKey((value) => value + 1);
    const timeout = window.setTimeout(() => setOutgoingRound(null), 420);
    return () => window.clearTimeout(timeout);
  }, [round]);

  return (
    <div className="round-counter" aria-label={`Раунд ${visibleRound}`} aria-live="polite">
      {outgoingRound !== null && <span className="round-digit round-digit--out">{outgoingRound}</span>}
      <span key={transitionKey} className="round-digit round-digit--in">{visibleRound}</span>
    </div>
  );
}

interface MatchHudProps {
  left: FighterHudState;
  right: FighterHudState;
  round: number;
  phase: MatchPhase;
  winnerName: string | null;
}

export function MatchHud({ left, right, round, phase, winnerName }: MatchHudProps) {
  return (
    <>
      <header className="combat-hud" aria-label="Бой">
        <HealthBar key={left.id} fighter={left} side="left" />
        <RoundCounter round={round} />
        <HealthBar key={right.id} fighter={right} side="right" />
      </header>
      {phase === "finished" && winnerName && (
        <div className="match-result" role="status">
          <span className="match-result__caption">ПОБЕДИТЕЛЬ</span>
          <span className="match-result__name">{winnerName}</span>
        </div>
      )}
    </>
  );
}

interface MatchControlsProps {
  paused: boolean;
  soundEnabled: boolean;
  onPause: () => void;
  onSoundToggle: () => void;
}

export function MatchControls({ paused, soundEnabled, onPause, onSoundToggle }: MatchControlsProps) {
  return (
    <nav className="match-controls" aria-label="Управление матчем">
      <button
        className="match-control pauseToggle"
        type="button"
        aria-label={paused ? "Продолжить" : "Пауза"}
        aria-pressed={paused}
        onClick={onPause}
      >
        <img src={paused ? "/icons/play.svg" : "/icons/pause.svg"} alt="" />
      </button>
      <button
        className={`match-control soundToggle ${soundEnabled ? "soundToggle--selected" : ""}`}
        type="button"
        aria-label={soundEnabled ? "Переключатель звука — звуков в этой версии нет" : "Звук отключён — звуков в этой версии нет"}
        aria-pressed={soundEnabled}
        title="В этой версии звуковые эффекты удалены"
        onClick={onSoundToggle}
      >
        <img src="/icons/sound.svg" alt="" />
      </button>
    </nav>
  );
}
