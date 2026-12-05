import { SKINS, type SkinKey } from "./characters";

export type MatchSide = "left" | "right";
export type MatchPhase = "fighting" | "knockout" | "intermission" | "finished";
export type MatchTransition = "next-round" | "finished" | null;

export const MATCH_WINS_REQUIRED = 3;
export const MATCH_MAX_ROUNDS = 5;
export const MATCH_INTERMISSION_SECONDS = 2.5;
export const MATCH_KNOCKOUT_SLOWMO_SECONDS = 1.2;

/** Pick two different roster entries without introducing a character menu. */
export function chooseMatchPair(random: () => number = Math.random): [SkinKey, SkinKey] {
  const roster = [...SKINS];
  for (let index = roster.length - 1; index > 0; index -= 1) {
    const sample = Math.max(0, Math.min(0.999999999, random()));
    const other = Math.floor(sample * (index + 1));
    [roster[index], roster[other]] = [roster[other], roster[index]];
  }
  return [roster[0], roster[1]];
}

/** Best-of-five round bookkeeping. Timers are advanced only after slow motion ends. */
export class MatchSeries {
  round = 1;
  leftWins = 0;
  rightWins = 0;
  phase: MatchPhase = "fighting";
  winnerSide: MatchSide | null = null;
  lastRoundWinner: MatchSide | null = null;
  intermissionElapsed = 0;

  recordRoundWinner(side: MatchSide): boolean {
    if (this.phase !== "fighting") return false;

    if (side === "left") this.leftWins += 1;
    else this.rightWins += 1;

    this.lastRoundWinner = side;
    this.phase = "knockout";
    return true;
  }

  beginIntermission(): boolean {
    if (this.phase !== "knockout") return false;
    this.phase = "intermission";
    this.intermissionElapsed = 0;
    return true;
  }

  advanceIntermission(deltaSeconds: number): MatchTransition {
    if (this.phase !== "intermission" || !(deltaSeconds > 0)) return null;
    this.intermissionElapsed += deltaSeconds;
    if (this.intermissionElapsed < MATCH_INTERMISSION_SECONDS) return null;

    if (this.leftWins >= MATCH_WINS_REQUIRED || this.rightWins >= MATCH_WINS_REQUIRED || this.round >= MATCH_MAX_ROUNDS) {
      this.winnerSide = this.leftWins > this.rightWins ? "left" : "right";
      this.phase = "finished";
      return "finished";
    }

    this.round += 1;
    this.phase = "fighting";
    this.intermissionElapsed = 0;
    return "next-round";
  }
}
