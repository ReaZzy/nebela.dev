import { beat, clamp, mix, rand, wave } from "./math.ts";
import type { Place } from "./types.ts";

// Keep the glacier quiet. The Swiss saddle already has two distant choughs
// circling above it, so only a pair leave the near ridge.
const counts = {
  cottage: 7,
  sunlight: 6,
  evening: 5,
  steam: 4,
  saxer: 2,
  cliff: 2,
  water: 3,
  glacier: 0,
};

export function takeOff(
  id: Place["id"],
  time: number,
  width: number,
  scale: number,
  x: number,
  side: number,
  floor: (x: number) => number,
  ceiling: number,
  dark: boolean
) {
  const count = counts[id];
  const coast = id === "cliff" || id === "water";
  const span = (coast ? 13 : 9) * clamp(scale, 0.59, 1.15);
  const ahead = side > 0 ? width - x : x;
  if (!count || ahead < span * 9) return;
  const seed = x + time * 71;
  const reach = Math.min(ahead, span * (coast ? 32 : 46));
  const members = Array.from({ length: count }, (_, i) => {
    const n = seed + i * 19;
    const origin = x + side * span * (4 + 4 * rand(n));
    const base = floor(origin);
    const climb = Math.min(base - ceiling - span * 2, span * (coast ? 11 : 17));
    return {
      origin,
      base,
      height: climb * (0.66 + 0.34 * rand(n + 1)),
      delay: 0.095 * i + 0.13 * rand(n + 2) + (i === 6 ? 0.27 : 0),
      size: span * (0.74 + 0.35 * rand(n + 3)),
      distance: reach * (0.67 + 0.33 * rand(n + 4)),
      phase: rand(n + 5),
      speed: (coast ? 0.27 : 0.31) + 0.048 * rand(n + 6),
    };
  }).filter((bird) => bird.height > span * 3);
  if (!members.length) return;

  const ink = dark && id !== "evening" ? (coast ? "#faf3da" : "#cddbd6") : "#1c2b2a";
  return {
    at: time,
    left: Math.min(x, x + side * (reach + 10 * span)),
    right: Math.max(x, x + side * (reach + 10 * span)),
    paint(ctx: CanvasRenderingContext2D, age: number) {
      for (const bird of members) {
        const t = age - bird.delay;
        const p = t * bird.speed;
        if (p <= 0 || p >= 1) continue;

        // A short, steep push off the ground settles into forward flight.
        // Each bird banks and coasts at a different point in its wingbeat.
        const rise = 1 - Math.exp(-t * (coast ? 1.65 : 2.8));
        const bank = wave(t * 0.41 + bird.phase);
        const dx = bird.distance * p * (0.64 + 0.36 * rise);
        const dy = bird.height * rise * (1 + 0.087 * bank - 0.15 * p);
        const glide =
          beat(p, 0.15, 0.25, coast ? 0.71 : 0.35, coast ? 0.82 : 0.44) +
          beat(p, 0.53, 0.64, 0.76, 0.87);
        const beatAt = t * (coast ? 2.35 : 4.65) + 0.56 * rise + bird.phase;
        const stroke = mix(wave(beatAt), -0.19, clamp(glide + bank * 0.1));
        const size = bird.size * (1 - 0.56 * p);
        ctx.save();
        ctx.translate(bird.origin + side * dx, bird.base - dy);
        ctx.scale(side * size, size);
        ctx.rotate(-0.74 * (1 - rise) + bank * 0.19);
        ctx.fillStyle = ink;
        ctx.globalAlpha = beat(p, 0, 0.035, 0.64, 1) * (dark ? 0.78 : 0.94);
        // Foreshorten the far wing and flex the tips on the upstroke.
        const tip = stroke * (coast ? 0.7 : 1.06);
        const elbow = tip * 0.34 - 0.31;
        ctx.beginPath();
        ctx.moveTo(-0.64, 0.11);
        ctx.lineTo(-0.18, -0.05);
        ctx.quadraticCurveTo(-0.48, elbow, -0.86, tip);
        ctx.quadraticCurveTo(-0.3, elbow - 0.21, 0, -0.09);
        ctx.quadraticCurveTo(0.39, elbow - 0.21, 1.03, tip + 0.1);
        ctx.quadraticCurveTo(0.56, elbow + 0.16, 0.25, -0.04);
        ctx.quadraticCurveTo(0.4, -0.19, 0.62, 0);
        ctx.quadraticCurveTo(0, 0.24, -0.28, 0.09);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    },
  };
}
