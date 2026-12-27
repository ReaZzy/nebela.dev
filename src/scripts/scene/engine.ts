import type { Sources, Finished } from "./types.ts";
type SceneMap = ReturnType<typeof project> &
  Omit<Finished, "sky" | "screen" | "size" | "chimney"> & {
    room: number[][];
    subjectX: number;
    subjectY: number;
    available: number;
    original?: HTMLImageElement;
  };
interface Rig {
  body: SVGElement;
  head: SVGElement;
  eye: SVGElement;
  swing: SVGElement;
  bag: SVGElement;
  tug: SVGElement;
  top: SVGElement;
  keys: SVGElement[];
  limbs: { shin: Element | null; shoe: Element | null; sock: Element | null }[];
  chest: Element[];
  hair: SVGElement;
  camera: Element[];
  finger: SVGElement;
  glint: SVGElement;
  strap: SVGElement;
  watch: SVGElement;
  sea?: import("./terrain.ts").SeaRig;
}
import { places } from "../../content/terrain";
import {
  clamp,
  mix,
  fract,
  draw,
  smooth,
  phase,
  out,
  beat,
  soft,
  round,
  spring,
  wave,
  tr,
  rand,
  shift,
  rot,
} from "./math.ts";
import { renderPrint } from "./renderer.ts";
import {
  trek,
  roaming,
  onLake,
  onCoast,
  onCourse,
  inWater,
  surfaceAt,
  courseLimits,
  trailY,
  legLength,
  terrainStep,
  canopy,
  swimPose,
  landPose,
  drawSpray,
  terrainAtmosphere,
} from "./terrain.ts";
import { crosswind as gust, skyPalette } from "./palette.ts";
import { swingEye } from "./rig.ts";
import { project } from "./frame.ts";
import { framingFor } from "./crop.ts";
import { effectStrip } from "./effects.ts";
import { expose } from "./exposure.ts";
import { takeOff } from "./flock.ts";
import { boot } from "./boot.ts";
const $ = <T extends Element = HTMLElement>(selector: string, parent: ParentNode = document) =>
  parent.querySelector<T>(selector)!;
const root = $(".land"),
  vista = $(".plate", root),
  ridgeFill = $(".print", root),
  avatar = $(".actor", root),
  costume = $(".costume", root),
  flip = $(".pose", root),
  vapor = $<HTMLCanvasElement>(".smoke", root),
  vap = vapor.getContext("2d")!,
  bg = $<HTMLCanvasElement>(".effects", root).getContext("2d")!,
  fg = $<HTMLCanvasElement>(".inside", root).getContext("2d")!,
  airSpace = $(".sky", root);
vap.font = "570 20px Mono, monospace";
vap.textAlign = "center";
let expanded: boolean,
  canTravel: boolean,
  photoPair: HTMLElement,
  field: HTMLElement,
  book: Element | null | undefined;
let displayScale = 1;
const hover = matchMedia("(hover: hover)");
const crosswind = (t: number, x: number) => gust(t, x, places[pick].id, W, direction);
const cast = [...flip.children].map((node) => node.cloneNode(true));
const roles = ["travel", "photo", "run", "code"];
let reading = false;
const nightInk = () => document.documentElement.dataset.theme === "dark";
const motionOK = () => !isPaused;
const frozen = () => isPaused;
const placeIndex = (i: number) => (i + places.length) % places.length;
const changingPlace = () => !!handoff;

let kind = "travel",
  rig: Rig,
  pick = 0,
  map: SceneMap,
  isPaused = true;
let startTime = 0,
  time = 0,
  progress = 0.165,
  direction = 1,
  goal = 0.36,
  drive = 0,
  footCycle = 0,
  restUntil = 0.95,
  arrive = -10,
  trailNo = 0;
let manualDestination = false,
  lookX = 0,
  lookY = 0,
  focusAt = -99,
  focusX = 0.47,
  focusY = 0.47,
  interest = false;
let lift = 0,
  frameAim = 0;
let typed = 0,
  manualAt = -40,
  typedAt = -40,
  sourceWords = "";
let W = 0,
  H = 0,
  u = 1,
  fxHeight = 0,
  ctxTop = 0,
  groundY = 0;
let holdAt = -50,
  pressed = false,
  travelOut = 0,
  peekLevel = 0;
let speedUp = 0,
  turnStart = -5,
  turnSign = 1,
  coatSwap: ReturnType<typeof changeOrigin> = null;

