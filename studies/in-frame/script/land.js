function interp(r, x) {
  if (x <= r[0][0]) return r[0][1];
  if (x >= r.at(-1)[0]) return r.at(-1)[1];
  let low = 0,
    high = r.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (r[mid][0] < x) low = mid;
    else high = mid;
  }
  const [a, b] = r[low],
    [c, d] = r[high];
  return mix(b, d, (x - a) / (c - a));
}

// The routes and weather are drawn in 2000 × 1333 reference coordinates.
// Return to native pixels exactly once, including for the 1616 × 1080 glacier.
// A single scale maps *both* axes. Outside the negative the sheet is transparent.
function project(cfg, pic, W, H, x0, span, bottom) {
  const scale = pic.naturalWidth / 2000;
  const sw = span * scale,
    sh = (sw * H) / W;
  const sx = x0 * scale,
    sy = (bottom * pic.naturalHeight) / 1333 - sh;
  const dx = W / span,
    dy = (dx * (2000 * pic.naturalHeight)) / (1333 * pic.naturalWidth);
  const toX = (v) => (v - x0) * dx;
  const toY = (v) => H + (v - bottom) * dy;
  const fromX = (x) => x / dx + x0;
  const fromY = (y) => (y - H) / dy + bottom;
  return {
    pic,
    matte: $("#cut-" + cfg.id),
    W,
    H,
    sx,
    sy,
    sw,
    sh,
    toX,
    toY,
    fromX,
    fromY,
    left: Math.max(0, toX(0)),
    right: Math.min(W, toX(2000)),
  };
}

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
  const caption = $(".leaf>footer", root).getBoundingClientRect();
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

function walkingRoom(H) {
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
          contacts.bottom - vista.getBoundingClientRect().bottom + H + 110 * u,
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
      Math.floor(r.left - base.left - 32 * u),
      Math.ceil(r.right - base.left + 32 * u),
      Math.ceil(r.bottom - base.bottom + H + 110 * u),
    ]);
  }
  const footer = $(".leaf>footer", root).getBoundingClientRect();
  const cards = pile.getBoundingClientRect();
  const head = u * 103;
  return [footer, cards].map((r, i) => [
    Math.floor(r.left - base.left - 32 * u),
    Math.ceil(r.right - base.left + 32 * u),
    Math.ceil((i ? r.bottom + 12 : r.top + r.height / 2 + 17) + head - base.bottom + H),
  ]);
}

function composition(cfg, pic, W, altitude, crop) {
  const { x, span, H, bottom, available } = crop;
  const frame = project(cfg, pic, W, H, x, span, bottom);
  const { toY, fromX, left, right } = frame;
  const ice = cfg.id === "glacier";
  const room = walkingRoom(H);
  const ceiling = H - available;
  const quiet = room.length && !closeup ? (room[0][1] - room[0][0]) * 0.5 : 0;
  const bleed = clamp(Math.min(available * 0.395, altitude * 0.163), 63, 201);
  // A generous penumbra follows the column instead of drawing a rectangle
  // round it. Natural relief is visible on the sides of large displays.
  const width = clamp(W * 0.21, 111, 510);
  const sides = Float32Array.from({ length: W + 1 }, (_, i) =>
    quiet ? phase(Math.abs(i - W * 0.5), quiet - 13, quiet + width) : 1
  );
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
  const headers = closeup
    ? room.map(([a, b, y]) => {
        const foot = y - 110 * u;
        const softness = clamp(altitude * 0.19, 58, 150);
        const reach = Float32Array.from(
          { length: W + 1 },
          (_, i) => 1 - phase(Math.max(a - i, i - b) + 30 * u, 0, softness * 1.35)
        );
        return { foot, softness, reach };
      })
    : [];
  const strength = (px, py) => {
    if (px < left || px > right || py < top) return 0;
    const i = px | 0,
      side = sides[i];
    let a = overhead ? mix(1, phase(altitude - H + py, 0, bank), overhead) : 1;
    if (ice && fromX(px) < 573 && py < iceFog[i]) a *= phase(py, top, iceFog[i]);
    for (let j = 0; j < headers.length; j++) {
      const { foot, softness, reach } = headers[j];
      if (py < foot + softness) a *= 1 - 0.967 * reach[i] * (1 - phase(py, foot, foot + softness));
    }
    if (quiet && py < ceiling + bleed) {
      const softness = phase(
        py,
        ceiling - bleed * (0.23 + side),
        ceiling + bleed * (1 - 0.46 * side)
      );
      const valley = 0.022 + 0.978 * side;
      a *= mix(valley, 1, softness);
    }
    return a;
  };
  return { ...frame, room, strength, altitude };
}

function groundAt(x) {
  if (!pathHeights || !W) return 0;
  const v = clamp(x, 0, pathHeights.length - 1);
  return mix(pathHeights[Math.floor(v)], pathHeights[Math.ceil(v)], fract(v));
}
function canvases() {
  u = parseFloat(getComputedStyle(avatar).width) / 120 || 1;
  fxHeight = Math.round(Math.min(reader.clientHeight, H + u * 194 + 47));
  ctxTop = fxHeight - H;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const c of [bg, fg]) {
    c.canvas.style.height = fxHeight + "px";
    c.canvas.width = W * dpr;
    c.canvas.height = fxHeight * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, dpr * ctxTop);
    c.lineCap = c.lineJoin = "round";
  }
}

