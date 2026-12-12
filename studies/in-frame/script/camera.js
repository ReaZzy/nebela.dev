const camUI = $("#cam"),
  camDesk = $(".camdesk"),
  lcd = $("#lcd"),
  live = $("#live"),
  release = $("#release"),
  af = $("#af");
const afNote = $("#cameraGuide"),
  evText = $("#evText"),
  flight = $("#flyingPrint"),
  flipbook = $("canvas", flight),
  lensWrap = $("#shell");
const cam = {
  stage: "off",
  entered: -90,
  focus: -90,
  locked: false,
  holding: false,
  point: null,
  id: null,
  origin: null,
  preset: null,
  sample: null,
  drag: null,
  demo: false,
  viewing: false,
  exit: 0,
  backRole: null,
  position: 0,
  plan: null,
};
let introducedPrint = false,
  evDrag = null;
const cameraOpen = () => cam.stage !== "off";
const liveCam = () => cam.stage === "live";
const standIn = (el = printButtons[0]) => (closeup ? shotcard : el);
function viewport() {
  const a = page.clientWidth || 720,
    b = page.clientHeight || 570;
  const split = a / b > 1.035 && a >= 530,
    review = cam.viewing;
  const w = Math.min(
    a * (split ? 0.575 : 0.9),
    b * (split ? (review ? 0.78 : 0.8) : 0.69),
    review ? 610 : 570
  );
  const right = cam.right ?? progress <= 0.55;
  const x = split ? clamp((right ? 0.669 : 0.331) * a - w / 2, 18, a - w - 18) : 0.5 * (a - w);
  const h = w * (review ? 0.678 : 0.63);
  const y = Math.max(b < 405 ? 40 : 48, (b * (split ? 0.762 : 0.64) - h) * 0.445 + 9);
  const width = u * 120;
  cam.actor = split
    ? right
      ? clamp(progress, 0.179, 0.217)
      : clamp(progress, 0.783, 0.821)
    : clamp(progress, Math.max(edge(), 0.268), Math.min(1 - edge(), 0.732));
  const room = b - H + groundAt(a * cam.actor) - (y + h + 39);
  const bigger = split ? Math.min(0.311 * a, 0.39 * b, 310) : Math.min(0.42 * a, 0.294 * b);
  const maxSpace = split
    ? Math.min((right ? x : a - x - w) * 0.811, 0.43 * b)
    : Math.max(58, room * 1.03);
  cam.scale = clamp(Math.min(maxSpace, Math.max(bigger, width)) / width, 0.36, 3.8);
  camDesk.style.cssText = "--xx:" + round(x) + "px;--yy:" + round(y) + "px;--ww:" + round(w) + "px";
  camUI.classList.toggle("condensed", b < 410);
}
function routeFocus(el) {
  if (cam.demo) return;
  if (el && el.isConnected && el.getClientRects().length) el.focus({ preventScroll: true });
}
function frameSource() {
  return $("#p" + places[pick].id);
}
function photoRect(photo, position) {
  const w = photo.naturalWidth,
    h = photo.naturalHeight;
  const sw = Math.min(w, 1.5 * h) * position.size,
    sh = sw / 1.5;
  return [
    clamp(position.x * w - sw * 0.5, 0, w - sw),
    clamp(position.y * h - sh * 0.5, 0, h - sh),
    sw,
    sh,
  ];
}
function panTo(x, y) {
  const p = cam.preset,
    src = frameSource();
  if (!p || !src.naturalWidth) return;
  p.x = x;
  p.y = y;
  const f = photoRect(src, p);
  p.x = (f[0] + f[2] / 2) / src.naturalWidth;
  p.y = (f[1] + f[3] / 2) / src.naturalHeight;
}
function frameImage(surface, source, pose) {
  const photo = photoRect(source, pose);
  if (!photo[2]) return;
  const g = surface.getContext("2d", { alpha: false, willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(source, ...photo, 0, 0, surface.width, surface.height);
  lensPaint(g, surface, source, photo, pose);
  if (pose.ev !== 0) {
    const power = Math.pow(2, pose.ev / 3),
      n = g.getImageData(0, 0, surface.width, surface.height),
      a = n.data;
    const lift = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) {
      const k = i / 255;
      lift[i] = 255 * (power > 1 ? (k * power) / (1 + (power - 1) * k) : k * Math.pow(power, 0.67));
    }
    for (let i = 0; i < a.length; i += 4) {
      a[i] = lift[a[i]];
      a[i + 1] = lift[a[i + 1]];
      a[i + 2] = lift[a[i + 2]];
    }
    g.putImageData(n, 0, 0);
  }
}
function paintView(hq = false) {
  const image = frameSource(),
    w = live.width,
    h = live.height;
  if (cam.viewing && cam.sample) {
    live.getContext("2d", { alpha: false }).drawImage(cam.sample.image, 0, 0, w, h);
    return;
  }
  if (!cam.preset || !image.naturalWidth) return;
  const p = cam.preset;
  if (hq || !p.ev) frameImage(live, image, p);
  else {
    const c = cam.temp || (cam.temp = draw(594, 396).canvas);
    frameImage(c, image, p);
    live.getContext("2d").drawImage(c, 0, 0, w, h);
  }
}
function refreshEV() {
  const k = cam.preset.ev;
  evText.textContent =
    (k > 0 ? "+" : k < 0 ? "−" : "") + String(Math.abs(+(k / 3).toFixed(1))) + " EV";
  evText.setAttribute("aria-valuenow", String(+(k / 3).toFixed(2)));
  evText.setAttribute("aria-valuetext", evText.textContent);
  $("#lighter").disabled = k === 6;
  $("#darker").disabled = k === -6;
}
function nudgeEV(dir) {
  if (!liveCam() || cam.holding) return;
  const p = cam.preset;
  const next = clamp(p.ev + dir, -6, 6);
  if (next === p.ev) return;
  p.ev = next;
  refreshEV();
  paintView(true);
  switchSound("ev");
  const dial = $(".dials", camUI);
  dial.getAnimations().forEach((a) => a.cancel());
  artistMotion(
    dial,
    [{ backgroundPositionX: "0px" }, { backgroundPositionX: Math.sign(dir) * 9.2 + "px" }],
    172
  );
  artistMotion(
    evText,
    [
      { translate: "0 " + dir * 3 + "px", opacity: 0.45 },
      { translate: "0 0", opacity: 1 },
    ],
    126
  );
}
evText.onpointerdown = (e) => {
  if (!liveCam() || cam.holding || cam.demo || e.button !== 0 || !e.isPrimary) return;
  evDrag = { x: e.clientX, id: e.pointerId, from: cam.preset.ev };
  evText.setPointerCapture?.(e.pointerId);
};
evText.onpointermove = (e) => {
  if (!evDrag || e.pointerId !== evDrag.id || !liveCam()) return;
  const to = clamp(evDrag.from + Math.round((e.clientX - evDrag.x) / 13), -6, 6);
  if (to !== cam.preset.ev) nudgeEV(to - cam.preset.ev);
};
evText.onpointerup =
  evText.onpointercancel =
  evText.onlostpointercapture =
    () => {
      evDrag = null;
    };
evText.onkeydown = (e) => {
  const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1, Home: -12, End: 12 }[e.key];
  if (d) {
    e.preventDefault();
    e.stopPropagation();
    nudgeEV(d);
  }
};
function tellCamera() {
  let text = "Drag to frame · Tap to focus";
  if (cam.stage === "expose") text = "Got it.";
  else if (cam.holding) text = cam.locked ? "Focus locked · Release to shoot" : "Focusing…";
  else if (cam.drag?.moving)
    text = cam.locked ? "Reframing · Focus locked" : "Release to set the composition";
  else if (cam.locked) text = W < 490 ? "In focus · Tap Shoot" : "In focus · Press Shoot or Space";
  else if (cam.focus > -20 && time - cam.focus < 0.3) text = "Focusing…";
  if (cam.demo)
    text =
      cam.stage === "expose"
        ? "One to keep."
        : cam.holding
          ? "Holding focus."
          : cam.locked
            ? "Waiting for the light."
            : "A small shift in the frame.";
  if (afNote.textContent !== text) afNote.textContent = text;
}
function autofocus(x, y, instant = false) {
  if (!liveCam()) return;
  if (!cam.holding || !cam.locked) {
    cam.locked = false;
    camUI.classList.remove("focused");
    cam.focus = instant || frozen() ? time - 0.4 : time;
  }
  cam.point = { x: clamp(x, 0.061, 0.939), y: clamp(y, 0.105, 0.895) };
  if (cam.preset) {
    cam.preset.fx = cam.point.x;
    cam.preset.fy = cam.point.y;
    rackSubject(cam.point, instant || frozen());
  }
  focusFrame();
}
function focusFrame() {
  const pos = cam.point;
  if (!pos || cam.viewing) return;
  moveFocus();
  const age = time - cam.focus,
    sharp = age >= 0.155;
  if (!cam.locked && sharp && cam.focus > -25 && cam.stage === "live") {
    cam.locked = true;
    camUI.classList.add("focused");
    if (age < 0.32) switchSound("lock");
  }
  const f = cam.focus <= -25 ? 0 : beat(age, 0, 0.033, 0.055, 0.158);
  const press = cam.holding ? 0.885 : 1;
  af.style.cssText =
    "left:" +
    pos.x * 100 +
    "%;top:" +
    pos.y * 100 +
    "%;transform:translate(-50%,-50%) scale(" +
    (press + f * 0.42) +
    ");opacity:" +
    (cam.drag?.moving ? 0.43 : 1);
  live.style.filter = f > 0.01 ? "blur(" + round(0.88 * f) + "px)" : "none";
  tellCamera();
}
function loadFrame(first) {
  const id = pick,
    [x, y, size, fx, fy] = presets[pick],
    pose = remembered[pick];
  if (cam.viewing && shots[pick]) cam.sample = shots[pick];
  $("#camWhere").textContent = places[pick].name;
  $("#camPrev").disabled = $("#camNext").disabled = cam.viewing && shots.filter(Boolean).length < 2;
  focusPull = null;
  cam.preset = pose ? { ...pose } : { x, y, size, fx, fy, ev: 0 };
  cam.focus = -90;
  cam.locked = false;
  cam.point = { x: cam.preset.fx, y: cam.preset.fy };
  cam.holding = false;
  cam.drag = null;
  cam.id = null;
  camUI.classList.remove("down", "focused", "drag", "exposed");
  if (cam.preset.depth != null) {
    cam.locked = true;
    camUI.classList.add("focused");
  }
  $("#blackout").style.clipPath = "inset(0 0 100%)";
  live.style.filter = "none";
  const source = frameSource();
  const run = () => {
    if (pick !== id || !cameraOpen()) return;
    panTo(cam.preset.x, cam.preset.y);
    paintView(true);
    focusFrame();
    refreshEV();
    if (!first)
      artistMotion(
        live,
        [
          { opacity: 0.42, translate: "3px 0" },
          { opacity: 1, translate: "0 0" },
        ],
        220
      );
  };
  if (!source.naturalWidth) source.addEventListener("load", run, { once: true });
  else run();
  if (cam.viewing) downloadLink();
}
function downloadLink() {
  const file = $("#takeFile");
  file.download = "nebela-" + places[pick].name.toLowerCase().replace(/ /g, "-") + ".jpg";
  file.href = cam.sample.image.toDataURL("image/jpeg", 0.97);
}
function makeFrame() {
  const photo = frameSource(),
    pose = { ...cam.preset };
  const [, , w, h] = photoRect(photo, pose);
  if (w < 1 || h < 1) return null;
  const cv = document.createElement("canvas");
  cv.width = Math.round(w / 3) * 3;
  cv.height = cv.width / 1.5;
  frameImage(cv, photo, pose);
  const snap = { image: cv, id: pick, pose, when: time };
  if (cam.demo) {
    playPrint = snap;
  } else {
    shots[pick] = snap;
    remembered[pick] = pose;
  }
  return snap;
}
function cameraStage(on) {
  leaf.inert = on;
  vista.inert = on;
  leaf.style.willChange = on ? "transform, opacity" : "";
  vista.tabIndex = on ? -1 : 0;
  camUI.hidden = !on;
  if (!on) {
    evDrag = null;
    camDesk.style.pointerEvents = "";
    camUI.classList.remove("review", "drag", "down", "exposed", "focused");
  }
}
function startLive(wipe = true) {
  if (!cameraOpen()) return;
  const before = rectLocal(lcd);
  cam.viewing = false;
  cam.stage = "live";
  cam.sample = null;
  camUI.classList.remove("review");
  lcd.disabled = false;
  viewport();
  loadFrame(true);
  if (wipe && motionOK()) {
    const after = rectLocal(lcd);
    artistMotion(
      lensWrap,
      [
        {
          translate: before.x - after.x + "px " + (before.y - after.y) + "px",
          scale: String(before.w / after.w),
        },
        { translate: "0 0", scale: "1" },
      ],
      260
    );
  }
  routeFocus(lcd);
}
function arrangeFlight(backwards) {
  const card = standIn(),
    c = rectLocal(lcd),
    target =
      card && !card.hidden
        ? rectLocal(card)
        : { x: W * 0.833, y: page.clientHeight * 0.288, w: 0, h: 0 };
  if (((!backwards && closeup && card.hidden) || (backwards && !cam.wasShot)) && rig?.camera) {
    const held = rig.camera[1].getBoundingClientRect(),
      at = page.getBoundingClientRect();
    target.x = held.x + held.width - at.x;
    target.y = held.y + held.height / 2 - at.y;
    if (backwards) {
      target.x = progress * W + direction * 23 * u;
      target.y = page.clientHeight - H + groundAt(progress * W) - 54 * u;
    }
    target.w = held.width * 0.22;
    target.h = target.w / 1.5;
  }
  const f = { x: c.x, y: c.y, w: c.w, h: c.h, rot: 0 };
  const end = {
    x: target.x,
    y: target.y,
    w: target.w || W * 0.08,
    h: target.h || W * 0.053,
    rot: closeup ? 5 : -8,
  };
  cam.plan = { start: backwards ? f : end, end: backwards ? end : f, backwards };
  const g = flipbook.getContext("2d");
  g.drawImage(
    backwards && cam.sample ? cam.sample.image : live,
    0,
    0,
    flipbook.width,
    flipbook.height
  );
}
function airPrint(n, opacity) {
  const { start: a, end: b, backwards } = cam.plan;
  const f = soft(n),
    up = Math.sin(Math.PI * f);
  const w = mix(a.w, b.w, f),
    h = mix(a.h, b.h, f);
  const x = mix(a.x, b.x, f) + (backwards ? 12 : -2) * up,
    y = mix(a.y, b.y, f) - Math.min(26, H * 0.15) * up;
  const angle = mix(a.rot, b.rot, f) + (backwards ? 4 : 2) * up;
  const paper = backwards ? phase(n, 0, 0.33) : 1 - phase(n, 0.44, 0.84);
  flight.style.cssText =
    "opacity:" +
    clamp(opacity) +
    ";width:" +
    w +
    "px;height:" +
    h +
    "px;transform:translate3d(" +
    x +
    "px," +
    y +
    "px,0) rotate(" +
    angle +
    "deg) translate(-50%,-50%);box-shadow:0 0 0 " +
    paper * clamp(w * 0.026, 1.35, 6) +
    "px #f8f6ea,0 " +
    6 * up +
    "px 16px #0005";
}
function openView(review = false, demo = false, returnTo = null) {
  if (!isUp()) return;
  if (reel && !demo) stopReel();
  if (restorePending) {
    if (!returnTo) returnTo = restorePending.kind;
    restorePending = null;
  }
  if (cameraOpen()) {
    if (review === cam.viewing && cam.stage !== "out") return;
    closeNow();
  }
  hideTip();
  if (editing) cancelTyping();
  if (review && kind !== "photo") {
    returnTo = kind;
    changeRole("photo", { keep: true, quiet: true });
  }
  const origin = document.activeElement;
  const isReview = !!(review && shots[pick]);
  cam.nextRole = null;
  cam.queuePlay = false;
  cam.right = progress <= 0.55;
  cam.origin = origin;
  cam.demo = demo;
  cam.viewing = isReview;
  cam.backRole = returnTo;
  cam.sample = isReview ? shots[pick] : null;
  cam.stage = isReview ? "review" : "live";
  cam.wasShot = false;
  cam.rustle = false;
  camDesk.style.transform = "";
  cam.entered = time;
  cam.exit = -30;
  cam.exiting = false;
  cam.fireAt = null;
  camUI.classList.toggle("review", isReview);
  lcd.disabled = isReview;
  cameraStage(true);
  viewport();
  loadFrame(true);
  cam.position = motionOK() ? 0 : 1;
  arrangeFlight(false);
  camDesk.style.pointerEvents = "";
  if (kind === "photo") face(cam.right ? 1 : -1);
  moveCamera();
  routeFocus(isReview ? $("#leaveCamera") : lcd);
  switchSound("raise");
  if (frozen()) {
    lift = isReview ? 0.22 : 1;
    drawFrame(0);
  }
}
function closeNow(restoreFocus = true) {
  if (!cameraOpen()) return;
  const newPrint = !!(
    cam.sample &&
    !cam.demo &&
    !cam.viewing &&
    cam.sample.when === shutter &&
    !cam.nextRole &&
    !cam.queuePlay &&
    restoreFocus
  );
  const role = cam.backRole,
    wasDemo = cam.demo,
    queuePlay = cam.queuePlay;
  cam.queuePlay = false;
  cam.stage = "off";
  cam.holding = false;
  cam.drag = null;
  cam.id = null;
  cam.fireAt = null;
  cam.exiting = false;
  cam.position = 0;
  cam.backRole = null;
  cameraStage(false);
  leaf.style.opacity = "";
  leaf.style.transform = "";
  leaf.style.filter = "";
  flight.style.opacity = "0";
  printButtons.forEach((b) => (b.style.opacity = ""));
  shotcard.style.opacity = "";
  camUI.querySelectorAll("[data-temp]").forEach((n) => n.remove());
  contactPrint();
  evDrag = null;
  if (newPrint && !closeup && !introducedPrint) {
    introducedPrint = true;
    showTip("Open the top print to review it or save a JPEG.");
  }
  if (restoreFocus && !wasDemo && !queuePlay) {
    if (newPrint && document.activeElement?.matches(":focus-visible") && !standIn().hidden)
      routeFocus(standIn());
    else if (cam.origin && cam.origin.isConnected && cam.origin.offsetWidth) routeFocus(cam.origin);
    else routeFocus(ctrlKeys[fact.indexOf(kind)]);
  }
  if (!queuePlay && !cam.nextRole && role && kind === "photo" && restoreFocus && role !== "photo") {
    restorePending = {
      kind: role,
      at: time + (cam.sample?.when === shutter && motionOK() ? 0.82 : 0),
    };
    if (frozen()) {
      restorePending = null;
      changeRole(role, { keep: true, quiet: true });
    }
  }
  cam.demo = false;
  cam.sample = null;
  if (queuePlay && restoreFocus && isUp()) {
    beginReel();
    return;
  }
  if (cam.nextRole && restoreFocus) {
    const next = cam.nextRole;
    cam.nextRole = null;
    changeRole(next, { keep: true });
  }
  if (frozen()) {
    lift = 0;
    drawFrame(0);
  }
}
function leavePhoto(abrupt = false) {
  if (!cameraOpen()) return;
  if (abrupt || !motionOK()) {
    closeNow(!abrupt);
    return;
  }
  if (cam.stage === "out") return;
  const wasShot = cam.stage === "expose" && !!cam.sample;
  cam.wasShot = wasShot || cam.viewing;
  cam.stage = "out";
  cam.exiting = true;
  cam.exit = time;
  cam.holding = false;
  cam.drag = null;
  cam.fireAt = null;
  camDesk.style.pointerEvents = "none";
  camUI.classList.remove("down", "drag");
  const already = cam.position;
  cam.outFrom = already;
  cam.duration = (cam.wasShot ? 0.49 : 0.345) * (0.64 + 0.36 * already);
  arrangeFlight(true);
  if (cam.wasShot) standIn().style.opacity = "0";
  if (!wasShot) switchSound("lower");
}
function moveCamera() {
  if (!cameraOpen()) return;
  const t = time - cam.entered;
  if (liveCam()) {
    focusFrame();
    if (cam.fireAt !== null && time >= cam.fireAt) fireCamera();
  }
  if (cam.stage === "expose") {
    const age = time - shutter;
    const p1 = phase(age, 0, 0.052),
      p2 = phase(age, 0.06, 0.134);
    $("#blackout").style.clipPath = "inset(" + p2 * 100 + "% 0 " + (1 - p1) * 100 + "%)";
    lensWrap.style.transform =
      "translateY(" + round(1.7 * beat(age, 0, 0.025, 0.048, 0.12)) + "px)";
    if (age > 0.57) leavePhoto();
  }
  const leaving = cam.stage === "out",
    n = leaving ? clamp((time - cam.exit) / cam.duration) : motionOK() ? clamp(t / 0.39) : 1;
  if (leaving && n >= 1) {
    closeNow();
    return;
  }
  const a = leaving ? cam.outFrom * (1 - phase(n, 0.01, 0.85)) : phase(n, 0.16, 0.9);
  cam.position = a;
  setAlpha(leaf, leaving ? 1 - cam.outFrom * (1 - phase(n, 0.13, 0.86)) : 1 - phase(n, 0, 0.58));
  leaf.style.transform = "translate3d(0," + round(-8 * a) + "px,0)";
  const liftIn = leaving ? 1 - cam.outFrom * (1 - phase(n, 0, 0.95)) : 1 - out(n);
  camDesk.style.transform =
    "translateY(" +
    round(liftIn * (leaving ? 14 : 22)) +
    "px) scale(" +
    round(1 - 0.034 * liftIn) +
    ")";
  const opacity = leaving ? 1 - phase(n, 0, cam.wasShot ? 0.56 : 0.87) : phase(n, 0.25, 0.945);
  setAlpha(camDesk, opacity);
  if (leaving && cam.wasShot) {
    const b = phase(n, 0.0, 0.135) * (1 - phase(n, 0.92, 1));
    airPrint(n, b);
    standIn().style.opacity = String(phase(n, 0.875, 0.995));
    if (n > 0.7 && !cam.rustle) {
      switchSound("paper");
      cam.rustle = true;
    }
  } else if (leaving && !cam.wasShot && cam.outFrom > 0.89) {
    airPrint(n, beat(n, 0.03, 0.24, 0.71, 0.955) * 0.85);
  } else if (!leaving && n < 1) {
    airPrint(n, phase(n, 0.02, 0.22) * (1 - phase(n, 0.6, 0.92)));
  } else flight.style.opacity = "0";
}
function holdShutter() {
  if (!liveCam() || cam.holding || cam.fireAt !== null) return;
  cam.holding = true;
  camUI.classList.add("down");
  if (!cam.locked && time - cam.focus > 0.17) autofocus(cam.point.x, cam.point.y);
  tellCamera();
}
function cancelShutter() {
  cam.holding = false;
  cam.id = null;
  cam.fireAt = null;
  camUI.classList.remove("down");
  if (liveCam()) tellCamera();
}
function requestShot() {
  if (!liveCam() || cam.fireAt !== null) return;
  if (!cam.holding) holdShutter();
  cam.id = null;
  if (frozen() || cam.locked) {
    fireCamera();
    return;
  }
  cam.fireAt = Math.max(time, cam.focus + 0.192);
}
function fireCamera() {
  if (!liveCam()) return;
  cam.fireAt = null;
  const shot = makeFrame();
  if (!shot) {
    cancelShutter();
    return;
  }
  cam.sample = shot;
  cam.rustle = false;
  cam.stage = "expose";
  shutter = time;
  cam.holding = false;
  cam.id = null;
  camUI.classList.add("exposed");
  camUI.classList.remove("down", "drag");
  contactPrint();
  tellCamera();
  live.style.filter = "none";
  say("Your frame from " + places[pick].name + " is on top of the prints.");
  if (!motionOK()) {
    closeNow();
    return;
  }
  moveCamera();
}
function camPick(direction) {
  if (!cameraOpen() || cam.exiting || cam.stage === "expose" || cam.demo) return;
  if (cam.viewing) {
    for (let j = 1; j <= places.length; j++) {
      const next = placeIndex(pick + j * direction);
      if (shots[next]) {
        if (next !== pick) choosePlace(next);
        return;
      }
    }
    return;
  }
  choosePlace(pick + direction);
}
$("#camPrev").onclick = () => camPick(-1);
$("#camNext").onclick = () => camPick(1);
$("#darker").onclick = () => nudgeEV(-1);
$("#lighter").onclick = () => nudgeEV(1);
$("#retake").onclick = () => {
  if (kind !== "photo") changeRole("photo", { keep: true, keepCamera: true });
  startLive();
};
$("#leaveCamera").onclick = () => {
  if (cam.demo) stopReel();
  else leavePhoto();
};
function guideTo(nx, ny) {
  if (!liveCam()) return;
  const p = cam.preset,
    src = frameSource();
  const [, , width, height] = photoRect(src, p);
  panTo(p.x + (nx * width) / src.naturalWidth, p.y + (ny * height) / src.naturalHeight);
  if (cam.locked) trackFocus();
  else {
    cam.focus = -90;
    camUI.classList.remove("focused");
  }
  paintView(false);
  focusFrame();
}
lcd.onpointerdown = (e) => {
  if (!liveCam() || cam.holding || cam.demo || e.button !== 0 || !e.isPrimary) return;
  const b = lcd.getBoundingClientRect();
  cam.drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    lastX: e.clientX,
    lastY: e.clientY,
    w: b.width,
    h: b.height,
    moving: false,
  };
  lcd.setPointerCapture?.(e.pointerId);
};
lcd.onpointermove = (e) => {
  const g = cam.drag;
  if (!liveCam() || !g || e.pointerId !== g.id) return;
  if (!g.moving && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) return;
  camUI.classList.add("drag");
  g.moving = true;
  guideTo((g.lastX - e.clientX) / g.w, (g.lastY - e.clientY) / g.h);
  g.lastX = e.clientX;
  g.lastY = e.clientY;
};
lcd.onpointerup = (e) => {
  const g = cam.drag;
  if (!g || g.id !== e.pointerId || !liveCam()) return;
  cam.drag = null;
  camUI.classList.remove("drag");
  if (!g.moving) {
    const b = lcd.getBoundingClientRect();
    autofocus((e.clientX - b.x) / b.width, (e.clientY - b.y) / b.height);
  } else {
    paintView(true);
    tellCamera();
  }
};
lcd.onpointercancel = () => {
  cam.drag = null;
  camUI.classList.remove("drag");
};
lcd.onclick = (e) => {
  if (!e.detail && liveCam()) autofocus(cam.point.x, cam.point.y);
};
release.onpointerdown = (e) => {
  if (!liveCam() || cam.demo || !e.isPrimary || e.button !== 0) return;
  release.setPointerCapture?.(e.pointerId);
  cam.id = e.pointerId;
  holdShutter();
};
release.onpointerup = (e) => {
  if (e.pointerId !== cam.id || !liveCam() || cam.demo) return;
  const b = release.getBoundingClientRect();
  if (
    e.clientX < b.left - 14 ||
    e.clientX > b.right + 14 ||
    e.clientY < b.top - 16 ||
    e.clientY > b.bottom + 16
  ) {
    cancelShutter();
    return;
  }
  requestShot();
};
release.onpointercancel = cancelShutter;
release.onclick = (e) => {
  if (!e.detail && !cam.demo) requestShot();
};
function camKeys(e, down) {
  if (!cameraOpen() || cam.exiting || cam.demo) return false;
  if (e.key === "Escape") {
    if (down) leavePhoto();
    return true;
  }
  const action = e.target.closest("button,a,input");
  if (e.code === "Space" || e.key === "Enter") {
    if (action && action !== lcd && action !== release && action !== ctrlKeys[1]) return false;
    if (!liveCam()) return true;
    if (down) {
      if (!e.repeat) holdShutter();
    } else if (cam.holding) requestShot();
    return true;
  }
  if (!down) return false;
  if (cam.viewing) {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      camPick(e.key === "ArrowLeft" ? -1 : 1);
      return true;
    }
    return false;
  }
  const shift = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
    e.key
  ];
  if (shift && liveCam() && !cam.holding) {
    if (e.shiftKey) autofocus(cam.point.x + shift[0] * 0.05, cam.point.y + shift[1] * 0.06);
    else guideTo(0.039 * shift[0], 0.039 * shift[1]);
    return true;
  }
  if (e.key === "f" && liveCam()) {
    autofocus(cam.point.x, cam.point.y);
    return true;
  }
  if (e.key === "-" || e.key === "+" || e.key === "=") {
    nudgeEV(e.key === "-" ? -1 : 1);
    return true;
  }
  return false;
}
