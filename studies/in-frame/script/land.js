// Source-space framing. Leave space for the subject below the waterline.
// The tall walls on the coast and glacier are allowed to rise beside the text.
function framingFor(index, W, altitude) {
  const {
    id,
    frame: [minSpan, pivot, focus, near, far, top],
  } = places[index];
  const broad = W / altitude;
  let span = clamp((2000 * broad) / 1.48, minSpan, 2000);
  // Keep the entire gull or crop it out. Never split the wing at the bezel.
  if (id === "water" && span < 2000 && (2000 - span) * pivot < 290)
    span = broad > 1.31 ? 2000 : 1515;
  // Wide screens see the full width of the negative. A natural crop
  // at the top is preferable to a stretched print or vertical side seams.
  const x = (2000 - span) * pivot;
  const scale = W / span;
  const base = vista.getBoundingClientRect();
  const caption = (viewfinder ? leaf : $(".leaf>footer", root)).getBoundingClientRect();
  const available = closeup
    ? altitude * 0.66
    : isUp()
      ? base.bottom - caption.bottom
      : altitude * 0.34;
  const clearance = closeup ? altitude * 0.18 : clamp(altitude * 0.091, 52, 100);
  let bottom = clamp(focus + Math.max(available - clearance, 75) / scale, near, far);
  // Trade a little foreground for the tip of the ice or cliff on panoramic
  // displays. The swimming channel and the glacier saddle must stay in shot.
  if (!closeup && (id === "glacier" || id === "cliff")) {
    const ice = id === "glacier";
    const summit = ice ? 65 : 87;
    const floor = ice ? 788 : 991;
    bottom = Math.min(bottom, Math.max(floor, summit + (altitude - 63) / scale));
  }
  const H = Math.ceil(
    Math.min(altitude, Math.max(altitude * 0.31, (bottom - top) * scale * 1.004 + 14))
  );
  return { x, span, bottom, H, available, top };
}

function walkingRoom(H, unit) {
  if (!isUp()) return [];
  const base = vista.getBoundingClientRect();
  if (closeup) {
    if (root.classList.contains("profile")) {
      const bio = $("#about").getBoundingClientRect();
      const contacts = $("#contacts").getBoundingClientRect();
      return [
        [
          bio.left - base.left - 20,
          bio.right - base.left + 20,
          contacts.bottom - base.bottom + H + 110 * unit,
        ],
      ];
    }
    const intro = $(".studioHead", root).getBoundingClientRect();
    const logo = sign.getBoundingClientRect();
    const prompt = invitation.getBoundingClientRect();
    // Reserve room for the longest gesture description, whichever coat
    // the reader chooses. The studio heading itself spans the whole page.
    const lines = prompt.width < 342 ? 2 : 1;
    const bottom = Math.max(
      intro.bottom,
      prompt.top + lines * parseFloat(getComputedStyle(invitation).lineHeight)
    );
    const right = Math.min(
      intro.right,
      Math.max(prompt.right, intro.left + Math.min(477, base.width * 0.52))
    );
    return [{ left: intro.left, right, bottom }, logo].map((r) => [
      Math.floor(r.left - base.left - 32 * unit),
      Math.ceil(r.right - base.left + 32 * unit),
      Math.ceil(r.bottom - base.bottom + H + 110 * unit),
    ]);
  }
  const footer = $(".leaf>footer", root).getBoundingClientRect();
  const cards = pile.getBoundingClientRect();
  const head = unit * 103;
  return [footer, cards].map((r, i) => [
    Math.floor(r.left - base.left - 32 * unit),
    Math.ceil(r.right - base.left + 32 * unit),
    Math.ceil((i ? r.bottom + 12 : r.top + r.height / 2 + 17) + head - base.bottom + H),
  ]);
}