let pathHeights: Float32Array, rim: Float32Array;
function groundAt(x: number) {
  if (!pathHeights || !W) return 0;
  const v = clamp(x, 0, pathHeights.length - 1);
  return mix(pathHeights[Math.floor(v)], pathHeights[Math.ceil(v)], fract(v));
}
let handoff: {
  height: number;
  scale: number;
  offset: number;
  next: SceneMap;
  air: HTMLCanvasElement;
  elapsed: number;
  advance(): void;
} | null = null;
let weatherStart: number | undefined;
let weatherFrame = -1;
function animatePlace() {
  if (handoff) {
    // The outgoing air is a still. Fade that one layer without resampling
    // the whole viewport into the effects buffer on every frame.
    handoff.air.style.opacity = String(1 - phase(handoff.elapsed, 0, 0.32));
    return;
  }
  weatherStart ??= isPaused ? time - 0.38 : time;
  if (map.air.hidden) map.air.hidden = false;
  // Only the slow, full-canvas weather settles to 30 Hz. Keep the fade,
  // actor and scene transitions at display speed, and always honor Pause.
  const alpha = isPaused ? 1 : phase(time - weatherStart, 0, 0.38);
  const rate = W <= 768 ? 20 : 30;
  const frame = Math.floor((time - weatherStart) * rate);
  if (!isPaused && alpha === 1 && frame === weatherFrame) return;
  weatherFrame = alpha === 1 ? frame : -1;
  map.paint("air", time, alpha, isPaused);
}
function previousRidge() {
  if (!map || !motionOK() || !pathHeights) return null;
  // Carry the current air and water into the first instant of the turn.
  const air = draw(W, fxHeight, false);
  const visibility = exposure?.visibility ?? 1;
  air.globalAlpha = visibility;
  air.drawImage(map.air, 0, 0, W, fxHeight);
  back.snapshot(air);
  if (!vapor.hidden) {
    const rect = vapor.getBoundingClientRect(),
      land = vista.getBoundingClientRect();
    air.drawImage(
      vapor,
      rect.left - land.left,
      rect.top - land.top + ctxTop,
      rect.width,
      rect.height
    );
  }
  // A new selection can arrive at any point in the shutter cycle. Let
  // the visible photograph leave with the weather instead of flashing ink.
  if (exposure) {
    air.globalAlpha = 1;
    air.drawImage(exposure.canvas, 0, ctxTop, W, H);
  }
  return {
    air: air.canvas as HTMLCanvasElement,
    visibility,
    W,
    H: handoff?.height || H,
    edge: Float32Array.from(rim, (y) => H - y),
    feet: Float32Array.from(pathHeights, (y) => H - y),
    scale: handoff?.scale ?? u,
    actor: progress + (handoff?.offset || 0),
    kind,
  };
}
function finishRidge() {
  if (!handoff) return;
  handoff.air.remove();
  if (map === handoff.next) {
    pathHeights = handoff.next.feet;
    rim = handoff.next.edge;
    ridgeFill.replaceChildren(map.print);
    map.overlay = map.timing = undefined;
  }
  handoff = null;
  vista.style.removeProperty("--figure-opacity");
  vapor.style.opacity = "";
}
function rebuildRidge(old: ReturnType<typeof previousRidge>, mode: string) {
  if (!old || !map.timing || !motionOK()) return;
  const { height, sheetDelay, across, target } = map.timing;
  const overlay = map.overlay!;
  const duration = mode === "walk" ? 0.685 : mode === "size" ? 0.44 : 0.505;
  // The same cottage can sit at different heights on two pages. Carry
  // the last footfall across that resize just as we do between places.
  if (mode === "size") trek.previous = trek.last;
  timeEntry(map.timing, duration);
  const delay = time;
  const drift = old.actor - progress;
  rim = new Float32Array(W);
  pathHeights = new Float32Array(W);
  // The plate already offsets taller canvases to its baseline.
  overlay.style.height = height + "px";
  ridgeFill.replaceChildren(overlay);
  old.air.className = "outgoing";
  old.air.setAttribute("aria-hidden", "true");
  old.air.style.height = old.air.height + "px";
  vista.insertBefore(old.air, bg.canvas);
  const bounds = {
    height,
    scale: old.scale,
    offset: drift,
    next: map,
    air: old.air,
    elapsed: 0,
    advance() {
      const elapsed = (this.elapsed = clamp((time - delay) / duration));
      if (elapsed >= 1 || !motionOK()) {
        finishRidge();
        return;
      }
      const blend = phase(elapsed, 0.012, 0.98);
      if (old.visibility < 1) {
        vista.style.setProperty(
          "--figure-opacity",
          String(mix(old.visibility, 1, phase(elapsed, 0, 0.32)))
        );
      }
      this.scale = mix(old.scale, u, blend);
      this.offset = mode === "size" || kind === old.kind ? drift * (1 - blend) : 0;
      if (pick === 0) vapor.style.opacity = String(phase(elapsed, 0.45, 0.96));
      for (let x = 0; x < W; x++) {
        const f = smooth((elapsed - sheetDelay[x]) / (1 - across));
        pathHeights[x] = mix(H - old.feet[x], map.feet[x], f);
        rim[x] = H - mix(old.edge[x], target[x], f);
      }

      if (elapsed) map.paint("overlay", elapsed);
    },
  };
  handoff = bounds;
  handoff.advance();
}

// Astro persists the landscape, but replaces the page that frames it.
export function bindScene(nextField: HTMLElement) {
  // The destination stylesheet has already changed the actor's box.
  // Counter-scale its contents until the new terrain is ready to morph.
  displayScale = avatar.offsetWidth / 120;
  if (map && displayScale) drawFrame(0);
  field = nextField;
  expanded = root.matches(".archive > .land, .profile > .land");
  canTravel = document.body.classList.contains("cover");
  photoPair = $(".rail") || root;
  book = $<HTMLTemplateElement>("#reading-prop")?.content.querySelector(".book");
  const words = $(".read h1,.posts h2,.intro h1,h1")?.textContent.trim() || "Writing";
  if (sourceWords !== words) {
    sourceWords = words;
    paragraphAt = 0;
    chunk = "";
  }
}

