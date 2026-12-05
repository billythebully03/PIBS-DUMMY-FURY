// Combat NPC steering helpers. Intent is managed by AutoCombat in engine.ts;
// this module only keeps wall decisions stable so movement cannot jitter.

type Fighter = { x: number; y: number; t: number; minX: number; maxX: number };
type Brain = {
  steering: { dir: number; until: number; wall: number };
  stall: { x: number; y: number; elapsed: number };
};

/** State local to an NPC's movement plan. */
export function createBrain(fighter: Fighter): Brain {
  return {
    steering: { dir: 0, until: 0, wall: 0 },
    stall: { x: fighter.x, y: fighter.y, elapsed: 0 },
  };
}

/** Describe available room and whether the requested direction hits a wall. */
export function roomFor(fighter: Fighter, brain: Brain, direction: number, margin = 90) {
  const steering = brain.steering;
  const room = direction > 0 ? fighter.maxX - fighter.x : fighter.x - fighter.minX;
  const wall = direction && room < margin ? Math.sign(direction) : 0;

  if (wall) steering.wall = wall;
  else if (steering.wall && room > margin * 2.2) steering.wall = 0;

  if (Math.sign(direction) !== steering.dir) {
    steering.dir = Math.sign(direction);
    steering.until = (fighter.t || 0) + 0.5;
  }

  return {
    room,
    wall,
    blocked: !!direction && steering.wall === Math.sign(direction),
    againstWall: room < 26,
  };
}