function composition(cfg, pic, W, altitude, crop) {
  const { x, span, H, bottom, available } = crop;
  const frame = project(cfg, pic, W, H, x, span, bottom);
  const { toY, fromX, left, right } = frame;
  const ice = cfg.id === "glacier";
  const unit = layoutUnit;
  const room = walkingRoom(H, unit);
  // A continuous bank of mist follows the relief and dissolves towards
  // the type. The upper ridgeline remains visible through it. Never cut
  // holes around individual controls or resize one axis of the photograph.
  const textFloor = H - available;
  const feather = clamp(available * 0.65, 94, 274);
  const reach = clamp(W * 0.19, 96, 329);
  const edges = closeup
    ? room
    : [
        [
          Math.min(room[0]?.[0] ?? 0, room[1]?.[0] ?? 0) + 24 * unit,
          Math.max(room[0]?.[1] ?? W, room[1]?.[1] ?? W) - 24 * unit,
          textFloor + 110 * unit,
        ],
      ];
  const banks = edges.map(([a, b, y]) => {
    const edge = new Float32Array(W + 1),
      fog = new Float32Array(W + 1);
    const depth = closeup ? clamp(altitude * 0.22, 84, 171) : feather;
    for (let i = 0; i <= W; i++) {
      const side = phase(Math.max(a - i, i - b), -reach * 0.05, reach);
      const x = fromX(i);
      const slope = (interp(cfg.ridge, x - 147) + interp(cfg.ridge, x + 147)) * 0.5 - cfg.frame[2];
      const lift = clamp(slope * 0.00062, -0.13, 0.14);
      fog[i] = y - 110 * unit + depth * ((closeup ? -0.04 : -0.195) + lift - 0.42 * side);
      edge[i] = closeup ? 0.022 + 0.978 * side : 0.027 + 0.49 * side;
    }
    return { edge, fog, depth };
  });
  // The left column of ice extends beyond the source. Scatter its light
  // back into the paper along the diagonal of the wall, never a flat cap.
  const iceFog = ice
    ? Float32Array.from({ length: W + 1 }, (_, i) => toY(251 + 185 * phase(fromX(i), 540, 0)))
    : null;
  const top = toY(0);
  // If the photograph fills the height of the screen, let the ink disperse
  // at the upper edge. Keep lower skylines fully opaque at their true edge.
  const crestY = altitude - H + toY(crop.top);
  const overhead = phase(crestY, 42, -38);
  const bank = Math.min(202, altitude * 0.27);
  const strength = (px, py) => {
    if (px < left || px > right || py < top) return 0;
    const i = px | 0;
    let a = overhead ? mix(1, phase(altitude - H + py, 0, bank), overhead) : 1;
    if (ice && fromX(px) < 573 && py < iceFog[i]) a *= phase(py, top, iceFog[i]);
    for (let j = 0; j < banks.length; j++) {
      const { edge, fog, depth } = banks[j];
      if (py < fog[i] + depth) a *= mix(edge[i], 1, phase(py, fog[i], fog[i] + depth));
    }
    return a;
  };
  return { ...frame, room, strength, altitude, caption: altitude - available };
}

function groundAt(x) {
  if (!pathHeights || !W) return 0;
  const v = clamp(x, 0, pathHeights.length - 1);
  return mix(pathHeights[Math.floor(v)], pathHeights[Math.ceil(v)], fract(v));
}
// Measure the destination size before laying out its terrain. During the
// handoff, the rendered body scales independently around its planted feet.
let layoutUnit = 1;
function canvases(height = reader.clientHeight) {
  u = layoutUnit;
  fxHeight = Math.round(Math.min(height, H + u * 194 + 47));
  ctxTop = fxHeight - H;
  const dpr = Math.min(modest ? 1.25 : 2, window.devicePixelRatio || 1);
  for (const c of [bg, fg]) {
    c.canvas.style.height = fxHeight + "px";
    c.canvas.style.setProperty("--air-offset", -ctxTop + "px");
    const width = Math.round(W * dpr),
      height = Math.round(fxHeight * dpr);
    if (c.canvas.width !== width) c.canvas.width = width;
    if (c.canvas.height !== height) c.canvas.height = height;
    c.setTransform(dpr, 0, 0, dpr, 0, dpr * ctxTop);
    c.lineCap = c.lineJoin = "round";
  }
}

// The outgoing and incoming prints share the bottom of the viewport.
// The actor's feet ease between their two routes as the ink changes.
let handoff = null,
  pendingRidge = null;