function prepare() {
  const figure = cast[roles.indexOf(kind)].cloneNode(true) as SVGElement;
  if (reading && book) $(".laptop", figure).replaceWith(book.cloneNode(true));
  flip.replaceChildren(figure);
  const get = (sel: string) => $<SVGElement>(sel, flip);
  const part = {
    body: get(".body"),
    head: get(".nod"),
    eye: get(".blink"),
    swing: get(".sway"),
    bag: get(".pack"),
    tug: get(".tug"),
    top: get(".lid"),
    keys: [get(".typeleft"), get(".typeright")],
  } as Rig;
  part.limbs = [get(".back"), get(".front")].filter(Boolean).map((g) => ({
    shin: g.firstElementChild,
    shoe: g.lastElementChild,
    sock: kind === "run" ? g.children[1] : null,
  }));
  part.chest = [...part.body.children];

  part.hair = get(".hairTail");
  if (kind === "photo") {
    part.camera = [...get(".scope").children];
    part.finger = get(".finger");
    part.glint = get(".glint");
    part.strap = get(".strap");
  }
  if (kind === "run") {
    const watch = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    for (const [k, v] of Object.entries({
      r: 2.9,
      fill: "#14241a",
      stroke: "#9ce7a2",
      "stroke-width": 1.4,
    }))
      watch.setAttribute(k, String(v));
    part.body.append(watch);
    part.watch = watch;
  }
  rig = part;
}
function startTrek(crossing: boolean) {
  const next = places[pick].id;
  const newPlace = next !== trek.place;
  trek.previous = newPlace ? trek.last : null;
  trek.place = next;
  trek.spray.length = 0;
  const stillSwimming = trek.previous?.swimmer && roaming() && (onLake() || onCoast());
  if (!stillSwimming) trek.stroke = 0;
  trek.climb = trek.sail = trek.slide = 0;
  trek.flight = null;
  trek.landedAt = -20;
  trek.swimming = false;
  trek.diveAt = -10;
  trek.entering = false;
  if (newPlace && !crossing && onCoast() && map) progress = onCourse(map.toX(655) / W);
  if (newPlace && !crossing && onLake()) progress = onCourse(Math.min(progress, 0.36));
  if (onCoast() && map && !roaming() && progress * W > map.toX(1040) - 66 * u)
    progress = onCourse(map.toX(726) / W);
  if (!stillSwimming && roaming() && map && inWater(progress * W) && motionOK() && newPlace) {
    trek.entering = true;
    trek.diveAt = time + 0.12;
  }
}
function timeEntry(timing: NonNullable<Finished["timing"]>, duration: number) {
  if (
    !trek.previous ||
    !trek.entering ||
    trek.previous.swimmer ||
    !roaming() ||
    !inWater(progress * W)
  )
    return;
  const { w, h, height, xs, ys, times } = timing;
  const x = clamp(Math.floor(progress * w), 0, w - 1);
  const y = clamp(Math.floor(((surfaceAt(progress * W) + height - H) * h) / height), 0, h - 1);
  const column = xs.findIndex((boundary) => boundary > x) - 1;
  const row = ys.findIndex((boundary) => boundary > y) - 1;
  const contact = times[row * (xs.length - 1) + column] / 255;
  trek.diveAt = time + duration * clamp(contact - 0.08, 0.37, 0.56);
}
function dive() {
  if (!motionOK() || time - trek.diveAt < 1.07) return;
  trek.entering = false;
  trek.diveAt = time;
  restUntil = Math.min(time + 0.09, restUntil);
}

let back: ReturnType<typeof effectStrip>, front: ReturnType<typeof effectStrip>, actorX: number;
let flock: ReturnType<typeof takeOff>;
let flushed = false;
function birds(x: number) {
  if (!flushed && roaming() && motionOK() && !handoff && !travelOut && drive > 0.18) {
    // The walker is slowing down for a lookout. A runner flushes birds
    // in passing instead, without breaking stride. Gulls head out to sea.
    const passing = kind === "run" || (onCoast() && inWater(x));
    if (passing ? drive > 0.78 : Math.abs(x - goal * W) < 28 * u) {
      const id = places[pick].id;
      const side = onCoast() ? -1 : direction;
      const ahead = kind === "run" && !inWater(x) ? (131 + 72 * speedUp) * u : 0;
      const origin = passing ? x + side * ahead : goal * W;
      let top = -ctxTop;
      for (const [left, right, space] of map.room) {
        if (side > 0 ? right > origin : left < origin) top = Math.max(top, space - 103 * u);
      }
      flock = takeOff(
        id,
        time,
        W,
        u,
        origin,
        side,
        // At dusk the walk follows the near saddle, below the skyline.
        id === "evening" ? (px) => rim[Math.floor(px)] : trailY,
        top,
        nightInk()
      );
      flushed = true;
    }
  }
  if (!flock) return 0;
  const age = time - flock.at;
  if (age >= 4.5) {
    flock = undefined;
    return 0;
  }
  back.begin(Math.min(x, flock.left), Math.max(x, flock.right));
  flock.paint(bg, age);
  return beat(age, 0.12, 0.63, 2.15, 2.86);
}
let moving = false,
  awaitCross = 0,
  lingerUntil = 0;
