import assert from "node:assert/strict";
import { build } from "esbuild";
import { test } from "node:test";

async function loadTsModule(entry) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: "node",
    format: "esm",
    target: "es2022",
  });
  const source = Buffer.from(result.outputFiles[0].contents).toString("base64");
  return import(`data:text/javascript;base64,${source}`);
}

const { chooseMatchPair, MatchSeries, MATCH_INTERMISSION_SECONDS, MATCH_MAX_ROUNDS, MATCH_WINS_REQUIRED } =
  await loadTsModule("src/game/match.ts");

test("a match starts with two different characters from the existing roster", () => {
  const pair = chooseMatchPair(() => 0.42);
  assert.equal(pair.length, 2);
  assert.notEqual(pair[0], pair[1]);
  assert.ok(pair.every((skin) => typeof skin === "string" && skin.length > 0));
});

test("a round win is counted once and the next round waits for intermission", () => {
  const match = new MatchSeries();
  assert.equal(match.round, 1);
  assert.equal(match.recordRoundWinner("left"), true);
  assert.equal(match.recordRoundWinner("left"), false);
  assert.equal(match.leftWins, 1);
  assert.equal(match.beginIntermission(), true);
  assert.equal(match.advanceIntermission(MATCH_INTERMISSION_SECONDS - 0.01), null);
  assert.equal(match.round, 1);
  assert.equal(match.advanceIntermission(0.02), "next-round");
  assert.equal(match.round, 2);
  assert.equal(match.phase, "fighting");
});

test("first to three wins ends a best-of-five match", () => {
  const match = new MatchSeries();
  for (const winner of ["left", "right", "left", "left"]) {
    assert.equal(match.recordRoundWinner(winner), true);
    assert.equal(match.beginIntermission(), true);
    const transition = match.advanceIntermission(MATCH_INTERMISSION_SECONDS);
    if (match.leftWins < MATCH_WINS_REQUIRED && match.rightWins < MATCH_WINS_REQUIRED) {
      assert.equal(transition, "next-round");
    } else {
      assert.equal(transition, "finished");
    }
  }
  assert.equal(match.round, 4);
  assert.equal(match.winnerSide, "left");
  assert.equal(match.phase, "finished");
  assert.equal(MATCH_MAX_ROUNDS, 5);
});

test("round five resolves the series if neither fighter reached three earlier", () => {
  const match = new MatchSeries();
  for (const winner of ["left", "right", "left", "right"]) {
    match.recordRoundWinner(winner);
    match.beginIntermission();
    assert.equal(match.advanceIntermission(MATCH_INTERMISSION_SECONDS), "next-round");
  }
  assert.equal(match.round, MATCH_MAX_ROUNDS);
  match.recordRoundWinner("right");
  match.beginIntermission();
  assert.equal(match.advanceIntermission(MATCH_INTERMISSION_SECONDS), "finished");
  assert.equal(match.winnerSide, "right");
});