const cachedLand = new Map();
const printBudget = modest ? 4_400_000 : 10_400_000;
let cachedArea = 0;
function shelve(token, entry) {
  if (cachedLand.has(token)) return;
  const area = entry.print.width * entry.print.height;
  if (area > printBudget) return;
  while (cachedLand.size && (cachedLand.size >= places.length || cachedArea + area > printBudget)) {
    const [key, old] = cachedLand.entries().next().value;
    cachedArea -= old.print.width * old.print.height;
    cachedLand.delete(key);
  }
  cachedLand.set(token, entry);
  cachedArea += area;
}
function previousRidge() {
  if (!map || !motionOK() || !pathHeights || !isUp()) return null;
  // Carry the current air and water into the first instant of the turn.
  const air = draw(W, fxHeight, false);
  air.drawImage(bg.canvas, 0, 0, W, fxHeight);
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
  return {
    air: air.canvas,
    origin: handoff?.origin ?? map.toY(0) - H,
    ground: groundY - H,
    print: handoff?.ctx.canvas || map.print,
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
  if (map === handoff.next) {
    pathHeights = handoff.next.feet;
    rim = handoff.next.edge;
    ridgeFill.replaceChildren(map.print);
  }
  handoff = null;
  vapor.style.opacity = "";
}
// Develop a whole character at a time. Ink at the lip of an ascending
// ridge sets from the foot up. A receding peak clears in the other direction.
// Every mark keeps the very same coordinates in both exposures.
// The wave has one arrival time per printed letter. The browser composites
// the two full-resolution prints. No readback of either photograph is needed.
function ridgeWave(old, target, height, sheetDelay, across) {
  const size = clamp(W * 0.0057, 4.35, 6.12);
  const w = Math.ceil(W / (size * 0.602)),
    h = Math.ceil(height / (size * 1.04));
  const times = new Uint8Array(w * h);
  for (let i = 0; i < w; i++) {
    const col = Math.floor(((i + 0.5) * W) / w);
    const before = old.edge[col],
      after = target[col];
    const gap = after - before,
      low = Math.min(before, after);
    const incline = phase(Math.abs(gap), 12, 97);
    for (let j = 0; j < h; j++) {
      const n = j * w + i,
        level = height * (1 - (j + 0.5) / h);
      const climb = incline * phase(level, low - 68, low + 12);
      const turn = gap ? clamp((level - before) / gap) : 0.5;
      const depth = 1 - clamp(level / Math.max(1, low));
      const mark = mix(0.37 + 0.39 * depth, 0.14 + 0.72 * turn, climb);
      const onset = sheetDelay[col] + (1 - across) * clamp(mark + 0.16 * (rand(n) - 0.5), 0.1, 0.9);
      times[n] = Math.round(onset * 255);
    }
  }
  return { w, h, times };
}
function ridgeLayers(ctx, wave, old, target, height) {
  const { w, h, times } = wave;
  const { width, height: ph } = ctx.canvas;
  const mask = draw(w, h),
    field = mask.createImageData(w, h);
  const front = draw(width, ph, false);
  const alpha = new Uint8ClampedArray(256);
  const lay = (layer, print, size) => {
    const y = (ph * size) / height;
    layer.globalCompositeOperation = "source-over";
    layer.clearRect(0, 0, width, ph);
    layer.drawImage(print, 0, ph - y, width, y);
  };
  const expose = (layer, mode) => {
    layer.globalCompositeOperation = mode;
    layer.imageSmoothingEnabled = false;
    layer.drawImage(mask.canvas, 0, 0, width, ph);
    layer.imageSmoothingEnabled = true;
  };
  return (elapsed) => {
    lay(ctx, old.print, old.H);
    if (!elapsed) return;
    const now = elapsed * 255;
    for (let i = 0; i < 256; i++) alpha[i] = 255 * smooth((now - i + 20) / 40);
    for (let i = 0; i < times.length; i++) field.data[i * 4 + 3] = alpha[times[i]];
    mask.putImageData(field, 0, 0);
    expose(ctx, "destination-out");
    lay(front, target.print, target.H);
    expose(front, "destination-in");
    // Add complementary premultiplied weights. Transparent sky and the
    // softer edges of individual letters keep their coverage throughout.
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(front.canvas, 0, 0);
  };
}
function rebuildRidge(old, mode, dir = 1) {
  if (!old || !map || old.W !== W || !motionOK()) return;
  if (old.print === map.print) return;
  const height = Math.max(old.H, H);
  const density = Math.min(
    window.devicePixelRatio || 1,
    modest ? 1.6 : 2,
    Math.sqrt((modest ? 750000 : 1400000) / (W * height))
  );
  const w = Math.ceil(W * density),
    h = Math.ceil(height * density);
  const ctx = draw(w, h, false);
  // A size change keeps the same photograph and horizontal crop. Move the
  // two prints in registration instead of dissolving individual letters.
  const sizing = mode === "size";
  const origin = map.toY(0) - H;
  function pan(t) {
    const shift = ((origin - old.origin) * h) / height;
    const paint = (print, size, offset, opacity) => {
      const ph = (size * h) / height;
      ctx.globalAlpha = opacity;
      ctx.drawImage(print, 0, h - ph + offset, w, ph);
    };
    ctx.clearRect(0, 0, w, h);
    // Lay the print with the most foreground underneath throughout the move.
    if (shift < 0) {
      paint(map.print, H, -shift * (1 - t), 1);
      paint(old.print, old.H, shift * t, 1 - t);
    } else {
      paint(old.print, old.H, shift * t, 1);
      paint(map.print, H, -shift * (1 - t), t);
    }
  }
  const target = Float32Array.from(map.edge, (y) => H - y);
  const distance = Math.max(old.actor, 1 - old.actor);
  const from = old.actor;
  const write = mode === "line";
  const across = write ? 0.39 : sizing ? 0 : 0.32;
  const sheetDelay = Float32Array.from(
    { length: W },
    (_, x) =>
      across * (write || sizing ? Math.abs(x / W - from) / distance : dir > 0 ? 1 - x / W : x / W)
  );
  const wave = sizing ? null : ridgeWave(old, target, height, sheetDelay, across);
  const paint = sizing ? null : ridgeLayers(ctx, wave, old, map, height);
  const duration = mode === "walk" ? 0.65 : sizing ? 0.51 : write ? 0.46 : 0.445;
  if (mode === "walk" || mode === "place") timeEntry(wave.times, wave.w, wave.h, height, duration);
  const delay = time;
  const drift = old.actor - progress;
  rim = new Float32Array(W);
  pathHeights = new Float32Array(W);
  ctx.canvas.style.cssText = "top:auto;bottom:0;height:" + height + "px";
  ridgeFill.replaceChildren(ctx.canvas);
  const bounds = {
    changing: mode === "place" || mode === "walk",
    height,
    ctx,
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
      const lift = sizing ? soft(elapsed) : phase(elapsed, 0.012, 0.98);
      if (sizing) {
        this.origin = mix(old.origin, origin, lift);
        this.ground = old.ground;
        this.zoom = lift;
      }
      this.scale = mix(old.scale, u, lift);
      this.offset = kind === old.kind ? drift * (1 - lift) : 0;
      if (pick === 0) vapor.style.opacity = String(phase(elapsed, 0.45, 0.96));
      for (let x = 0; x < W; x++) {
        const f = sizing ? lift : smooth((elapsed - sheetDelay[x]) / (1 - across));
        pathHeights[x] = mix(H - old.feet[x], map.feet[x], f);
        rim[x] = H - mix(old.edge[x], target[x], f);
      }
      if (sizing) return pan(lift);
      paint(elapsed);
    },
  };
  // showPrint draws the first frame immediately after installing this state.
  handoff = bounds;
}