function waypoints() {
  const stops = places[pick].route;
  if (map && onCoast()) return stops.map((n) => onCourse(map.toX(n) / W));
  if (map && onLake()) return stops.map(onCourse);
  const route = expanded ? [0.29, 0.49, 0.695, 0.32, 0.54] : stops;
  const [lo, hi] = courseLimits();
  return route.map((p) => mix(lo, hi, clamp((p - 0.06) / 0.88)));
}
function edge() {
  return Math.min(0.3, Math.max(0.052, ((kind === "run" ? 56 : 48) * u) / W));
}
function firstPosition(type: string) {
  if (type === "code") return expanded ? 0.25 : 0.164;
  if (type === "photo") return 0.174;
  if (type === "run") return 0.092;
  return waypoints()[0];
}
function facing() {
  return mix(turnSign, direction, phase(time - turnStart, 0, 0.21));
}
function face(side: number) {
  if (side && side !== direction) {
    turnSign = facing();
    direction = side;
    turnStart = motionOK() ? time : -20;
  }
}
function destination(fraction: number, manual = false) {
  goal = onCourse(fraction);
  const side = Math.sign(goal - progress);
  face(side);
  if (manual) {
    lingerUntil = time + 16;
    restUntil = time + (kind === "run" ? 0.22 : 0.092);
    arrive = -10;
    manualDestination = true;
  }
  if (isPaused) {
    if (travelOut) {
      const dir = travelOut;
      travelOut = 0;
      if (canTravel) cross(dir);
    } else progress = goal;
    drive = 0;
    drawFrame(0);
  }
}
function initRoute(keep = false, crossing = false) {
  const route = waypoints();
  if (!keep) progress = firstPosition(kind);
  startTrek(crossing);
  // A chosen photograph gets a full visit, even after a short final leg.
  lingerUntil = time + (keep && !crossing ? 21 : 14);
  if (kind === "code" && !onLake() && !onCoast()) progress = flatSpot(progress);
  progress = onCourse(progress);
  direction = 1;
  trailNo = 1;
  goal = kind === "run" ? nextTurn() : route[1];
  if (Math.abs(goal - progress) < 0.065) goal = route[2];
  if (goal < progress) direction = -1;
  restUntil = time + (kind === "run" ? 0.93 : kind === "travel" ? 0.72 : 0.22);
  if (kind === "photo") direction = 1;
  if (kind === "code") direction = progress > 0.5 ? -1 : 1;
  arrive = -10;
  drive = 0;
  footCycle = 0;
  manualDestination = false;
}
// Carry only the position across a change. The incoming SVG replaces the
// previous one immediately, even when another change interrupts the animation.
function changeOrigin() {
  if (!motionOK() || !W || !map) return null;
  return {
    at: time,
    x: (progress + (handoff?.offset || 0)) * W,
    bottom: H - groundY,
    baseline: kind === "code" ? 98 : 103,
  };
}
function endChange() {
  coatSwap = null;
  costume.style.transform = "";
}
function dress() {
  if (!coatSwap) return;
  const prev = coatSwap,
    age = time - prev.at;
  if (age >= 0.28 || !motionOK()) {
    endChange();
    return;
  }
  const settle = 1 - soft(age / 0.28);
  const x = prev.x - (progress + (handoff?.offset || 0)) * W,
    y = H - prev.bottom - groundY + ((kind === "code" ? 98 : 103) - prev.baseline) * u;
  const ease = 1 - out(age / 0.2);
  const bounce = beat(age, 0.08, 0.16, 0.17, 0.28);
  const width = 1 - 0.22 * ease + 0.01 * bounce;
  const height = 1 - 0.13 * ease + 0.024 * bounce;
  costume.style.transform =
    shiftCSS(x * settle, y * settle) +
    ` scale(${round(width)},${round(height)}) rotate(${round(-direction * 4 * ease)}deg)`;
}
function walkTo(point: number) {
  const exit = !canTravel ? 0 : point < 0.085 ? -1 : point > 0.915 ? 1 : 0;
  if (exit && (changingPlace() || travelOut === exit)) return;
  travelOut = exit;
  const reach = Math.min(0.21, (74 * u) / W);
  const to = travelOut
    ? travelOut > 0
      ? Math.min(point, progress + reach)
      : Math.max(point, progress - reach)
    : point;
  destination(to, true);
  if (!travelOut && inWater(progress * W)) dive();
}
function nextTurn() {
  const [lo, hi] = courseLimits();
  if (progress < (lo + hi) * 0.5) return mix(lo, hi, 0.964);
  // Stay in the open channel shared by the adjoining photographs.
  const next = places[placeIndex(pick + 1)].id;
  const join = next === "water" ? 0.24 : next === "cliff" ? 0.36 : 0;
  return onCourse(Math.max(join, mix(lo, hi, 0.036)));
}
function travelStep(delta: number) {
  const run = kind === "run";
  if (!delta || isPaused) return;
  if (kind === "travel") {
    const looking = pressed;
    peekLevel = spring(peekLevel, looking ? 1 : 0, looking ? 10 : 7, delta);
    if (looking) {
      drive = spring(drive, 0, 14, delta);
      return;
    }
  }
  if (run) {
    speedUp = spring(speedUp, pressed && time - holdAt > 0.17 ? 1 : 0, pressed ? 4.6 : 2.9, delta);
    if (speedUp > 0.08 && restUntil > time) restUntil = time;
  }
  if (restUntil === Infinity || time < restUntil) {
    drive = spring(drive, 0, 17, delta);
    if (arrive > 0 && travelOut && time - arrive > 0.16) {
      const dir = travelOut;
      travelOut = 0;
      awaitCross = dir;
    }
    return;
  }
  if (arrive > 0) {
    const route = waypoints();
    const lastStop = run ? trailNo >= 2 : trailNo >= route.length - 1;
    // Leave on a footfall, after looking around. A manual destination or
    // an interaction with the print stack always takes priority.
    if (lastStop && canTravel && !manualDestination && time >= lingerUntil) {
      if (
        pressed ||
        handoff ||
        time - focusAt < 1.8 ||
        photoPair.matches(":has(:focus-visible)") ||
        (hover.matches && photoPair.matches(":hover"))
      )
        return;
      awaitCross = 1;
      return;
    }
    manualDestination = false;
    if (run) {
      trailNo++;
      destination(nextTurn());
    } else {
      trailNo = (trailNo + 1) % route.length;
      if (Math.abs(progress - route[trailNo]) < 0.04) trailNo = (trailNo + 1) % route.length;
      destination(route[trailNo]);
    }
    arrive = -10;
  }
  const dist = Math.abs(goal - progress) * W,
    side = goal > progress ? 1 : -1;
  const grade = clamp(
    (trailY(progress * W + direction * 15 * u) - trailY(progress * W)) / (15 * u),
    -0.6,
    0.6
  );
  const wet = inWater(progress * W);
  const vmax = wet
    ? (run ? 101 + speedUp * 64 : 74) * (1 - 0.18 * wave(trek.stroke, 2))
    : run
      ? 168 + 96 * speedUp
      : 64;
  const speed =
    vmax *
    clamp(1 + 0.55 * Math.min(grade, 0) - Math.max(grade, 0) * 0.16, 0.54, 1.06) *
    (travelOut ? 1.38 : 1) *
    (1 + 0.85 * trek.sail + 0.24 * trek.slide - 0.19 * trek.climb);
  const rate = clamp(Math.sqrt(dist / (u * (run ? 66 : 16))), 0.16, 1);
  drive = spring(drive, rate, run ? 6.6 : 10, delta);
  // A stride covers distance along the rock, including the vertical part.
  // Some ice clefts are nearly vertical over a single screen pixel.
  const budget = delta * u * speed * Math.max(0.13, drive);
  const x = progress * W;
  const y = trailY(x);
  const distance = (dx: number) => Math.hypot(dx, trailY(x + side * dx) - y);
  let dd = Math.min(dist, budget);
  if (wet && onCoast() && side > 0 && time - trek.diveAt < 0.98) {
    // Finish the pull under water before reaching for the bank.
    const remain = Math.max(delta, 0.99 - (time - trek.diveAt));
    dd = Math.min(dd, (Math.max(0, map.toX(1040) - x) * delta) / remain);
  }
  if (distance(dd) > budget * 1.025) {
    let a = 0,
      b = dd;
    for (let i = 0; i < 11; i++) {
      const probe = (a + b) / 2;
      if (distance(probe) > budget) b = probe;
      else a = probe;
    }
    dd = a;
  }
  progress += (side * dd) / W;
  if (!wet) footCycle += (distance(dd) * (1 - trek.sail) * (1 - trek.slide)) / (u * legLength(run));
  if (dist - dd < 0.42 && distance(dist) - distance(dd) < 0.42) {
    progress = goal;
    arrive = time;
    const pause = wet ? 1.65 : trailNo % 2 ? 2.85 : 1.48;
    restUntil = time + (manualDestination ? 4.7 : run ? 3.15 : pause);
  }
}
// Do not invalidate the transparent foreground when nothing drew on it.
function saveForeground() {
  let lo = actorX,
    hi = actorX;
  for (const { x } of trek.spray) {
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  front.begin(lo, hi);
  fg.save();
}
function saveBackground() {
  back.begin(actorX);
  bg.save();
}
// One unprompted photograph per visit. Pointer release locks the framing
// even on touch screens, where pointerleave immediately follows pointerup.
let autoShot = true;
let shot: { x: number; y: number; requested: number; photo?: HTMLImageElement } | undefined;
let exposure: ReturnType<typeof expose> | undefined;
let shutterAt = Infinity;
// Keep just this landscape's gallery original. Start during the camera
// setup so a fast shot never needs to enlarge the print's colour preview.
function originalPhoto() {
  if (!map.original) {
    const image = new Image();
    image.decoding = "async";
    image.src = "/photos/" + places[pick].id + ".jpg";
    map.original = image;
  }
  return map.original;
}
function putCameraAway() {
  shot = undefined;
  exposure?.remove();
  exposure = undefined;
  shutterAt = Infinity;
}
export function takePhoto(x = map.subjectX, y = map.subjectY) {
  if (kind !== "photo" || frozen() || handoff || shot) return;
  autoShot = false;
  const request = { x: clamp(x), y: clamp(y), requested: time };
  shot = request;
  const photo = originalPhoto();
  photo.decode().then(
    () => {
      if (shot === request) shot.photo = photo;
    },
    () => {
      if (shot !== request) return;
      map.original = undefined;
      putCameraAway();
    }
  );
}

function cameraPose(delta: number) {
  const age = (time - startTime) % 12;
  if (autoShot && !frozen() && !handoff && time - startTime > 0.3) {
    const photo = originalPhoto();
    if (!pressed && time - startTime > 1.65 && photo.complete) takePhoto();
  }
  if (shot && (time - shutterAt >= 3.49 || (!exposure && time - shot.requested > 2.5))) {
    putCameraAway();
  }
  const attention = pressed || (shot && time - shutterAt < 0.62);
  const watching = shot ? 0 : beat(age, 7.2, 8.1, 9.4, 10.6);
  const target = shot?.x ?? (interest ? focusX : map.subjectX);
  if (Math.abs(target - progress) > 0.075) face(Math.sign(target - progress));
  const eye = trailY(progress * W) - 74 * u;
  const detail = H * (shot?.y ?? (interest ? focusY : map.subjectY));
  const angle = clamp(
    Math.atan2(detail - eye, Math.max(Math.abs(target - progress) * W, 95)) * 38,
    -14,
    11
  );
  frameAim = frozen() ? angle : spring(frameAim, angle, 7.5, delta);
  lift = frozen()
    ? Number(pressed)
    : spring(lift, attention ? 1 : watching, attention ? 9 : 7, delta);
  if (shot?.photo && !exposure && lift > 0.97 && time - shot.requested >= 0.32) {
    shutterAt = time;
    exposure = expose(vista, map, shot.photo, map.available, target * W, detail);
  }
  exposure?.paint(time - shutterAt);
}

function drawFrame(delta: number) {
  if (!map || !rig || !pathHeights || !W || !H || moving) return;
  moving = true;

  handoff?.advance();
  const fullU = u;
  if (handoff && handoff.scale !== u) {
    u = handoff.scale;
  }
  const z = kind;
  progress = onCourse(progress);
  goal = onCourse(goal);
  if (roaming()) travelStep(delta);
  const x = (progress + (handoff?.offset || 0)) * W;
  const launching = handoff && roaming() && trek.entering && time < trek.diveAt;
  const wet = !launching && inWater(handoff ? progress * W : x);
  const afloat = wet && !roaming();
  let y = trailY(x) + (afloat ? 1.8 * wave(time, 0.49) * u : 0);
  // Carry the actor's position across changing viewport heights. The swim
  // line need not coincide with either photograph's skyline.
  if (handoff && trek.previous) {
    const { bottom } = trek.previous;
    y = mix(H - bottom, y, phase(handoff.elapsed, 0, 0.95));
  } else if (!handoff) trek.previous = null;
  groundY = y;
  const wantsLook = interest || time - focusAt < 1.6;
  actorX = x;
  back.clear();
  front.clear();
  const watching = birds(x);
  const gaze = wantsLook ? clamp((focusY * H - y + 64 * u) / 140, -1, 1) : 0;
  lookX = spring(lookX, wantsLook ? clamp((focusX - progress) * 4, -1, 1) : 0, 8, delta);
  lookY = spring(lookY, pressed ? gaze : mix(gaze, -1, watching), 8, delta);
  if (!root.dataset.boot) animatePlace();
  if (z === "photo") cameraPose(delta);
  const glideHeight = terrainStep(x, y, delta, wet);
  const signX = facing();
  const away = 1 - Math.abs(signX);
  const baseY = y - (z === "code" ? 98 : 103) * u - glideHeight;
  if (trek.sail > 0) {
    back.begin(x);
    canopy(x, baseY, trek.sail);
  }
  avatar.style.transform =
    shiftCSS(x - 60 * u, baseY) + (u === displayScale ? "" : ` scale(${u / displayScale})`);
  // Retain a narrow profile even if the animation pauses midway through a turn.
  const profile = Math.max(0.24, Math.abs(signX) * (1 + 0.65 * away));
  flip.style.transform =
    "scale(" + round(signX < 0 ? -profile : profile) + "," + round(1 - 0.039 * away) + ")";
  if (trek.swimming) swimPose(x, y, delta);
  else landPose(x, y);
  terrainAtmosphere(x, y, baseY);
  drawSpray();
  if (trek.place === places[pick].id)
    trek.last = { bottom: H - y + glideHeight, swimmer: trek.swimming };
  dress();
  smoke();

  // A transparent full-width canvas still costs a layer blend. Leave it
  // out of the compositor until a glow, canopy or splash needs it.
  back.finish();
  front.finish();

  u = fullU;

  moving = false;
  if (awaitCross) {
    const step = awaitCross;
    awaitCross = 0;
    if (canTravel) cross(step);
  }
}
function shiftCSS(a: number, b: number) {
  // A walking step often advances less than one pixel per display frame.
  return "translate3d(" + round(a) + "px," + round(b) + "px,0)";
}
let paragraphAt = 0,
  chunk = "",
  keyPulse = -10;
function extractLine() {
  if (!sourceWords) return;
  const room = Math.max(
    6,
    Math.floor((W * (direction > 0 ? 1 - progress : progress) - 54 * u) / Math.max(6, 7.6 * u)) - 1
  );
  const n = clamp(room, 6, 45);
  if (paragraphAt >= sourceWords.length) paragraphAt = 0;
  const slice = sourceWords.slice(paragraphAt, paragraphAt + n);
  const cut = slice.lastIndexOf(" ");
  const endsWord = !sourceWords[paragraphAt + n] || sourceWords[paragraphAt + n] === " ";
  const next = !endsWord && cut > n * 0.54 ? cut : slice.length;
  chunk = slice.slice(0, next).trim();
  paragraphAt += next;
  while (sourceWords[paragraphAt] === " ") paragraphAt++;
  typed = 0;
  typedAt = time;
}
function typeMore(byHand: boolean) {
  if (!chunk || (typed >= chunk.length && byHand)) extractLine();
  if (!chunk) return;
  if (byHand) {
    manualAt = time;
    const gap = chunk.indexOf(" ", typed + 1);
    typed = gap === -1 ? chunk.length : gap + 1;
  } else if (typed < chunk.length) typed++;
  else {
    if (time - typedAt > 1.92) extractLine();
    return;
  }
  keyPulse = typedAt = time;
}
function typing(now: number, x: number) {
  const begin = now - startTime,
    still = isPaused;
  if (reading) {
    const breath = wave(now, 0.38);
    tr(rig.head, rot(5 + breath * 2, 60, 41));
    tr(rig.body, shift(0, 0.6 * breath));
    tr(rig.hair, rot(-8 * crosswind(now, x), -10, 0));
    swingEye(1.05);
    return;
  }
  const raised = still ? 1 : phase(begin, 0.04, 0.48);
  const nowKey = beat(time - keyPulse, 0, 0.03, 0.075, 0.19);
  tr(
    rig.top,
    "translate(83 74) matrix(1 0 " +
      round((1 - raised) * 1.37) +
      " " +
      round(0.12 + 0.88 * raised) +
      " 0 0) translate(-83 -74)"
  );
  if (!chunk) extractLine();
  if (!still && begin > 0.56 && time - manualAt > 0.9) {
    const next = chunk[typed - 1],
      delay =
        next === " "
          ? 0.18
          : /[.,!?—]/.test(next)
            ? 0.37
            : 0.069 + rand(typed + paragraphAt) * 0.067;
    if (now - typedAt > delay) typeMore(false);
  }
  const taps = now - keyPulse < 0.22;
  const a = taps ? nowKey : 0,
    bob = wave(now, 0.45);
  tr(rig.body, shift(0, 0.5 * bob + a * 0.66) + " " + rot(a * 1.5, 38, 86));
  tr(rig.head, rot((time - typedAt > 0.4 ? -8 : 1) + bob * 2 + a * 2, 60, 41));
  tr(rig.hair, rot(-8 * crosswind(now, x), -10, 0));
  swingEye(1.05);
  const limbs = rig.keys;
  tr(limbs[0], rot((typed % 2 === 0 ? a * 9 : 0) - 1.5, 42, 65));
  tr(limbs[1], rot((typed % 2 === 1 ? a * 10 : 0) - 2, 55, 60));
}
let lastVapor = -50,
  chimneyCloud: CanvasImageSource | undefined;
function smoke() {
  if (pick !== 0 || opening || time - lastVapor < 1 / 18) return;
  lastVapor = time;
  vap.clearRect(0, 0, 300, 210);
  const dark = nightInk();
  // A loose comma of letters, sometimes splitting as the air catches it.
  // Leave the letter big enough to read when the available gap is small.
  const breeze = map ? Math.abs(crosswind(time, map.toX(1630))) : 0.36;
  const pull = 74 + 62 * breeze;
  const wind = (t: number) => 204 - t * t * pull - 24 * t * Math.sin(9 * t - time * 0.82);
  vap.save();
  for (let i = 0; i < 5; i++) {
    const t = fract(time * 0.162 + i / 5);
    vap.globalAlpha = beat(t, 0, 0.24, 0.46, 1) * (dark ? 0.36 : 0.51);
    const w = 30 + 111 * t;
    vap.drawImage(chimneyCloud!, wind(t) - w / 2, 195 - 170 * t - w * 0.46, w, w * 0.91);
  }
  vap.fillStyle = dark ? "#b2ebbe" : "#24553d";
  for (let i = 0; i < 10; i++) {
    const n = time * 1.72 - i,
      age = (i + fract(n)) / 10;
    const letter = Math.floor(n) + sourceWords.length * 20;
    const lean = wave((letter % 13) / 13 + age * 1.13);
    const ox = wind(age) + lean * 29 * age;
    const oy = 199 - 173 * age + age * 5 * wave(age + letter * 0.31);
    vap.save();
    vap.translate(ox, oy);
    vap.rotate(-0.16 - 0.46 * age + 0.33 * lean);
    vap.globalAlpha = beat(age, 0, 0.08, 0.23, 0.97) * 0.86;
    vap.fillText(sourceWords[letter % sourceWords.length], 0, 0);
    vap.restore();
  }
  vap.restore();
}
function flatSpot(x: number) {
  if (!pathHeights || !W || !map) return x;
  const span = (kind === "run" ? 24 : kind === "code" ? 43 : 54) * u;
  const boundary = kind === "code" ? (x > 0.53 ? 0.94 : 0.43) : 0.86;
  const last = Math.min(W - span - 6, W * boundary);
  let best = Infinity,
    at = x;
  for (
    let i = Math.max(span + 15, W * (kind === "code" && x > 0.53 ? 0.61 : 0.12));
    i <= last;
    i += 2
  ) {
    let low = Infinity,
      hi = -Infinity,
      cost = 0;
    for (let px = i - span; px <= i + span; px += Math.max(1, span / 20)) {
      const h = rim[clamp(Math.round(px), 0, rim.length - 1)];
      low = Math.min(low, h);
      hi = Math.max(hi, h);
      cost += Math.abs(groundAt(i) - h);
    }
    cost =
      0.85 * (hi - low) +
      0.025 * cost +
      0.092 * Math.abs(i - W * x) +
      0.075 * Math.max(0, H * 0.35 - groundAt(i));
    if (cost < best) {
      at = i / W;
      best = cost;
    }
  }
  return at;
}
let opening: ReturnType<typeof boot> | undefined, began: number, onCross: (step: number) => void;
function cross(step: number) {
  lingerUntil = time + 16;
  onCross?.(step);
}
function stopOpening() {
  opening?.finish();
  opening = undefined;
  delete root.dataset.boot;
}
function setPaused(value: boolean) {
  isPaused = value;
  if (value) {
    putCameraAway();
    stopOpening();
    finishRidge();
    endChange();
    drawFrame(0);
  }
}
function advance(delta: number) {
  if (isPaused || !map) return;
  time += delta;
  drawFrame(delta);
  if (opening) {
    const t = time - began;
    opening.refresh(Math.min(t, 0.4));
    if (t >= 0.4) stopOpening();
  }
}
function cycle() {
  if (book && kind === "code" && !reading) return selectCharacter("read");
  return selectCharacter(roles[(roles.indexOf(kind) + 1) % roles.length]);
}
export function selectCharacter(name: string) {
  // Reading shares the seated rig, with its own prop and idle motion.
  const next = name === "walk" ? "travel" : name === "read" ? "code" : name;
  if (!roles.includes(next) || (name === "read" && !book)) return;
  if (map) {
    putCameraAway();
    stopOpening();
    endChange();
    coatSwap = changeOrigin();
  }
  reading = name === "read";
  kind = next;
  if (!map) return name;
  pressed = false;
  lift = speedUp = 0;
  startTime = time;
  prepare();
  initRoute(true);
  drawFrame(0);
  return reading ? "read" : kind;
}
function aim(x: number, y: number, inside: boolean) {
  focusX = x;
  focusY = y;
  interest = inside;
}
export function cancelPress() {
  pressed = false;
}
function press(value: boolean) {
  stopOpening();
  pressed = value;
  if (value) {
    holdAt = time;
    return;
  }
  focusAt = time;
  if (kind === "travel") walkTo(focusX);
  if (kind === "photo") takePhoto(focusX, focusY);
  if (kind === "code" && !reading) typeMore(true);
  drawFrame(0);
}
function nudge(dir: number) {
  if (map && roaming()) destination(progress + 0.11 * dir, true);
}
function exposeSky(next: HTMLCanvasElement, changed: boolean, altitude: number) {
  next.style.height = altitude + "px";
  let prev = airSpace.lastElementChild as HTMLCanvasElement | null;
  if (next === prev) return;
  if (!prev || !changed || !motionOK()) {
    airSpace.replaceChildren(next);
    return;
  }
  // An interrupted turn starts at the light currently on screen. Flatten the
  // two exposures once so even a long swipe never leaves a third layer behind.
  if (prev.previousElementSibling) {
    const { width, height } = prev;
    const mixed = draw(width, height) as CanvasRenderingContext2D;
    mixed.canvas.style.height = prev.style.height;
    const first = prev.previousElementSibling as HTMLCanvasElement;
    const oldHeight = (height * parseFloat(first.style.height)) / parseFloat(prev.style.height);
    mixed.drawImage(first, 0, height - oldHeight, width, oldHeight);
    mixed.globalAlpha = Number(getComputedStyle(prev).opacity);
    mixed.drawImage(prev, 0, 0);
    prev.getAnimations().forEach((a) => a.cancel());
    prev = mixed.canvas;
  }
  airSpace.replaceChildren(prev, next);
  const fade = next.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 505,
    easing: "cubic-bezier(.36,.04,.22,1)",
    fill: "backwards",
  });
  // Back can reuse either canvas while this fade is still finishing.
  const finish = () => {
    if (next === airSpace.lastElementChild && next.previousElementSibling === prev) prev?.remove();
  };
  fade.finished.then(finish, finish);
}