// The outgoing and incoming prints share the bottom of the viewport.
// The actor's feet ease between their two routes as the ink changes.
let handoff = null,
  pendingRidge = null;
const cachedLand = new Map();
const printBudget = 10_400_000;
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
  const air = draw(W, fxHeight);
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
  avatar.style.width = "";
  vapor.style.opacity = "";
}
// Develop a whole character at a time. Ink at the lip of an ascending
// ridge sets from the foot up. A receding peak clears in the other direction.
// Every mark keeps the very same coordinates in both exposures.
function exchangeTimes(old, target, w, h, height, sheetDelay, across, a, b) {
  const size = clamp(W * 0.0057, 4.35, 6.12);
  const dx = Math.max(1, (size * 0.602 * w) / W);
  const dy = Math.max(1, (size * 1.04 * h) / height);
  const row = new Uint8Array(w);
  const times = new Uint8Array(w * h);
  for (let j = 0; Math.round(j * dy) < h; j++) {
    const y0 = Math.round(j * dy),
      y1 = Math.min(h, Math.round((j + 1) * dy));
    const y = (y0 + y1) >> 1;
    const level = height * (1 - (y + 0.5) / h);
    for (let i = 0; Math.round(i * dx) < w; i++) {
      const lo = Math.round(i * dx),
        hi = Math.min(w, Math.round((i + 1) * dx));
      const x = (lo + hi) >> 1;
      const col = Math.floor((x * W) / w);
      const n = y * w + x;
      const before = old.edge[col],
        after = target[col];
      const gap = after - before,
        low = Math.min(before, after);
      const climb = phase(Math.abs(gap), 12, 97) * phase(level, low - 68, low + 12);
      const turn = gap ? clamp((level - before) / gap) : 0.5;
      const depth = 1 - clamp(level / Math.max(1, low));
      const ink = b[n] || a[n];
      const light = ((ink >>> 8) & 255) / 255;
      const shade = (ink === b[n] ? 1 : -1) * (0.5 - light);
      const phaseAtMark = mix(0.37 + 0.39 * depth, 0.14 + 0.72 * turn, climb);
      const onset =
        sheetDelay[col] +
        (1 - across) * clamp(phaseAtMark + 0.19 * shade + 0.13 * (rand(n) - 0.5), 0.1, 0.9);
      row.fill(Math.round(onset * 255), lo, hi);
    }
    for (let y = y0; y < y1; y++) times.set(row, y * w);
  }
  return times;
}
function rebuildRidge(old, mode, dir = 1) {
  if (!old || !map || old.W !== W || !motionOK()) return;
  // The next proof may still be decoding. Resume the same turn after load.
  if (map.pic.id !== "p" + places[pick].id) {
    pendingRidge = { old, mode, dir, pick };
    return;
  }
  if (old.print === map.print) return;
  const height = Math.max(old.H, H);
  const density = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1400000 / (W * height)));
  const w = Math.ceil(W * density),
    h = Math.ceil(height * density);
  const ctx = draw(w, h);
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
  function plane(print, size) {
    if (sizing) return;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(print, 0, h - (size * h) / height, w, (size * h) / height);
    return new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
  }
  const b = plane(map.print, H),
    a = plane(old.print, old.H);
  const pixels = sizing ? null : ctx.createImageData(w, h);
  const img = sizing ? null : new Uint32Array(pixels.data.buffer);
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
  const onset = sizing ? null : exchangeTimes(old, target, w, h, height, sheetDelay, across, a, b);
  const fade = Float32Array.from({ length: 41 }, (_, i) => smooth(i / 40));
  const duration = mode === "walk" ? 0.685 : sizing ? 0.64 : write ? 0.56 : 0.505;
  if (mode === "walk" || mode === "place") timeEntry(onset, w, h, height, duration);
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
      // Only a narrow range of marks is wet at once. Preserve the colour
      // of partially covered edge pixels against transparent paper.
      const now = Math.round(elapsed * 255);
      for (let n = 0; n < img.length; n++) {
        const age = now - onset[n];
        if (age < -20) {
          img[n] = a[n];
          continue;
        }
        if (age > 20) {
          img[n] = b[n];
          continue;
        }
        const t = fade[age + 20];
        const va = a[n],
          vb = b[n];
        const front = (vb >>> 24) * t,
          back = (va >>> 24) * (1 - t);
        const alpha = front + back;
        if (!alpha) {
          img[n] = 0;
          continue;
        }
        const w = front / alpha;
        const r = mix(va & 255, vb & 255, w);
        const g = mix((va >>> 8) & 255, (vb >>> 8) & 255, w);
        const blue = mix((va >>> 16) & 255, (vb >>> 16) & 255, w);
        img[n] = r | 0 | (g << 8) | (blue << 16) | (alpha << 24);
      }
      ctx.putImageData(pixels, 0, 0);
    },
  };
  handoff = bounds;
  handoff.advance();
}