let lastStamp = "",
  turnDirection = 1,
  preparing = null,
  prepareFrame = 0,
  generation = 0,
  printing = null,
  printFrame = 0;
const printKeyFor = (index, w, { H, available }) =>
  [
    w,
    H,
    Math.round(available),
    layoutUnit,
    leaf.offsetWidth,
    leaf.offsetHeight,
    nightInk(),
    isUp(),
    page.clientHeight,
    index,
    closeup,
    root.classList.contains("profile"),
    document.fonts.check("16px GMono"),
    customLine,
  ].join("|");

function* developLand(cfg, pic, W, crop, altitude) {
  const frame = composition(cfg, pic, W, altitude, crop);
  const ink = yield* inkRows(frame, cfg, customLine || lettering);
  const [tx, ty] = cfg.subject;
  const plate = {
    ...frame,
    ...ink,
    subjectX: clamp(frame.toX(tx) / W, 0.045, 0.955),
    subjectY: frame.toY(ty) / frame.H,
  };
  yield;
  plate.air = yield* skyImpression(cfg, plate, altitude, skyPalette[cfg.id], nightInk());
  return plate;
}

// Give the print only part of a frame, even when the next photograph
// isn't cached yet. The outgoing plate stays on screen until all rows,
// letters, terrain and atmosphere of the new one are ready together.
function runRows(job, milliseconds) {
  const end = performance.now() + milliseconds;
  do {
    const { value, done } = job.next();
    if (done) return value;
  } while (performance.now() < end);
}
function cancelPrints() {
  generation++;
  cancelAnimationFrame(prepareFrame);
  cancelAnimationFrame(printFrame);
  preparing = printing = null;
}
function prepareNeighbours() {
  if (!map || !isUp() || saveData) return;
  const version = generation;
  const area = map.print.width * map.print.height;
  const count = Math.min(modest ? 1 : 2, Math.floor(printBudget / area) - 1);
  if (count < 1) return;
  const turns = [turnDirection, -turnDirection]
    .slice(0, count)
    .map((step) => placeIndex(pick + step));
  function step() {
    if (generation !== version || !isUp() || document.hidden) return;
    if (!root.dataset.boot && !weatherFrame && document.fonts.status === "loaded") {
      while (!preparing) {
        if (!turns.length) return;
        const index = turns.shift();
        const crop = framingFor(index, W, page.clientHeight);
        const token = printKeyFor(index, W, crop);
        if (cachedLand.has(token)) continue;
        const cfg = places[index],
          pic = $("#p" + cfg.id),
          mask = $("#cut-" + cfg.id);
        function resume() {
          if (generation !== version || !isUp()) return;
          turns.unshift(index);
          prepareFrame = requestAnimationFrame(step);
        }
        if (requestPlate(pic, resume, "low")) return;
        const loading = [pic, mask].find((img) => !img.complete);
        if (loading) {
          loading.addEventListener("load", resume, { once: true });
          return;
        }
        if (!pic.naturalWidth || !mask.naturalWidth) continue;
        preparing = { token, job: developLand(cfg, pic, W, crop, page.clientHeight) };
      }
      const result = runRows(preparing.job, handoff ? 1.8 : 3.2);
      if (result) {
        shelve(preparing.token, result);
        preparing = null;
        if (!turns.length) return;
      }
    }
    prepareFrame = requestAnimationFrame(step);
  }
  prepareFrame = requestAnimationFrame(step);
}
function ink(turn) {
  if (turn) pendingRidge = { ...turn, pick };
  if (pendingRidge && pendingRidge.pick !== pick) pendingRidge = null;
  if (!isUp()) {
    cancelPrints();
    pendingRidge = null;
    return;
  }
  const cfg = places[pick],
    pic = $("#p" + cfg.id);
  const w = vista.clientWidth,
    altitude = page.clientHeight;
  if (!w || !altitude) return;
  layoutUnit = parseFloat(getComputedStyle(avatar).width) / 120 || 1;
  const crop = framingFor(pick, w, altitude);
  if (!map) vista.style.height = crop.H + "px";
  const token = printKeyFor(pick, w, crop);
  if (printing?.token === token) return;
  if (lastStamp === token && !pendingRidge) {
    if (printing) cancelPrints();
    if (map && !weatherFrame && environment?.plate !== map) prepareWeather(cfg.id, map);
    return;
  }
  const cached = cachedLand.get(token);
  // Promote the exact same generator if a click outruns prefetch.
  const started = preparing?.token === token && preparing.job;
  cancelPrints();
  const version = generation;
  const current = () => version === generation && isUp() && places[pick] === cfg;
  const ready = (plate) => {
    if (!current()) return;
    printing = null;
    if (!cached && document.fonts.check("16px GMono")) shelve(token, plate);
    showPrint(cfg, token, plate);
  };
  if (cached) {
    // Keep the most recent prints when the memory budget is tight.
    cachedLand.delete(token);
    cachedLand.set(token, cached);
    ready(cached);
    return;
  }
  printing = { token };
  function begin() {
    if (!current()) return;
    const mask = $("#cut-" + cfg.id);
    const loading = [pic, mask].find((img) => !img.complete);
    if (loading) {
      loading.addEventListener("load", begin, { once: true });
      return;
    }
    if (!pic.naturalWidth || !mask.naturalWidth) return;
    const job = started || developLand(cfg, pic, w, crop, altitude);
    function step() {
      if (!current()) return;
      const plate = runRows(job, map ? 5 : 7);
      if (plate) ready(plate);
      else printFrame = requestAnimationFrame(step);
    }
    printFrame = requestAnimationFrame(step);
  }
  function unavailable() {
    if (!current()) return;
    printing = pendingRidge = null;
    const previous = places.findIndex((p) => map?.pic.id === "p" + p.id);
    if (previous !== -1 && previous !== pick) choosePlace(previous, false);
    say("This landscape couldn’t load. Try another photograph.");
  }
  if (!requestPlate(pic, begin, "high", unavailable)) begin();
}
function showPrint(cfg, token, plate) {
  finishRidge();
  lastStamp = token;
  W = plate.W;
  H = plate.H;
  vista.style.height = H + "px";
  const sceneHeight = reader.clientHeight;
  const air = closeup
    ? 150
    : plate.toY(456) +
      vista.getBoundingClientRect().top -
      $(".leaf > footer", root).getBoundingClientRect().bottom;
  canvases(sceneHeight);
  map = plate;
  rim = map.edge;
  pathHeights = map.feet;
  if (ridgeFill.firstChild !== map.print) ridgeFill.replaceChildren(map.print);
  placeSky(cfg, map);
  prepareWeather(cfg.id, map);
  prepareNeighbours();
  if (kind === "code") {
    progress = flatSpot(progress);
    direction = progress > 0.5 ? -1 : 1;
  }
  const chimneyX = map.toX(1630),
    chimneyY = map.toY(456);
  vapor.style.cssText =
    "left:" +
    (chimneyX - 102) +
    "px;top:" +
    (chimneyY - 101) +
    "px;transform-origin:102px 101px;transform:scale(" +
    clamp((air - 6) / 94, 0.32, 0.94) +
    ")";
  vapor.hidden = pick !== 0;
  lastVapor = -50;
  sourceWords = (customLine || lettering).trim().replace(/\s+/g, " ");
  if (!sourceWords) sourceWords = lettering;
  const turn = pendingRidge;
  pendingRidge = null;
  if (turn?.mode === "place" || turn?.mode === "walk") {
    enterPlace(turn);
  } else if (trek.place !== cfg.id) {
    initRoute(true);
  }
  if (turn) rebuildRidge(turn.old, turn.mode, turn.dir);
  if (rig) drawFrame(0);
}
let lastVapor = -50,
  chimneyCloud;
function smoke() {
  if (pendingRidge || pick !== 0 || time - lastVapor < 1 / 32) return;
  lastVapor = time;
  vap.clearRect(0, 0, 300, 210);
  const dark = nightInk();
  if (!chimneyCloud) return;
  // A loose comma of letters, sometimes splitting as the air catches it.
  // Leave the letter big enough to read when the available gap is small.
  const wind = (t) => 204 - t * t * 90 - 24 * t * Math.sin(9 * t - time * 0.82);
  vap.save();
  for (let i = 0; i < 5; i++) {
    const t = fract(time * 0.162 + i / 5);
    vap.globalAlpha = beat(t, 0, 0.24, 0.46, 1) * (dark ? 0.36 : 0.51);
    const w = 30 + 111 * t;
    vap.drawImage(chimneyCloud, wind(t) - w / 2, 195 - 170 * t - w * 0.46, w, w * 0.91);
  }
  vap.font = "570 20px GMono, monospace";
  vap.fillStyle = dark ? "#b2ebbe" : "#24553d";
  vap.textAlign = "center";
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
function flatSpot(x) {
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