// Character clearances use the actual text and controls, separately
// from the soft mist over the full column of type.
function clearances(height: number, scale: number, land: DOMRect) {
  const obstacles = canTravel
    ? [...field.querySelectorAll(".read, .place, .rail")]
    : [field.querySelector(".profile-footer") || field.querySelector("main")].filter(
        (el) => el !== null
      );
  return obstacles
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => [
      Math.floor(r.left - land.left - 24 * scale),
      Math.ceil(r.right - land.left + 24 * scale),
      Math.ceil(r.bottom - land.bottom + height + 103 * scale),
    ]);
}

async function prepareScene({
  index,
  sources,
  travel,
  morph,
  desk,
  callback,
  signal,
  retry,
  dark,
}: {
  index: number;
  sources: Sources;
  travel: number;
  morph: boolean;
  desk: boolean;
  callback: (step: number) => void;
  signal: AbortSignal;
  retry: () => void;
  dark: boolean;
}) {
  // Take all layout measurements before starting any asynchronous work.
  const cfg = places[index];
  const width = root.clientWidth;
  const altitude = Math.max(root.clientHeight, document.body.clientHeight);
  const scale = avatar.offsetWidth / 120;
  const { left, right } = field.getBoundingClientRect();
  // getBoundingClientRect includes the in-flight glide. Compute the crop
  // and walking limits in the destination's layout coordinates.
  const land = root.getBoundingClientRect();
  const transform = getComputedStyle(root).transform;
  if (transform !== "none") land.y -= new DOMMatrixReadOnly(transform).m42;
  const crop = framingFor(root, cfg, width, altitude, land.bottom);
  const room = clearances(crop.H, scale, land);
  const height = Math.round(Math.min(altitude, crop.H + scale * 194 + 47));
  const dpr = devicePixelRatio || 1;
  const density = Math.min(2, dpr, Math.sqrt(1650000 / (width * height)));
  const first = !map;
  const changed = index !== pick;
  const dir = travel || (index > pick ? 1 : -1);
  const enter = first && motionOK() && !document.documentElement.hasAttribute("data-navigation");
  const input = {
    cfg,
    sources,
    chimney: index === 0 && !chimneyCloud,
    W: width,
    altitude,
    crop,
    field: { left, right },
    fxHeight: height,
    dark,
    dpr,
    density,
    first,
    opening: enter,
    morph,
    dir,
    time,
    previous:
      (changed || morph) && map && W === width && motionOK()
        ? {
            H,
            print: map.print,
            edge: Float32Array.from(rim, (y) => H - y),
            // A page resize opens outwards from the actor's current position.
            origin: morph && !changed ? progress + (handoff?.offset || 0) : undefined,
          }
        : null,
  };
  const rendered = await renderPrint(input, signal, retry, (download) => {
    root.dispatchEvent(new CustomEvent("landscape-lookup", { detail: download }));
  });
  if (!rendered || signal.aborted) {
    rendered?.dispose?.();
    return;
  }
  const { sky, screen, size, chimney, ...layers } = rendered;
  const frame = project(size, width, crop);
  return () => {
    if (signal.aborted || nightInk() !== dark) {
      rendered.dispose?.();
      return false;
    }
    chimneyCloud ??= chimney;
    // Outside Writing the programmer returns to walking with a new print.
    // The reader shares that rig but keeps the book while still on About.
    const leaveDesk = !first && kind === "code" && (!reading || morph);
    const targetKind = desk ? "code" : leaveDesk ? "travel" : kind;
    const roleChanged = !first && (kind !== targetKind || (morph && reading));
    const before = rendered.timing ? previousRidge() : null;
    const nextSwap = roleChanged ? changeOrigin() : null;
    putCameraAway();
    flock = undefined;
    if (changed) {
      flushed = false;
      autoShot = true;
      if (kind === "photo") startTime = time;
    }
    stopOpening();
    finishRidge();
    map?.dispose?.();
    weatherStart = undefined;
    weatherFrame = -1;
    pick = index;
    onCross = callback;
    W = width;
    root.style.setProperty("--altitude", altitude + "px");
    if (canTravel && document.documentElement.dataset.scene !== cfg.id) {
      document.documentElement.dataset.scene = cfg.id;
      document.documentElement.style.setProperty("--scene-green", skyPalette[cfg.id].green);
      document.documentElement.style.setProperty("--scene-key", skyPalette[cfg.id].key);
    }

    H = crop.H;
    vista.style.height = H + "px";
    vista.style.setProperty("--plate-height", H + "px");
    u = displayScale = scale;
    fxHeight = height;
    ctxTop = fxHeight - H;
    const { air } = layers;
    air.className = "outside";
    air.hidden = true;
    air.setAttribute("aria-hidden", "true");
    air.style.height = fxHeight + "px";
    $(".outside", root).replaceWith(air);
    back = effectStrip(bg, W, fxHeight, ctxTop, density, u);
    front = effectStrip(fg, W, fxHeight, ctxTop, density, u);

    const [tx, ty] = cfg.subject;
    map = {
      ...frame,
      ...layers,
      room,
      available: crop.available,
      subjectX: clamp(frame.toX(tx) / W, 0.045, 0.955),
      subjectY: frame.toY(ty) / H,
    };
    rim = map.edge;
    pathHeights = map.feet;

    root.dataset.exposure = document.documentElement.dataset.theme;
    exposeSky(sky, changed || morph, altitude);
    ridgeFill.replaceChildren(map.print);
    vapor.style.left = `calc(${(map.toX(1630) / W) * 100}% - 102px)`;
    vapor.style.top = map.toY(456) - 101 + "px";
    // Keep the chimney anchored while shortening the plume under low controls.
    vapor.style.scale = String(clamp((map.toY(456) - H + crop.available - 6) / 101, 0.35, 1));
    vapor.hidden = index !== 0;
    lastVapor = -50;
    if (first) {
      kind = targetKind;
      prepare();
      initRoute();
    } else {
      if (roleChanged) {
        endChange();
        coatSwap = nextSwap;
        kind = targetKind;
        pressed = reading = false;
        lift = speedUp = 0;
        startTime = time;
        prepare();
      }
      if (changed || roleChanged || morph) {
        const stride = footCycle,
          speed = drive;
        travelOut = awaitCross = 0;
        initRoute(true, !!travel);
        if (!roleChanged) {
          footCycle = stride;
          drive = speed;
        }
        if (travel) {
          goal = onCourse(progress + dir * Math.min(0.17, (38 * u) / W));
          direction = dir;
          restUntil = time + 0.1;
          drive = 0.16;
          trailNo = 0;
        }
      }
    }
    if (before) rebuildRidge(before, travel ? "walk" : changed ? "place" : "size");
    root.dataset.ready = "true";
    // pagereveal may have started a document transition during development.
    if (screen && motionOK() && !document.documentElement.hasAttribute("data-navigation")) {
      opening = boot(screen);
      began = time;
      root.dataset.boot = "step";
      opening.refresh(0);
    }
    drawFrame(0);
    return reading ? "read" : kind;
  };
}
export { changingPlace, prepareScene, setPaused, advance as step, cycle, press, aim, nudge };

export {
  root,
  crosswind,
  saveForeground,
  saveBackground,
  u,
  nightInk,
  W,
  pick,
  direction,
  rig,
  time,
  lookX,
  lookY,
  kind,
  handoff,
  groundY,
  drive,
  footCycle,
  arrive,
  lift,
  speedUp,
  startTime,
  restUntil,
  peekLevel,
  focusY,
  frozen,
  frameAim,
  shutterAt,
  map,
  H,
  ctxTop,
  groundAt,
  edge,
  fg,
  $,
  flip,
  goal,
  pressed,
  progress,
  motionOK,
  bg,
  typing,
  vista,
  vapor,
  costume,
  isPaused,
};
