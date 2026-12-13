import { bindFigure, poseLegs, animateFigure, clamp } from "./figure";
import { sceneStyle } from "@/utils/scene";
import { terrain, type Scene } from "@/content/terrain";

const land = document.querySelector<HTMLElement>(".land")!;
const plate = land.querySelector<HTMLElement>(".plate")!;
const actor = land.querySelector<HTMLButtonElement>(".actor")!;
const motion = land.querySelector<HTMLButtonElement>(".motion")!;
const smoke = land.querySelector<HTMLElement>(".smoke")!;
const small = matchMedia("(max-width:48rem)");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const desk = land.dataset.art === "desk";
const profile = document.body.classList.contains("profile");
const characters = ["walk", "photo", "run", "code"] as const;
const names = ["Walker", "Photographer", "Runner", "Programmer"];
let character = desk ? 3 : 0;
let scene = land.dataset.art as Scene;
let path = terrain[scene][small.matches ? "phone" : "wide"];
let x = 0,
  stop = 0,
  facing = 1,
  stride = 0,
  rest = 1;
let time = 0,
  last = 0,
  frame = 0,
  visible = false,
  paused = reduce.matches;
let width = 0,
  height = 0,
  size = 0,
  clearance = 0;
const figures = Array.from(actor.querySelectorAll<SVGElement>(".figure"), bindFigure);
const letters = Array.from("Writing · ", (char) => {
  const glyph = document.createElement("i");
  glyph.dataset.glyph = char;
  smoke.append(glyph);
  return glyph;
});

// Interpolate the sampled ground under each foot. Leave space above the character
// for the last line of the cover, including on shallow, wide phone screens.
function ground(position: number) {
  const p = clamp(position, 0, 999.99) * 0.12;
  const i = Math.floor(p);
  const y = path.ground[i] + (path.ground[i + 1] - path.ground[i]) * (p - i);
  return Math.max((y * height) / 1000, Math.min(clearance, height * 0.79));
}

function measure() {
  width = plate.offsetWidth;
  height = plate.offsetHeight;
  const scale = profile ? 1.48 : 1;
  size = clamp((width * path.width * scale) / 1000, 44, Math.min(height * 0.38, 156));
  const overlap = Math.max(
    0,
    document.querySelector(".field")!.getBoundingClientRect().bottom -
      land.getBoundingClientRect().top
  );
  clearance = height - land.offsetHeight + size * 0.86 + overlap;
  actor.style.width = size + "px";
  // Retain the CSS position without JS. Once measured, motion only changes a transform.
  actor.style.left = actor.style.top = "0";
  if (path.smoke) {
    smoke.hidden = false;
    smoke.style.left = path.smoke[0] / 10 + "%";
    smoke.style.top = path.smoke[1] / 10 + "%";
  } else smoke.hidden = true;
  draw(0);
}

export function setScene(id: Scene) {
  scene = id;
  land.dataset.art = id;
  for (const [key, value] of Object.entries(sceneStyle(id))) {
    land.style.setProperty(key, value);
  }
  path = terrain[id][small.matches ? "phone" : "wide"];
  x = path.stops[0];
  stop = 0;
  stride = 0;
  rest = 1.4;
  facing = 1;
  measure();
}

function draw(delta: number) {
  if (!width || !height) return;
  const standing = character === 0 || character === 2;
  const hold = actor.matches(":focus-visible,:hover");
  let speed = 0;
  if (standing && !hold && !paused) {
    rest -= delta;
    if (rest <= 0) {
      const target = path.stops[(stop + 1) % path.stops.length];
      const distance = target - x;
      facing = distance >= 0 ? 1 : -1;
      const run = character === 2;
      const step = run ? 92 : 58;
      const pace = (((step * size) / 120) * (run ? 1.34 : 0.86) * 1000) / width;
      speed = Math.min(1, 0.26 + Math.abs(distance) / 35, 0.2 - rest * 3);
      const move = Math.min(Math.abs(distance), delta * pace * speed);
      stride = (stride + (move * width) / 1000 / ((step * size) / 120)) % 1;
      x += move * facing;
      if (move >= Math.abs(distance)) {
        rest = run ? 1.45 : 3.2;
        stop = (stop + 1) % path.stops.length;
      }
    }
  }
  const wet = standing && x < path.wet;
  const y = ground(x);
  const figure = figures[desk ? 0 : character];
  const left = clamp((x * width) / 1000, size / 2 + width * 0.01, width * 0.99 - size / 2);
  actor.style.transform = `translate(${left}px, ${y + (wet ? size * 0.51 : 0)}px)`;
  actor.style.setProperty("--facing", String(facing));
  actor.classList.toggle("swimming", wet);
  if (standing)
    poseLegs(figure, speed, y, stride, size, character === 2, (offset) =>
      ground(x + (offset * facing * 1000) / width)
    );
  animateFigure(figure, time);
  if (!smoke.hidden) {
    letters.forEach((g, i) => {
      const t = (i / letters.length + time / 6) % 1;
      const drift = Math.sin(t * 7 - time * 0.7) * t * 17 - t * t * 27;
      g.style.transform = `translate(${drift}px, ${-t * Math.min(109, height * 0.27) - 9}px)`;
      g.style.opacity = String(Math.sin(t * Math.PI) * 0.6);
    });
  }
}

function tick(now: number) {
  const elapsed = now - last;
  if (!last || elapsed >= 1000 / 32) {
    const delta = last ? Math.min(elapsed / 1000, 0.065) : 0;
    last = now;
    time += delta;
    draw(delta);
  }
  frame = requestAnimationFrame(tick);
}
function sync() {
  const moving = !paused && visible && !document.hidden;
  land.dataset.paused = String(paused);
  motion.title = paused ? "Play motion" : "Pause motion";
  motion.setAttribute("aria-label", motion.title);
  if (!moving) {
    cancelAnimationFrame(frame);
    frame = last = 0;
  } else if (!frame) frame = requestAnimationFrame(tick);
}
function updateCharacter() {
  land.dataset.character = characters[character];
  actor.title = `Next character · ${names[character]} selected`;
  actor.setAttribute("aria-label", actor.title);
  draw(0);
}
if (!desk) {
  actor.disabled = false;
  actor.removeAttribute("aria-hidden");
  actor.addEventListener("click", () => {
    character = (character + 1) % characters.length;
    rest = 0.85;
    updateCharacter();
  });
  updateCharacter();
}
try {
  paused = reduce.matches || localStorage.getItem("motion") === "paused";
} catch {}
motion.hidden = false;
motion.addEventListener("click", () => {
  paused = !paused;
  try {
    localStorage.setItem("motion", paused ? "paused" : "playing");
  } catch {}
  sync();
});
small.addEventListener("change", () => setScene(scene));
reduce.addEventListener("change", () => {
  paused = reduce.matches;
  sync();
});
document.addEventListener("visibilitychange", sync);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
}).observe(land);
new ResizeObserver(measure).observe(plate);
setScene(scene);
sync();
