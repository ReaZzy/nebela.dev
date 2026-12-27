import { beat, mix, rot, round, setSVG, shift, tr, wave } from "./math.ts";

export interface CameraRig {
  camera: ArrayLike<Element>;
  chest: ArrayLike<Element>;
  head: Element | null;
  strap: Element | null;
  finger: Element | null;
  glint: Element | null;
}
export function photograph(
  rig: CameraRig,
  now: number,
  age: number,
  lift: number,
  frameAim: number,
  sinceShutter = -Infinity
) {
  const c = rig.camera,
    b = rig.chest;
  const reviewing = beat(sinceShutter, 1.88, 2.38, 2.97, 3.49);
  const reading = Math.max(reviewing, beat(age, 0.35, 1.03, 1.76, 2.51)) * (1 - lift);
  const click = beat(sinceShutter, 0, 0.056, 0.095, 0.23);
  const a = lift;
  const hand = lift * 0.64;
  const breath = wave(now, 0.41);
  const cx = mix(76 + reading * 4, 80.8, a) + Math.sin(a * Math.PI) * 4;
  const cy = mix(58 + breath * 0.8 - reading * 6.2, 31.8, a) + 0.7 * click;
  const angle = mix(11 + reading * 13, frameAim, a);
  const rad = (angle * Math.PI) / 180;
  const rotatePoint = (x: number, y: number) => [
    cx + x * Math.cos(rad) - y * Math.sin(rad),
    cy + x * Math.sin(rad) + y * Math.cos(rad),
  ];
  const [wrx, wry] = rotatePoint(-9, 0.7),
    [tx, ty] = rotatePoint(9, 6.45),
    [ax, ay] = rotatePoint(-6, 4);
  const ex = 48 + 9 * a + 2.6 * reading,
    ey = 67 - 13 * a - 1.5 * reading;
  setSVG(c[0], "d", "M41 56L" + round(ex) + " " + round(ey) + "L" + round(wrx) + " " + round(wry));
  tr(c[1], shift(cx, cy) + " rotate(" + round(angle) + ")");
  setSVG(b[0], "d", "M66 49Q77 " + round(74 - 18 * a) + " " + round(tx) + " " + round(ty));
  const wx = mix(ex, wrx, 0.49),
    wy = mix(ey, wry, 0.49);
  for (let i of [2, 3]) setSVG(c[i], "d", "M" + round(wx - 1.2) + " " + round(wy - 2) + "l3 4");
  setSVG(
    c[4],
    "d",
    "M" + round(wrx - 2.7) + " " + round(wry + 1.6) + "L" + round(wrx) + " " + round(wry)
  );
  setSVG(c[5], "d", "M" + round(tx - 6) + " " + round(ty - 1) + "q5 3 8 .1");
  const slack = 6 * wave(now, 1.75) * Math.sin(a * Math.PI);
  setSVG(
    rig.strap,
    "d",
    "M47 43Q" +
      round(58 + slack) +
      " " +
      round(84 - a * 17 + slack) +
      " " +
      round(ax) +
      " " +
      round(ay) +
      "M66 45Q69 " +
      round(58 - a * 10) +
      " " +
      round(ax) +
      " " +
      round(ay)
  );
  tr(rig.finger, shift(0.4 * hand, hand * 0.98 + click * 1.6));
  setSVG(rig.glint, "stroke-width", round(1.35 + click * 3.5));
  tr(rig.glint, shift(0.38 * reading, -0.72 * a));
  tr(rig.head, rot(-17 * a + 0.39 * frameAim * a + 13 * reading + 1.36 * breath, 58, 42));
}