let paintRequest = 0,
  lastStamp = "",
  turnDirection = 1,
  preparing = null,
  prepareFrame = 0;
const printKeyFor = (index, w, { H, available }) =>
  [
    w,
    H,
    Math.round(available),
    leaf.offsetWidth,
    leaf.offsetHeight,
    nightInk(),
    isUp(),
    page.clientHeight,
    index,
    closeup,
    root.classList.contains("profile"),
    document.fonts.check("16px GMono"),
    customLine || lettering,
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

// Start in the direction of travel. If a click beats the next frame,
// ink() takes over the half-finished print instead of starting again.
function prepareNeighbours() {
  cancelAnimationFrame(prepareFrame);
  preparing = null;
  if (!isUp()) return;
  const area = map.print.width * map.print.height;
  const turns = [turnDirection, -turnDirection].slice(
    0,
    Math.max(0, Math.floor(printBudget / area) - 1)
  );
  function step() {
    if (!isUp() || document.hidden) {
      preparing = null;
      return;
    }
    if (!root.dataset.boot && document.fonts.status === "loaded") {
      while (!preparing) {
        if (!turns.length) return;
        const index = placeIndex(pick + turns.shift());
        const crop = framingFor(index, W, page.clientHeight);
        const token = printKeyFor(index, W, crop);
        if (cachedLand.has(token)) continue;
        const cfg = places[index],
          pic = $("#p" + cfg.id);
        if (!pic?.naturalWidth || !$("#cut-" + cfg.id).naturalWidth) continue;
        preparing = { token, job: developLand(cfg, pic, W, crop, page.clientHeight) };
      }
      // Have the next photograph ready before a second press. Leave
      // most of the frame to the current turn and the moving character.
      const until = performance.now() + (handoff ? 2.8 : 5);
      do {
        const { done, value } = preparing.job.next();
        if (done) {
          shelve(preparing.token, value);
          preparing = null;
          break;
        }
      } while (performance.now() < until);
    }
    prepareFrame = requestAnimationFrame(step);
  }
  if (turns.length) prepareFrame = requestAnimationFrame(step);
}
function ink(force = false, drawNow = true) {
  const revision = ++paintRequest;
  const cfg = places[pick],
    pic = $("#p" + cfg.id);
  if (pendingRidge && pendingRidge.pick !== pick) pendingRidge = null;
  const loading = [pic, $("#cut-" + cfg.id)].find((image) => !image.complete);
  if (loading) {
    loading.addEventListener(
      "load",
      () => {
        if (revision === paintRequest) ink(true);
      },
      { once: true }
    );
    return;
  }
  const w = vista.clientWidth;
  if (!w || !page.clientHeight || !pic.naturalWidth) return;
  const crop = framingFor(pick, w, page.clientHeight);
  const h = crop.H;
  const token = printKeyFor(pick, w, crop);
  if (lastStamp === token && !force) return;
  finishRidge();
  lastStamp = token;
  W = w;
  H = h;
  vista.style.height = H + "px";
  // Hold a little clear sky behind actual links, including live overlay effects.
  // Leave the far edges of the photograph free to rise on wide screens.
  const textBox = (
    root.classList.contains("profile")
      ? $("#contacts")
      : closeup
        ? $(".studioHead", root)
        : $(".leaf > footer", root)
  ).getBoundingClientRect();
  const groundBox = vista.getBoundingClientRect();
  vista.style.setProperty("--clear-line", Math.ceil(textBox.bottom - groundBox.top) + "px");
  const gutter = Math.max(0, Math.min(textBox.left, W - textBox.right) - 24);
  vista.style.setProperty("--side", gutter + "px");
  canvases();
  map = cachedLand.get(token);
  if (!map) {
    const job =
      preparing?.token === token
        ? preparing.job
        : developLand(cfg, pic, W, crop, page.clientHeight);
    map = finishPrint(job);
    if (document.fonts.check("16px GMono")) shelve(token, map);
  }
  rim = map.edge;
  pathHeights = map.feet;
  if (ridgeFill.firstChild !== map.print) ridgeFill.replaceChildren(map.print);
  placeSky(cfg, map);
  prepareNeighbours();
  if (kind === "code") {
    progress = flatSpot(progress);
    direction = progress > 0.5 ? -1 : 1;
  }
  const chimneyX = map.toX(1630),
    chimneyY = map.toY(456);
  const air = closeup
    ? 150
    : chimneyY +
      vista.getBoundingClientRect().top -
      $(".leaf>footer", root).getBoundingClientRect().bottom;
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
  if (pendingRidge) {
    const { old, mode, dir } = pendingRidge;
    pendingRidge = null;
    rebuildRidge(old, mode, dir);
  }
  if (rig && drawNow) drawFrame(0);
}
let lastVapor = -50,
  chimneyCloud;
function smoke() {
  if (pendingRidge || pick !== 0 || time - lastVapor < 1 / 32) return;
  lastVapor = time;
  vap.clearRect(0, 0, 300, 210);
  const dark = nightInk();
  chimneyCloud ??= cloudStamp(15, 0xacc4b9);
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
