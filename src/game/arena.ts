export const PROFILE_ARENA_GROUND = 454;

/** Draw the flat, fixed side-view arena. The fighters and camera remain in profile. */
export function drawProfileArena(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundY = PROFILE_ARENA_GROUND,
): void {
  context.save();
  context.imageSmoothingEnabled = false;

  context.fillStyle = "#303034";
  context.fillRect(0, 0, width, height);

  // Very restrained wall panels add scale without implying perspective or lighting.
  context.fillStyle = "rgba(8, 9, 12, 0.09)";
  for (let x = 42; x < width; x += 156) context.fillRect(x, 0, 1, groundY - 6);
  context.fillStyle = "rgba(255, 255, 255, 0.018)";
  context.fillRect(0, Math.round(groundY * 0.31), width, 1);

  // A shallow, nearly black floor with a crisp edge and a little pixel grain.
  context.fillStyle = "#101114";
  context.fillRect(0, groundY - 3, width, 3);
  context.fillStyle = "#070809";
  context.fillRect(0, groundY, width, height - groundY);
  context.fillStyle = "#0d0e10";
  context.fillRect(0, groundY, width, 2);

  for (let y = groundY + 9; y < height; y += 12) {
    context.fillStyle = y % 24 === 3 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.17)";
    context.fillRect(0, y, width, 1);
  }
  for (let x = 11; x < width; x += 17) {
    const hash = (Math.imul(x, 1103515245) + 12345) >>> 0;
    if (hash % 5 !== 0) continue;
    const y = groundY + 6 + (hash % Math.max(1, height - groundY - 8));
    context.fillStyle = hash % 2 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.28)";
    context.fillRect(x, y, 2 + (hash % 3), 1);
  }

  context.restore();
}
